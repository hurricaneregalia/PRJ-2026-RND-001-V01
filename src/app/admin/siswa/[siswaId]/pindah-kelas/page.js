import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import StatusBadge from "@/components/ui/status-badge";
import { getSiswaById } from "@/repositories/siswa-repository";
import { findActiveKelasSiswaBySiswaId, listKelasSiswa, listKelasSiswaBySiswaId } from "@/repositories/kelas-siswa-repository";
import { getKelasById, listKelas } from "@/repositories/kelas-repository";
import EntitySelect from "@/components/ui/entity-select";
import { transferStudents } from "@/services/class-transfer-service";
import { todayDate } from "@/lib/date-time";
import { recordAuditAdmin } from "@/repositories/audit-log-repository";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { requireDate, requireString } from "@/lib/validation";
import { ValidationError } from "@/lib/data-errors";

export const instant = false;

export const metadata = {
  title: "Pindah Kelas Siswa",
};

export default async function PindahKelasSiswaPage({ params }) {
  await connection();
  const { siswaId } = await params;
  const siswa = await getSiswaById(siswaId);
  const membership = await findActiveKelasSiswaBySiswaId(siswaId);
  const kelasSekarang = membership ? await getKelasById(membership.kelas_id) : null;
  const allKelas = await listKelas();
  const allMemberships = await listKelasSiswa();
  const activeCountByKelas = new Map();

  allMemberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(item.kelas_id, (activeCountByKelas.get(item.kelas_id) || 0) + 1);
    });

  const targetKelas = allKelas.filter(
    (item) => item.status_kelas === "aktif" && item.kelas_id !== kelasSekarang?.kelas_id && (activeCountByKelas.get(item.kelas_id) || 0) < Number(item.kapasitas || 0),
  );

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

  async function simpanPemindahan(formData) {
    "use server";
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["kelas_tujuan_id", "tanggal_pemindahan"],
      [],
      "pemindahan_kelas",
    );

    const normalizedSiswaId = assertRecordId(siswaId, ID_PREFIXES.siswa, "siswa_id");
    const kelasTujuanId = assertRecordId(
      requireString(formData.get("kelas_tujuan_id"), "kelas_tujuan_id"),
      ID_PREFIXES.kelas,
      "kelas_tujuan_id",
    );
    const tanggalPemindahan = formData.has("tanggal_pemindahan")
      ? requireDate(formData.get("tanggal_pemindahan"), "tanggal_pemindahan")
      : todayDate();

    // Re-fetch source membership; jangan percaya render `kelasSekarang`.
    const currentMemberships = await listKelasSiswaBySiswaId(normalizedSiswaId);
    const activeSource = currentMemberships.find(
      (item) => item.status_keanggotaan === "aktif",
    );

    if (!activeSource || !activeSource.kelas_id) {
      notFound();
    }

    const kelasAsalId = assertRecordId(activeSource.kelas_id, ID_PREFIXES.kelas, "kelas_asal_id");

    if (!kelasAsalId) {
      throw new ValidationError("kelasAsalId is required", { field: "kelasAsalId" });
    }

    if (kelasAsalId === kelasTujuanId) {
      throw new ValidationError("kelas_asal_id must differ from kelas_tujuan_id", {
        field: "kelas_tujuan_id",
      });
    }

    const batch = await transferStudents({
      kelasAsalId,
      kelasTujuanId,
      tanggalPemindahan,
      dilakukanOleh: adminId,
  // Tahap 7: Generate operationId untuk transfer kelas
  const operationId = crypto.randomUUID();
  // Cek idempotensi sebelum transfer
  const { findAuditByIdempotencyKey } = await import(`@/repositories/audit-log-repository`);
  const existingAudit = await findAuditByIdempotencyKey(operationId);
  if (existingAudit && existingAudit.aksi === 'admin' && existingAudit.data_sesudah) {
    // Operasi sudah completed
    revalidatePath(`/admin/siswa/${siswaId}`);
    redirect(`/admin/siswa/${siswaId}`);
  }
      siswaIds: [normalizedSiswaId],
    });

    await recordAuditAdmin({
      tableName: "pemindahan_kelas",
      recordId: batch.pemindahan_id,
      userId: adminId,
      after: batch,
      note: "Pemindahan kelas individual",
    });

    // Tahap 7: Read-back verification setelah transferStudents selesai
    // Cek status batch transfer
    const statusBatch = batch.status;
    
    if (statusBatch === 'completed') {
      // Semua sukses
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${siswaId}`);
      redirect(`/admin/siswa/${siswaId}`);
    } else if (statusBatch === 'partially_completed') {
      // Sisa yang gagal, tapi ada yang sukses
      // Catat recovery status
      await recordAuditAdmin({
        tableName: "pemindahan_kelas",
        recordId: batch.pemindahan_id,
        userId: adminId,
        after: batch,
        note: "Partial: some students transferred successfully",
      });
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${siswaId}`);
      redirect(`/admin/siswa/${siswaId}?status=partially_completed`);
    } else if (statusBatch === 'failed') {
      // Semua gagal, recovery_required
      await recordAuditAdmin({
        tableName: "pemindahan_kelas",
        recordId: batch.pemindahan_id,
        userId: adminId,
        after: batch,
        note: "Recovery required: transfer siswa gagal total",
      });
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${siswaId}`);
      redirect(`/admin/siswa/${siswaId}?status=recovery_required`);
    } else {
      // Status pending atau unknown
      revalidatePath("/admin/siswa");
      revalidatePath(`/admin/siswa/${siswaId}`);
      redirect(`/admin/siswa/${siswaId}?status=unknown`);
    };
  }

  return (
    <main>
      <header>
        <h1>Pindah Kelas Siswa</h1>
        <p>Halaman pemindahan individual siswa.</p>
        <p>
          <Link href="/admin">Dashboard</Link> / <Link href="/admin/siswa">Manajemen Siswa</Link> / <Link href={`/admin/siswa/${siswaId}`}>Detail Siswa</Link> / Pindah Kelas
        </p>
      </header>

      <section>
        <h2>Identitas Siswa</h2>
        <ul>
          <li>Nama: {siswa.nama}</li>
          <li>NIS: {siswa.nis || "-"}</li>
          <li>Status: <StatusBadge value={siswa.status} /></li>
        </ul>
      </section>

      <section>
        <h2>Kelas Saat Ini</h2>
        {kelasSekarang ? (
          <ul>
            <li>Kelas: {kelasSekarang.nama_kelas}</li>
            <li>ID: {kelasSekarang.kelas_id}</li>
            <li>Status: <StatusBadge value={kelasSekarang.status_kelas} /></li>
          </ul>
        ) : (
          <p>Belum ada keanggotaan aktif.</p>
        )}
      </section>

      <section>
        <h2>Rencana Pemindahan</h2>
        <form id="transfer-form" action={simpanPemindahan}>
        <input type="hidden" name="operationId" value={operationId} />
          <p>
            <label htmlFor="kelas_tujuan_id">Kelas Tujuan</label>
            <br />
            <EntitySelect
              id="kelas_tujuan_id"
              name="kelas_tujuan_id"
              items={targetKelas}
              required
              placeholder="Pilih kelas tujuan"
              valueKey="kelas_id"
              formatLabel={(item) => {
                const active = activeCountByKelas.get(item.kelas_id) || 0;
                const available = Number(item.kapasitas || 0) - active;
                return `${item.nama_kelas} Tersedia ${available} Kursi`;
              }}
            />
          </p>

          <p>
            <label htmlFor="tanggal_pemindahan">Tanggal Efektif Pemindahan</label>
            <br />
            <input id="tanggal_pemindahan" name="tanggal_pemindahan" type="date" defaultValue={todayDate()} />
          </p>

          <p>
            <button type="submit">Konfirmasi Pemindahan</button>
          </p>
        </form>
      </section>
    </main>
  );
}
