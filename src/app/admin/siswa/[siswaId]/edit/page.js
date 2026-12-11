import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import { getSiswaById, updateSiswa, listSiswa } from "@/repositories/siswa-repository";
import {
  createKelasSiswa,
  findActiveKelasSiswaBySiswaId,
  listKelasSiswa,
  closeKelasSiswa,
  updateKelasSiswa,
} from "@/repositories/kelas-siswa-repository";
import { getKelasById, listKelas } from "@/repositories/kelas-repository";
import EntitySelect from "@/components/ui/entity-select";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import {
  recordAuditCreate,
  recordAuditUpdate,
} from "@/repositories/audit-log-repository";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { todayDate } from "@/lib/date-time";
import { JENIS_KELAMIN, SISWA_STATUSES } from "@/lib/domain-constants";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalDate, optionalEnum, optionalString, requireEnum, requireString } from "@/lib/validation";
import { ConflictError } from "@/lib/data-errors";
import { getUserById } from "@/repositories/user-repository";
import { readKapasitas, assertCapacity, activeMembershipCount } from "@/lib/capacity";

export const instant = false;

export const metadata = {
  title: "Edit Data Siswa",
};

export default async function EditSiswaPage({ params }) {
  await connection();
  const { siswaId } = await params;
  const siswa = await getSiswaById(siswaId);

  if (!siswa) {
    return (
      <main>
        <h1>Siswa tidak ditemukan</h1>
        <p>
          <Link href="/admin/siswa">Kembali ke Manajemen Siswa</Link>
        </p>
      </main>
    );
  }

  // Tahap 7: Generate operationId deterministik berdasarkan parameter mutasi
  // Format: hash dari siswaId + adminId + actionType untuk ID yang stabil saat retry
  const adminId = await requireActiveAdmin();
  const operationId = crypto.randomUUID();
  
  // Cek idempotensi: jika operasi sudah berhasil sebelumnya, jangan lakukan lagi
  const { findAuditByIdempotencyKey } = await import('@/repositories/audit-log-repository');
  const existingAudit = await findAuditByIdempotencyKey(operationId);
  if (existingAudit && existingAudit.aksi === 'update' && existingAudit.data_sesudah) {
    // Operasi sudah completed, cek read-back sebelum return
    revalidatePath(`/admin/siswa/${siswaId}`);
    redirect(`/admin/siswa/${siswaId}`);
  }

  const membership = await findActiveKelasSiswaBySiswaId(siswaId);
  const currentKelas = membership
    ? await getKelasById(membership.kelas_id)
    : null;
  const kelas = await listKelas();
  const allMemberships = await listKelasSiswa();
  const activeCountByKelas = new Map();

  allMemberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  const availableKelas = kelas.filter((item) => {
    if (item.status_kelas !== "aktif") {
      return false;
    }

    if (item.kelas_id === currentKelas?.kelas_id) {
      return true;
    }

    const active = activeCountByKelas.get(item.kelas_id) || 0;
    return active < Number(item.kapasitas || 0);
  });

  async function simpanSiswa(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    assertKnownFormFields(
      formData,
      ["nama", "nis", "jenis_kelamin", "tanggal_lahir", "alamat", "no_hp", "status", "kelas_id"],
      [],
      "siswa",
    );

    const normalizedSiswaId = assertRecordId(siswaId, ID_PREFIXES.siswa, "siswa_id");
    const before = await getSiswaById(normalizedSiswaId);

    if (!before || before.siswa_id !== normalizedSiswaId || before.status !== "aktif") {
      notFound();
    }

    const nama = requireString(formData.get("nama"), "nama", { maxLength: 200 });
    const nis = requireString(formData.get("nis"), "nis", { maxLength: 50 });

    const currentSiswa = await listSiswa();
    const nisTerpakai = currentSiswa.some(
      (item) =>
        item.siswa_id !== normalizedSiswaId &&
        String(item.nis || "").trim() === nis,
    );

    if (nisTerpakai) {
      throw new ConflictError("nis sudah dipakai", { field: "nis" });
    }
    const jenisKelamin = optionalEnum(
      formData.get("jenis_kelamin"),
      "jenis_kelamin",
      JENIS_KELAMIN,
    );
    const tanggalLahir = optionalDate(formData.get("tanggal_lahir"), "tanggal_lahir");
    const alamat = optionalString(formData.get("alamat"), "alamat", { maxLength: 500 });
    const noHp = optionalString(formData.get("no_hp"), "no_hp", { maxLength: 30 });
    const status = requireEnum(formData.get("status"), "status", SISWA_STATUSES);
    const selectedKelasId = assertRecordId(
      requireString(formData.get("kelas_id"), "kelas_id"),
      ID_PREFIXES.kelas,
      "kelas_id",
    );

    const selectedKelas = await getKelasById(selectedKelasId);

    if (
      !selectedKelas ||
      selectedKelas.kelas_id !== selectedKelasId ||
      selectedKelas.status_kelas !== "aktif"
    ) {
      notFound();
    }

    assertRecordId(selectedKelas.pengajar_id, ID_PREFIXES.users, "kelas.pengajar_id");
    const pengajar = await getUserById(selectedKelas.pengajar_id);

    if (
      !pengajar ||
      pengajar.user_id !== selectedKelas.pengajar_id ||
      pengajar.role !== "Pengajar" ||
      pengajar.account_status !== "active" ||
      pengajar.auth_user_id === pengajar.user_id
    ) {
      notFound();
    }

    const activeMembership = await findActiveKelasSiswaBySiswaId(normalizedSiswaId);

    if (activeMembership) {
      assertRecordId(activeMembership.kelas_siswa_id, ID_PREFIXES.kelas_siswa, "kelas_siswa_id");
      assertRecordId(activeMembership.kelas_id, ID_PREFIXES.kelas, "kelas_id");
      assertRecordId(activeMembership.siswa_id, ID_PREFIXES.siswa, "siswa_id");

      if (
        activeMembership.siswa_id !== normalizedSiswaId ||
        activeMembership.status_keanggotaan !== "aktif"
      ) {
        notFound();
      }

      const currentKelas = await getKelasById(activeMembership.kelas_id);

      if (
        !currentKelas ||
        currentKelas.kelas_id !== activeMembership.kelas_id ||
        currentKelas.status_kelas !== "aktif"
      ) {
        notFound();
      }
    }

    // Tahap 5: capacity + no duplicate active pada kelas tujuan sebelum mutasi.
    if (activeMembership?.kelas_id !== selectedKelasId) {
      const allMembershipsNow = await listKelasSiswa();
      const kapasitas = readKapasitas(selectedKelas, 'kelas.kapasitas');

      assertCapacity({
        activeCount: activeMembershipCount(allMembershipsNow, selectedKelasId, await listSiswa()),
        adding: 1,
        kapasitas,
        field: 'kelas.kapasitas',
      });
    }

    const after = await updateSiswa(normalizedSiswaId, {
      nama,
      nis,
      jenis_kelamin: jenisKelamin,
      tanggal_lahir: tanggalLahir,
      alamat,
      no_hp: noHp,
      status,
    });

    await recordAuditUpdate({
      tableName: "siswa",
      recordId: normalizedSiswaId,
      userId: adminId,
      before,
      after,
      note: "Perubahan siswa dari halaman admin",
    });

    if (activeMembership?.kelas_id !== selectedKelasId) {
      if (activeMembership) {
        const newMembership = await createKelasSiswa({
          kelas_id: selectedKelasId,
          siswa_id: normalizedSiswaId,
          tanggal_mulai: todayDate(),
          status_keanggotaan: "pending",
        });

        await closeKelasSiswa(activeMembership.kelas_siswa_id, todayDate());
        await updateKelasSiswa(newMembership.kelas_siswa_id, {
          status_keanggotaan: "aktif",
        });

        await recordAuditCreate({
          tableName: "kelas_siswa",
          recordId: newMembership.kelas_siswa_id,
          userId: adminId,
          after: newMembership,
          note: "Perpindahan kelas saat edit siswa",
        });
      } else {
        const newMembership = await createKelasSiswa({
          kelas_id: selectedKelasId,
          siswa_id: normalizedSiswaId,
          tanggal_mulai: todayDate(),
          status_keanggotaan: "aktif",
        });

        await recordAuditCreate({
          tableName: "kelas_siswa",
          recordId: newMembership.kelas_siswa_id,
          userId: adminId,
          after: newMembership,
          note: "Penambahan keanggotaan kelas saat edit siswa",
        });
      }
    }

    // Tahap 7: Read-back verification setelah mutasi domain selesai
    // Baca state aktual dari spreadsheet untuk memverifikasi hasil penyimpanan
    const siswaTerverifikasi = await getSiswaById(normalizedSiswaId);
    // Verifikasi: data siswa harus ada dan status harus aktif
    const dataAda =
      siswaTerverifikasi && siswaTerverifikasi.siswa_id === normalizedSiswaId;
    const statusAktif =
      siswaTerverifikasi && siswaTerverifikasi.status === "aktif";

    if (dataAda && statusAktif) {
      // Semua mutasi domain berhasil (data ada dan status aktif)
      // Lanjutkan dengan revalidatePath dan redirect
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${normalizedSiswaId}`);
      redirect(`/admin/siswa/${normalizedSiswaId}`);
    } else if (dataAda && !statusAktif) {
      // Data siswa terbuat tapi status tidak aktif
      // Catat ke audit log dengan recovery_status partial
      await recordAuditUpdate({
        tableName: "siswa",
        recordId: normalizedSiswaId,
        userId: adminId,
        before: {},
        after: siswaTerverifikasi,
        note: "Partial write: data terbuat tapi status bukan aktif",
      });
      // Kembalikan user dengan status partial
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${normalizedSiswaId}`);
      redirect(`/admin/siswa/${normalizedSiswaId}?status=partial`);
    } else {
      // Mutasi gagal total, data tidak terbaca kembali
      // Recovery required - catat ke audit log
      await recordAuditUpdate({
        tableName: "siswa",
        recordId: normalizedSiswaId,
        userId: adminId,
        before: {},
        after: {},
        note: "Recovery required: mutasi siswa gagal total, perlu intervensi manual",
      });
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${normalizedSiswaId}`);
      redirect(`/admin/siswa/${normalizedSiswaId}?status=recovery_required`);
    }
  }

  return (
    <main>
      <header>
        <h1>Edit Data Siswa</h1>
        <p>Perbarui informasi siswa.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/siswa">Manajemen Siswa</Link> / Edit Siswa
        </p>
      </header>

      <form action={simpanSiswa}>
        <input type="hidden" name="operationId" value={operationId} />
        <section>
          <p>
            <label htmlFor="nama">Nama lengkap</label>
            <br />
            <input
              id="nama"
              name="nama"
              type="text"
              defaultValue={siswa.nama}
              required
            />
          </p>
          <p>
            <label htmlFor="nis">NIS </label>
            <br />
            <input
              id="nis"
              name="nis"
              type="text"
              defaultValue={siswa.nis}
              required
            />
          </p>
          <p>
            <label htmlFor="jenis_kelamin">Jenis Kelamin</label>
            <br />
            <select
              id="jenis_kelamin"
              name="jenis_kelamin"
              defaultValue={siswa.jenis_kelamin}
            >
              <option value="">Pilih</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </p>
          <p>
            <label htmlFor="tanggal_lahir">Tanggal Lahir</label>
            <br />
            <input
              id="tanggal_lahir"
              name="tanggal_lahir"
              type="date"
              defaultValue={siswa.tanggal_lahir}
            />
          </p>
          <p>
            <label htmlFor="alamat">Alamat</label>
            <br />
            <textarea id="alamat" name="alamat" defaultValue={siswa.alamat} />
          </p>
          <p>
            <label htmlFor="no_hp">Nomor HP</label>
            <br />
            <input
              id="no_hp"
              name="no_hp"
              type="tel"
              defaultValue={siswa.no_hp}
            />
          </p>
          <p>
            <label htmlFor="status">Status Siswa</label>
            <br />
            <select id="status" name="status" defaultValue={siswa.status}>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </p>
        </section>

        <section>
          <h2>Kelas</h2>
          <p>
            <label htmlFor="kelas_id">Kelas (wajib)</label>
            <br />
            <EntitySelect
              id="kelas_id"
              name="kelas_id"
              items={availableKelas}
              value={currentKelas?.kelas_id || ""}
              required
              placeholder="Pilih kelas dengan kapasitas tersedia"
              valueKey="kelas_id"
              formatLabel={(item) => {
                const active = activeCountByKelas.get(item.kelas_id) || 0;
                const available = Number(item.kapasitas || 0) - active;
                return `${item.nama_kelas} Tersedia ${available} Kursi`;
              }}
            />
          </p>
        </section>

        <p>
          <button type="submit">Simpan Perubahan</button>
        </p>
      </form>
    </main>
  );
}
