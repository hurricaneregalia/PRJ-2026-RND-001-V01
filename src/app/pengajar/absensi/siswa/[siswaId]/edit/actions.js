"use server";

import { randomUUID } from "node:crypto";

import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";

import { ABSENSI_STATUSES } from "@/lib/domain-constants";
import { ConflictError, ValidationError } from "@/lib/data-errors";
import { nowTimestamp } from "@/lib/date-time";

import { getAbsensiById } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { getSiswaById } from "@/repositories/siswa-repository";

import { getKelasForPengajar } from "@/services/teacher-scope-service";
import { updateTeacherAbsensiBatch } from "@/services/teacher-absensi-batch-service";

const ACCEPTED_STATUSES = new Set(["ok", "already_applied"]);

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (
    !user ||
    typeof user.id !== "string" ||
    user.id.trim() === "" ||
    user.role !== "Pengajar" ||
    user.accountStatus !== "active" ||
    user.bootstrapPending
  ) {
    // Tidak memberi akses write ke akun tidak valid / role lain.
    notFound();
  }

  return user;
}

async function findAbsensiOrNull(absensiId) {
  try {
    return await getAbsensiById(absensiId);
  } catch (error) {
    // ID invalid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

async function findSiswaOrNull(siswaId) {
  try {
    return await getSiswaById(siswaId);
  } catch (error) {
    // ID invalid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

export async function simpanAbsensiSiswaPengajar(
  siswaId,
  absensiId,
  formData,
) {
  // Server action tidak mempercayai argumen client / FormData.
  const sessionUser = await requirePengajar();
  const pengajarId = sessionUser.id.trim();

  const normalizedSiswaId =
    typeof siswaId === "string" ? siswaId.trim() : "";
  const normalizedAbsensiId =
    typeof absensiId === "string" ? absensiId.trim() : "";

  if (!normalizedSiswaId || !normalizedAbsensiId) {
    notFound();
  }

  if (!formData || typeof formData.get !== "function") {
    throw new ValidationError("form data is invalid", { field: "formData" });
  }

  // Re-read seluruh konteks fresh sebelum write. Tidak ada kelas/siswa lain yang diterima.
  const [siswa, absensi] = await Promise.all([
    findSiswaOrNull(normalizedSiswaId),
    findAbsensiOrNull(normalizedAbsensiId),
  ]);

  if (
    !siswa ||
    siswa.siswa_id !== normalizedSiswaId ||
    !absensi ||
    absensi.absensi_id !== normalizedAbsensiId ||
    absensi.status_absensi !== ABSENSI_STATUSES[0]
  ) {
    notFound();
  }

  // kelas_id diambil dari absensi terbaca server, bukan input client.
  const kelasResult = await getKelasForPengajar(
    pengajarId,
    absensi.kelas_id,
    { requireActive: true },
  );

  if (kelasResult.status !== "ok" || !kelasResult.data) {
    notFound();
  }

  const kelas = kelasResult.data;

  if (
    kelas.kelas_id !== absensi.kelas_id ||
    kelas.pengajar_id !== pengajarId ||
    absensi.kelas_id !== kelas.kelas_id
  ) {
    notFound();
  }

  const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);
  const isActiveMember = memberships.some(
    (item) =>
      item.kelas_id === kelas.kelas_id &&
      item.siswa_id === siswa.siswa_id &&
      item.status_keanggotaan === "aktif",
  );

  if (!isActiveMember) {
    notFound();
  }

  // Hubungan absensi + siswa + kelas diverifikasi dari data server.
  const details = await listAbsensiDetailByAbsensiId(absensi.absensi_id);
  const detail = details.find(
    (item) =>
      item.absensi_id === absensi.absensi_id &&
      item.siswa_id === siswa.siswa_id &&
      kelas.kelas_id === absensi.kelas_id,
  );

  if (!detail) {
    notFound();
  }

  const statusKehadiran = formData.get("status_kehadiran");
  const catatanValue = formData.get("catatan") ?? "";

  if (typeof catatanValue !== "string") {
    throw new ValidationError("catatan must be a string", { field: "catatan" });
  }

  const catatan = catatanValue;

  // Existing safe Pengajar mechanism: re-auth + re-scope + concurrency checks + batch audit.
  const result = await updateTeacherAbsensiBatch({
    kelasId: kelas.kelas_id,
    absensiId: absensi.absensi_id,
    operationId: randomUUID(),
    operationTimestamp: nowTimestamp(),
    topik: absensi.topik ?? "",
    details: [
      {
        // absensiDetailId dari server, bukan hidden/input client.
        absensiDetailId: detail.absensi_detail_id,
        statusKehadiran,
        catatan,
      },
    ],
    auditIds: {},
  });

  if (result.status === "invalid") {
    throw new ValidationError(result.data?.message || "Data absensi tidak valid", {
      field: result.data?.field || "",
    });
  }

  if (result.status === "conflict") {
    throw new ConflictError("Data absensi berubah; muat ulang lalu coba lagi", {
      details: result.data ?? {},
    });
  }

  if (!ACCEPTED_STATUSES.has(result.status)) {
    notFound();
  }

  redirect(`/pengajar/siswa/${encodeURIComponent(siswa.siswa_id)}`);
}
