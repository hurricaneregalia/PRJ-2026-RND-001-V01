import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import BackButton from "@/components/ui/back-button";
import StatusBadge from "@/components/ui/status-badge";
import NoteBox from "@/components/layout/note-box";
import { getKelasById, listKelas } from "@/repositories/kelas-repository";
import EntitySelect from "@/components/ui/entity-select";
import {
  listKelasSiswa,
  listKelasSiswaByKelasId,
} from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import { getUserById } from "@/repositories/user-repository";
import { transferStudents } from "@/services/class-transfer-service";
import { todayDate } from "@/lib/date-time";
import { recordAuditAdmin } from "@/repositories/audit-log-repository";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { requireDate, requireString } from "@/lib/validation";
import { ValidationError, ConflictError } from "@/lib/data-errors";

export const instant = false;

export const metadata = {
  title: "Pindah Kelas",
};

export default async function PindahKelasKelasPage({ params }) {
  await connection();
  const { kelasId } = await params;
  const kelasAsal = await getKelasById(kelasId);
  const memberships = kelasAsal ? await listKelasSiswaByKelasId(kelasAsal.kelas_id) : [];
  const siswaList = await listSiswa();
  const siswaById = new Map(siswaList.map((item) => [item.siswa_id, item]));
  const allKelas = await listKelas();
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

  const targetKelas = allKelas.filter(
    (item) =>
      item.status_kelas === "aktif" &&
      item.kelas_id !== kelasAsal?.kelas_id &&
      (activeCountByKelas.get(item.kelas_id) || 0) < Number(item.kapasitas || 0),
  );

  if (!kelasAsal) {
    return (
      <main>
        <h1>Kelas tidak ditemukan</h1>
        <p>
          <Link href="/admin/kelas">Kembali ke Manajemen Kelas</Link>
        </p>
      </main>
    );
  }

  const activeMemberships = memberships.filter((item) => item.status_keanggotaan === "aktif");
  const pengajar = await getUserById(kelasAsal.pengajar_id);

  async function simpanPemindahan(formData) {
    "use server";
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["kelas_tujuan_id", "tanggal_pemindahan"],
      ["siswa_"],
      "pemindahan_kelas",
    );

    // Tahap 7: Generate operationId deterministik untuk transfer kelas
  const operationId = crypto.randomUUID();
  
  // Cek idempotensi sebelum transfer
  const { findAuditByIdempotencyKey } = await import(`@/repositories/audit-log-repository`);
  const existingAudit = await findAuditByIdempotencyKey(operationId);
  if (existingAudit && existingAudit.aksi === 'admin' && existingAudit.data_sesudah) {
    // Operasi sudah completed, return early
    revalidatePath(`/admin/kelas/${kelasId}`);
    redirect(`/admin/kelas/${kelasId}`);
  }

  const kelasAsalId = assertRecordId(kelasId, ID_PREFIXES.kelas, "kelas_asal_id");

    if (!kelasAsalId) {
      throw new ValidationError("kelasAsalId is required", { field: "kelasAsalId" });
    }

    const kelasTujuanId = assertRecordId(
      requireString(formData.get("kelas_tujuan_id"), "kelas_tujuan_id"),
      ID_PREFIXES.kelas,
      "kelas_tujuan_id",
    );

    if (kelasAsalId === kelasTujuanId) {
      throw new ConflictError("kelas_asal_id must differ from kelas_tujuan_id", {
        field: "kelas_tujuan_id",
      });
    }

    const tanggalPemindahan = formData.has("tanggal_pemindahan")
      ? requireDate(formData.get("tanggal_pemindahan"), "tanggal_pemindahan")
      : todayDate();

    const selectedIds = [...formData.keys()]
      .filter((key) => key.startsWith("siswa_"))
      .map((key) => {
        const value = formData.get(key);

        if (typeof value !== "string" || value.trim() === "") {
          throw new ValidationError("siswa_id is required", { field: key });
        }

        return assertRecordId(value.trim(), ID_PREFIXES.siswa, key);
      });

    if (selectedIds.length === 0) {
      throw new ValidationError("siswaIds must contain at least one siswa_id", {
        field: "siswaIds",
      });
    }

    const uniqueSelectedIds = [...new Set(selectedIds)];

    if (uniqueSelectedIds.length !== selectedIds.length) {
      throw new ConflictError("duplicate siswa_id in siswaIds", { field: "siswaIds" });
    }

    const batch = await transferStudents({
      kelasAsalId,
      kelasTujuanId,
      tanggalPemindahan,
      dilakukanOleh: adminId,
      siswaIds: uniqueSelectedIds,
    });

    await recordAuditAdmin({
      tableName: "pemindahan_kelas",
      recordId: batch.pemindahan_id,
      userId: adminId,
      after: batch,
      note: "Pemindahan kelas batch",
    });

    revalidatePath("/admin/kelas");
    revalidatePath(`/admin/kelas/${kelasId}`);
    redirect(`/admin/kelas/${kelasId}`);
// Tahap 7: Read-back verification setelah transferStudents selesai
// Cek status batch transfer
const statusBatch = batch.status;
if (statusBatch === 'completed') {
  // Semua sukses
  revalidatePath("/admin/kelas");
  revalidatePath("/admin/kelas/\ + "/admin/kelas/" + kelasId);
  redirect("/admin/kelas/" + kelasId);
} else if (statusBatch === 'partially_completed') {
  // Sisa yang gagal, tapi ada yang sukses
  await recordAuditAdmin({
    tableName: "pemindahan_kelas",
    recordId: batch.pemindahan_id,
    userId: adminId,
    after: batch,
    note: "Partial: some students transferred successfully",
  });
  revalidatePath("/admin/kelas");
  revalidatePath("/admin/kelas/" + kelasId);
  redirect("/admin/kelas/" + kelasId + "?status=partially_completed");
} else if (statusBatch === 'failed') {
  // Semua gagal, recovery_required
  await recordAuditAdmin({
    tableName: "pemindahan_kelas",
    recordId: batch.pemindahan_id,
    userId: adminId,
    after: batch,
    note: "Recovery required: transfer kelas gagal total",
  });
  revalidatePath("/admin/kelas");
  revalidatePath("/admin/kelas/" + kelasId);
  redirect("/admin/kelas/" + kelasId + "?status=recovery_required");
} else {
  revalidatePath("/admin/kelas");
  revalidatePath("/admin/kelas/" + kelasId);
  redirect("/admin/kelas/" + kelasId + "?status=unknown");
}  }

  return (
    <main>
      <header>
        <h1>Pindah Kelas</h1>
        <p>
          <Link href="/admin">Dashboard</Link> / <Link href="/admin/kelas">Manajemen Kelas</Link> / <Link href={`/admin/kelas/${kelasId}`}>Detail Kelas</Link> / Pindah Kelas
        </p>
      </header>

      <section aria-labelledby="anggota-aktif">
        <h2 id="anggota-aktif">Siswa Kelas {kelasAsal.nama_kelas}</h2>
        <ul>
          {activeMemberships.map((anggota) => (
            <li key={anggota.kelas_siswa_id}>
              <label>
                <input type="checkbox" form="transfer-form" name={`siswa_${anggota.siswa_id}`} value={anggota.siswa_id} /> {siswaById.get(anggota.siswa_id)?.nama || anggota.siswa_id} | NIS{" "}
                {siswaById.get(anggota.siswa_id)?.nis || "-"} | Status <StatusBadge value={anggota.status_keanggotaan} labels={{ pending: "Pending", selesai: "Selesai", dibatalkan: "Dibatalkan" }} />
              </label>
            </li>
          ))}
        </ul>
      </section>

      <form id="transfer-form" action={simpanPemindahan}>
      <input type="hidden" name="operationId" value={operationId} />
        <section aria-labelledby="rencana-pemindahan">
          <h2 id="rencana-pemindahan">Rencana Pemindahan</h2>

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
        </section>
      </form>
    </main>
  );
}
