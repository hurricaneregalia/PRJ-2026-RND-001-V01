import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { invalidateAbsensiSnapshot } from "@/lib/absensi-snapshot-cache";
import {
  getAbsensiById,
  updateAbsensi,
} from "@/repositories/absensi-repository";
import {
  listAbsensiDetailByAbsensiId,
  updateAbsensiDetail,
} from "@/repositories/absensi-detail-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { getSiswaById } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { getJadwalById } from "@/repositories/jadwal-repository";
import { KEHADIRAN_STATUSES } from "@/lib/domain-constants";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import { revalidatePath } from "next/cache";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, requireEnum } from "@/lib/validation";
import { ValidationError } from "@/lib/data-errors";
import FormatDate from "@/components/ui/format-date";
import FormIsiAbsensiSiswa from "@/components/ui/form-isi-absensi-siswa";

export const instant = false;

export const metadata = {
  title: "Edit Absensi",
};

export default async function EditAbsensiPage({ params }) {
  await connection();
  const { absensiId } = await params;
  const absensi = await getAbsensiById(absensiId);

  if (!absensi) {
    return (
      <main>
        <h1>Absensi tidak ditemukan</h1>
        <p>
          <Link href="/admin/absensi">Kembali ke Manajemen Absensi</Link>
        </p>
      </main>
    );
  }

  const detail = await listAbsensiDetailByAbsensiId(absensiId);
  const kelas = await getKelasById(absensi.kelas_id);
  const siswaList = await Promise.all(
    detail.map(async (item) => ({
      detail: item,
      siswa: await getSiswaById(item.siswa_id),
    })),
  );
  const operationId = crypto.randomUUID();

  async function simpanAbsensi(formData) {
    "use server";
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    // Cek idempotensi sebelum mutasi
    const { findAuditByIdempotencyKey } = await import(`@/repositories/audit-log-repository`);
    const existingAudit = await findAuditByIdempotencyKey(operationId);
    if (existingAudit && existingAudit.aksi === 'update' && existingAudit.data_sesudah) {
      // Operasi sudah completed, cek read-back sebelum return
      revalidatePath(`/admin/absensi/${absensiId}`);
      redirect(`/admin/absensi/${absensiId}`);
    }

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["topik"],
      ["status_", "catatan_"],
      "absensi",
    );

    const normalizedAbsensiId = assertRecordId(
      absensiId,
      ID_PREFIXES.absensi,
      "absensi_id",
    );
    const before = await getAbsensiById(normalizedAbsensiId);

    if (!before || before.absensi_id !== normalizedAbsensiId) {
      notFound();
    }

    if (before.status_absensi !== "final") {
      throw new ValidationError("status_absensi must be final", {
        field: "status_absensi",
      });
    }

    const kelas = await getKelasById(before.kelas_id);

    if (!kelas || kelas.kelas_id !== before.kelas_id || kelas.status_kelas !== "aktif") {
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

    if (before.jadwal_id) {
      assertRecordId(before.jadwal_id, ID_PREFIXES.jadwal, "jadwal_id");
      const jadwal = await getJadwalById(before.jadwal_id);

      if (
        !jadwal ||
        jadwal.kelas_id !== kelas.kelas_id ||
        jadwal.status_jadwal !== "aktif"
      ) {
        notFound();
      }
    }

    const currentDetail = await listAbsensiDetailByAbsensiId(
      normalizedAbsensiId,
    );
    const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);
    const seenSiswa = new Set();
    const preparedDetails = [];

    for (const item of currentDetail) {
      const absensiDetailId = assertRecordId(
        item.absensi_detail_id,
        ID_PREFIXES.absensi_detail,
        "absensi_detail_id",
      );
      const siswaId = assertRecordId(item.siswa_id, ID_PREFIXES.siswa, "siswa_id");

      if (item.absensi_id !== normalizedAbsensiId || seenSiswa.has(siswaId)) {
        notFound();
      }

      seenSiswa.add(siswaId);

      const siswa = await getSiswaById(siswaId);

      if (!siswa || siswa.status !== "aktif") {
        notFound();
      }

      const membership = memberships.find(
        (entry) =>
          entry.kelas_id === kelas.kelas_id &&
          entry.siswa_id === siswaId &&
          entry.status_keanggotaan === "aktif",
      );

      if (!membership) {
        notFound();
      }

      const statusField = `status_${absensiDetailId}`;
      const catatanField = `catatan_${absensiDetailId}`;
      const statusValue = formData.has(statusField)
        ? requireEnum(formData.get(statusField), statusField, KEHADIRAN_STATUSES)
        : item.status_kehadiran;
      const catatanValue = formData.has(catatanField)
        ? optionalString(formData.get(catatanField), catatanField, {
            maxLength: 500,
          })
        : item.catatan || "";

      if (!KEHADIRAN_STATUSES.includes(statusValue)) {
        throw new ValidationError(`${statusField} is invalid`, {
          field: statusField,
        });
      }

      preparedDetails.push({
        absensiDetailId,
        status_kehadiran: statusValue,
        catatan: catatanValue,
      });
    }

    for (const field of formData.keys()) {
      if (field.startsWith("status_")) {
        const id = field.slice("status_".length);
        if (!preparedDetails.some((item) => item.absensiDetailId === id)) {
          throw new ValidationError(`${field} does not reference current absensi detail`, {
            field,
          });
        }
      }

      if (field.startsWith("catatan_")) {
        const id = field.slice("catatan_".length);
        if (!preparedDetails.some((item) => item.absensiDetailId === id)) {
          throw new ValidationError(`${field} does not reference current absensi detail`, {
            field,
          });
        }
      }
    }

    const topik = optionalString(
      formData.has("topik") ? formData.get("topik") : before.topik,
      "topik",
      { maxLength: 500 },
    );

    const after = await updateAbsensi(normalizedAbsensiId, {
      tanggal: before.tanggal,
      jam_mulai: before.jam_mulai,
      jam_selesai: before.jam_selesai,
      topik,
      status_absensi: "final",
    });

    invalidateAbsensiSnapshot();

    for (const item of preparedDetails) {
      await updateAbsensiDetail(item.absensiDetailId, {
        status_kehadiran: item.status_kehadiran,
        catatan: item.catatan,
        updated_by: adminId,
      });

      await recordAuditUpdate({
        tableName: "absensi_detail",
        recordId: item.absensiDetailId,
        userId: adminId,
        before: currentDetail,
        after: item,
        note: "Perubahan absensi_detail dari halaman admin",
      });
    }

    await recordAuditUpdate({
      tableName: "absensi",
      recordId: absensiId,
      userId: adminId,
      before,
      after,
      note: "Perubahan absensi dari halaman admin",
    });

    // Tahap 7: Read-back verification setelah mutasi absensi selesai
    // Baca state aktual dari spreadsheet
    const currentAbsensi = await readWorksheetRecords('absensi', { absensi_id: absensiId });
    const absensiTerdapat = currentAbsensi.records.some(
      (item) => item.record.absensi_id === absensiId,
    );
    const currentDetailReadback = await readWorksheetRecords('absensi_detail', { absensi_id: absensiId });
    const detailTersedia = currentDetailReadback.records.length > 0;
    
    if (absensiTerdapat && detailTersedia) {
      // Semua mutasi domain berhasil
      revalidatePath("/admin/absensi");
      revalidatePath(`/admin/absensi/${absensiId}`);
      redirect(`/admin/absensi/${absensiId}`);
    } else if (absensiTerdapat) {
      // Absensi terbuat tapi detail gagal
      await recordAuditUpdate({
        tableName: "absensi",
        recordId: absensiId,
        userId: adminId,
        before: {},
        after: {},
        note: "Partial write: absensi terbuat tapi detail gagal",
      });
      revalidatePath("/admin/absensi");
      revalidatePath(`/admin/absensi/${absensiId}`);
      redirect(`/admin/absensi/${absensiId}?status=partial`);
    } else {
      // Mutasi gagal total
      await recordAuditUpdate({
        tableName: "absensi",
        recordId: absensiId,
        userId: adminId,
        before: {},
        after: {},
        note: "Recovery required: mutasi absensi gagal total",
      });
      revalidatePath("/admin/absensi");
      revalidatePath(`/admin/absensi/${absensiId}`);
      redirect(`/admin/absensi/${absensiId}?status=recovery_required`);
    };
  }

  return (
    <main>
      <header>
        <h1>Edit Absensi</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link> / Edit Absensi
        </p>
      </header>

      <section>
        <h2>Absensi Kelas: {kelas?.nama_kelas || absensi.kelas_id}</h2>
        <p>
          Tanggal Absensi: <FormatDate tanggal={absensi.tanggal} />
        </p>
        <p>
          Waktu: {absensi.jam_mulai} - {absensi.jam_selesai}
        </p>

        <p>
          <label htmlFor="topik">Topik</label>
          <br />
          <input
            id="topik"
            name="topik"
            type="text"
            defaultValue={absensi.topik}
          />
        </p>
      </section>

      <section>
        <h2>Kehadiran Siswa</h2>
        <FormIsiAbsensiSiswa
          data={siswaList}
          operationId={operationId}
          action={simpanAbsensi}
          topik={absensi.topik}
        />
      </section>
    </main>
  );
}
