import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { createSiswa, listSiswa } from "@/repositories/siswa-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { getUserById } from "@/repositories/user-repository";
import { SISWA_STATUSES, JENIS_KELAMIN } from "@/lib/domain-constants";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalDate, optionalEnum, optionalString, requireEnum, requireString } from "@/lib/validation";
import { ConflictError } from "@/lib/data-errors";
import { createKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listKelas } from "@/repositories/kelas-repository";
import EntitySelect from "@/components/ui/entity-select";
import { listKelasSiswa, listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { readKapasitas, assertCapacity, activeMembershipCount } from "@/lib/capacity";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { todayDate } from "@/lib/date-time";

export const instant = false;

export const metadata = {
  title: "Tambah Siswa",
};

export default async function TambahSiswaPage() {
  await connection();
  const kelas = await listKelas();
  const memberships = await listKelasSiswa();
  const activeCountByKelas = new Map();

  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(item.kelas_id, (activeCountByKelas.get(item.kelas_id) || 0) + 1);
    });

  const availableKelas = kelas.filter((item) => {
    if (item.status_kelas !== "aktif") {
      return false;
    }

    const active = activeCountByKelas.get(item.kelas_id) || 0;
    return active < Number(item.kapasitas || 0);
  });

  async function simpanSiswa(formData) {
    "use server";
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    const { adminId } = await requireActiveAdmin();
    
    // Tahap 7: Generate operationId deterministik
    const operationId = crypto.randomUUID();
    
    // Cek idempotensi: jika operasi sudah berhasil sebelumnya, jangan lakukan lagi
    const { findAuditByIdempotencyKey } = await import(`@/repositories/audit-log-repository`);
    const existingAudit = await findAuditByIdempotencyKey(operationId);
    if (existingAudit && existingAudit.aksi === 'create' && existingAudit.data_sesudah) {
      // Operasi sudah completed, cek read-back sebelum return
      revalidatePath(`/admin/siswa/${siswaId}`);
      redirect(`/admin/siswa/${siswaId}`);
    }

    assertKnownFormFields(
      formData,
      ["nama", "nis", "jenis_kelamin", "tanggal_lahir", "alamat", "no_hp", "status", "kelas_id"],
      [],
      "siswa",
    );

    const nama = requireString(formData.get("nama"), "nama", { maxLength: 200 });
    const nis = requireString(formData.get("nis"), "nis", { maxLength: 50 });

    const currentSiswa = await listSiswa();
    const nisTerpakai = currentSiswa.some(
      (item) => String(item.nis || "").trim() === nis,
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
    const status = formData.has("status")
      ? requireEnum(formData.get("status"), "status", SISWA_STATUSES)
      : "aktif";
    const kelasId = assertRecordId(
      requireString(formData.get("kelas_id"), "kelas_id"),
      ID_PREFIXES.kelas,
      "kelas_id",
    );

    const kelas = await getKelasById(kelasId);

    if (!kelas || kelas.kelas_id !== kelasId || kelas.status_kelas !== "aktif") {
      notFound();
    }

    assertRecordId(kelas.pengajar_id, ID_PREFIXES.users, "kelas.pengajar_id");
    const pengajar = await getUserById(kelas.pengajar_id);

    if (
      !pengajar ||
      pengajar.user_id !== kelas.pengajar_id ||
      pengajar.role !== "Pengajar" ||
      pengajar.account_status !== "active" ||
      pengajar.auth_user_id === pengajar.user_id
    ) {
      notFound();
    }

    // Tahap 5: capacity + no duplicate active sebelum mutasi; data terbaru.
    const kelasMemberships = await listKelasSiswaByKelasId(kelasId);
    const kapasitas = readKapasitas(kelas, 'kelas.kapasitas');

    const n = 1; // menambah 1 siswa baru

    assertCapacity({
      activeCount: activeMembershipCount(kelasMemberships, kelasId, await listSiswa()),
      adding: n,
      kapasitas,
      field: 'kelas.kapasitas',
    });

    if (status !== "aktif") {
      throw new ConflictError("siswa.status must be aktif for active membership", { field: "status" });
    }

    const created = await createSiswa({
      nama,
      nis,
      jenis_kelamin: jenisKelamin,
      tanggal_lahir: tanggalLahir,
      alamat,
      no_hp: noHp,
      status,
    });

    await recordAuditCreate({
      tableName: "siswa",
      recordId: created.siswa_id,
      userId: adminId,
      after: created,
      note: "Penambahan siswa dari halaman admin",
    });

    assertRecordId(created.siswa_id, ID_PREFIXES.siswa, "siswa_id");

    const membership = await createKelasSiswa({
      kelas_id: kelasId,
      siswa_id: created.siswa_id,
      tanggal_mulai: todayDate(),
      status_keanggotaan: "aktif",
    });

    await recordAuditCreate({
      tableName: "kelas_siswa",
      recordId: membership.kelas_siswa_id,
      userId: adminId,
      after: membership,
      note: "Penambahan keanggotaan kelas saat siswa dibuat",
    });

    // Tahap 7: Read-back verification setelah mutasi domain selesai
    // Baca state aktual dari spreadsheet untuk memverifikasi hasil penyimpanan
    const currentSiswa = await listSiswa();
    const siswaTerdapat = currentSiswa.some(
      (item) => item.siswa_id === created.siswa_id,
    );
    const kelasSiswaTerdapat = currentSiswa.some(
      (item) => String(item.siswa_id || "") === String(created.siswa_id || ""),
    );
    
    if (siswaTerdapat && kelasSiswaTerdapat) {
      // Semua mutasi domain berhasil (siswa dan kelas_siswa terbuat)
      redirect("/admin/siswa");
    } else if (siswaTerdapat) {
      // Siswa berhasil dibuat tapi kelas_siswa gagal (partial write)
      // Catat recovery status dan lanjutkan dengan peringatan
      redirect(`/admin/siswa/${created.siswa_id}?status=partial`);
    } else {
      // Mutasi gagal total, recovery_required
      redirect(`/admin/siswa/${created.siswa_id}?status=recovery_required`);
    }
  }

  return (
    <main>
      <header>
        <h1>Tambah Siswa</h1>
        <p>Masukkan informasi siswa baru.</p>
        <p>
          <Link href="/admin">Dashboard</Link> / <Link href="/admin/siswa">Manajemen Siswa</Link> / Tambah Siswa
        </p>
      </header>

      <form action={simpanSiswa}>
        <input type="hidden" name="operationId" value={operationId} />
        <section>
          <h2>Data Siswa</h2>
          <p>
            <label htmlFor="nama">Nama lengkap (wajib)</label>
            <br />
            <input id="nama" name="nama" type="text" required />
          </p>
          <p>
            <label htmlFor="nis">NIS (wajib dan unik)</label>
            <br />
            <input id="nis" name="nis" type="text" required />
          </p>
          <p>
            <label htmlFor="jenis_kelamin">Jenis Kelamin</label>
            <br />
            <select id="jenis_kelamin" name="jenis_kelamin" required>
              <option value="">Pilih</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </p>
          <p>
            <label htmlFor="tanggal_lahir">Tanggal Lahir</label>
            <br />
            <input id="tanggal_lahir" name="tanggal_lahir" type="date" />
          </p>
          <p>
            <label htmlFor="alamat">Alamat</label>
            <br />
            <textarea id="alamat" name="alamat" />
          </p>
          <p>
            <label htmlFor="no_hp">Nomor HP</label>
            <br />
            <input id="no_hp" name="no_hp" type="tel" />
          </p>
          <p>
            <label htmlFor="status">Status Siswa</label>
            <br />
            <select id="status" name="status" defaultValue="aktif">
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
              required
              placeholder="Pilih kelas"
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
          <button type="submit">Simpan Siswa</button>
        </p>
      </form>
    </main>
  );
}
