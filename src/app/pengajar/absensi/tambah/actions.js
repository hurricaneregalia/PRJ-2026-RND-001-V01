"use server";

import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";

import { ABSENSI_STATUSES, KEHADIRAN_STATUSES } from "@/lib/domain-constants";
import { ConflictError, ValidationError } from "@/lib/data-errors";
import { nowTimestamp } from "@/lib/date-time";
import { validateFields } from "@/lib/field-validation";
import { nextRecordId } from "@/lib/id-generator";
import { ID_PREFIXES, getWorksheetSchema } from "@/lib/sheet-schema";

import { sanitizeAuditPayload } from "@/repositories/audit-log-repository";
import { absensiDetailFields } from "@/repositories/absensi-detail-repository";
import { absensiFields } from "@/repositories/absensi-repository";
import {
  assertSameAuditTail,
  buildRange,
  commitAttendanceBatch,
  readStates,
  rowValues,
  withAttendanceBatchLock,
} from "@/repositories/attendance-batch-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";

import { getKelasForPengajar } from "@/services/teacher-scope-service";

const ABSENSI_TABLE = "absensi";
const ABSENSI_DETAIL_TABLE = "absensi_detail";
const AUDIT_TABLE = "audit_log";
const AUDIT_ACTION_CREATE = "create";
const AUDIT_NOTE = "Penambahan absensi dari halaman pengajar";

/**
 * Pengajar-specific server action (not admin action):
 * re-auth, recheck owned + active kelas, recheck kelas_siswa membership,
 * verify every submitted siswa_id + status_kehadiran, validate all input
 * before any write, then existing atomic batch (absensi + all details + one audit).
 * created_by/updated_by = session.user.id. No separate non-atomic saves.
 */
export async function simpanAbsensi(formData) {
  // Re-auth; identitas hanya session, tidak dari hidden/client. Reject Admin/non-Pengajar.
  const session = await auth();
  const user = session?.user;
  const userId = typeof user?.id === "string" ? user.id.trim() : "";

  if (
    !userId ||
    !user ||
    user.bootstrapPending ||
    user.accountStatus !== "active" ||
    user.role !== "Pengajar"
  ) {
    redirect("/login");
  }

  const kelasId = String(formData.get("kelas_id") ?? "").trim();

  return withAttendanceBatchLock(async () => {
    // Revalidasi kelas milik pengajar + kelas aktif; jangan mempercayai kelas_id client.
    const kelasResult = await getKelasForPengajar(userId, kelasId, {
      requireActive: true,
    });

    if (kelasResult.status !== "ok" || !kelasResult.data) {
      notFound();
    }

    const kelas = kelasResult.data;

    if (
      kelas.kelas_id !== kelasId ||
      kelas.pengajar_id !== userId ||
      kelas.status_kelas !== "aktif"
    ) {
      notFound();
    }

    // Revalidasi membership kelas_siswa aktif server-side; no global siswa; no trusted client list.
    const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);
    const activeSiswaIds = [
      ...new Set(
        memberships
          .filter(
            (item) =>
              item.kelas_id === kelas.kelas_id &&
              item.status_keanggotaan === "aktif",
          )
          .map((item) => item.siswa_id),
      ),
    ];
    const activeSiswaIdSet = new Set(activeSiswaIds);

    if (activeSiswaIds.length === 0) {
      throw new ValidationError("Belum ada siswa aktif di kelas ini", {
        field: "siswa_id",
      });
    }

    // OPTIMASI N+1: satu kali listSiswa() + Map, bukan getSiswaById per siswa.
    const siswaList = await listSiswa();
    const siswaById = new Map(siswaList.map((item) => [item.siswa_id, item]));

    // Setiap siswa harus anggota aktif kelas ini + siswa actual; no trusted client list.
    for (const siswaId of activeSiswaIds) {
      if (!siswaById.has(siswaId)) {
        notFound();
      }
    }

    // Tolak siswa_id/status/catatan yang dikirim client untuk siswa di luar kelas.
    for (const [key] of formData.entries()) {
      if (key.startsWith("status_") || key.startsWith("catatan_")) {
        const siswaId = key.replace(/^(status_|catatan_)/, "");
        if (!activeSiswaIdSet.has(siswaId)) {
          throw new ValidationError("siswa_id tidak valid", { field: "siswa_id" });
        }
      } else if (key === "siswa_id" || key === "siswa" || key === "students") {
        throw new ValidationError("siswa_id tidak valid", { field: "siswa_id" });
      }
    }

    // Validasi lengkap SEBELUM write apa pun (prevent inconsistent partial saves).
    const absensiInput = {
      kelas_id: kelas.kelas_id,
      jadwal_id: "",
      tanggal: formData.get("tanggal"),
      jam_mulai: formData.get("jam_mulai") ?? "",
      jam_selesai: formData.get("jam_selesai") ?? "",
      topik: formData.get("topik") ?? "",
      status_absensi: ABSENSI_STATUSES[0],
      created_by: userId,
    };

    const normalizedAbsensi = validateFields(absensiInput, absensiFields, {
      label: ABSENSI_TABLE,
    });

    // jam_selesai wajib setelah jam_mulai bila keduanya ada (sama repository).
    if (
      normalizedAbsensi.jam_mulai &&
      normalizedAbsensi.jam_selesai &&
      normalizedAbsensi.jam_mulai >= normalizedAbsensi.jam_selesai
    ) {
      throw new ValidationError("jam_selesai must be after jam_mulai", {
        field: "jam_selesai",
      });
    }

    // Setiap detail verified + status_kehadiran valid + catatan panjang valid SEBELUM write.
    const details = activeSiswaIds.map((siswaId) => {
      const rawStatus = formData.get(`status_${siswaId}`);
      const statusKehadiran = (rawStatus === null || rawStatus === ""
        ? "alfa"
        : String(rawStatus)
      ).trim();

      if (!KEHADIRAN_STATUSES.includes(statusKehadiran)) {
        throw new ValidationError(
          `status_kehadiran must be one of: ${KEHADIRAN_STATUSES.join(", ")}`,
          { field: "status_kehadiran" },
        );
      }

      const catatanRaw = formData.get(`catatan_${siswaId}`);
      const catatan = catatanRaw === null ? "" : String(catatanRaw);

      return { siswa_id: siswaId, status_kehadiran: statusKehadiran, catatan };
    });

    // readStates existing: satu baca per worksheet + schema + stored validation.
    const baseline = await readStates();

    const absensiSchema = getWorksheetSchema(ABSENSI_TABLE);
    const detailSchema = getWorksheetSchema(ABSENSI_DETAIL_TABLE);
    const auditSchema = getWorksheetSchema(AUDIT_TABLE);

    const operationTimestamp = nowTimestamp();
    const operationId = globalThis.crypto.randomUUID();

    // ID existing nextRecordId; no schema baru; no ID baru manual.
    const absensiId = nextRecordId(
      ID_PREFIXES.absensi,
      baseline.absensi.records.map((item) => item.record),
      "absensi_id",
    );

    const absensiRow = {
      ...normalizedAbsensi,
      absensi_id: absensiId,
      created_at: operationTimestamp,
      updated_at: operationTimestamp,
    };
    // Seluruh absensi_detail dalam satu batch; no partial create + no duplicate siswa.
    const workingDetails = baseline.detail.records.map((item) => item.record);
    const detailRows = details.map((detail) => {
      const absensiDetailId = nextRecordId(
        ID_PREFIXES.absensi_detail,
        workingDetails,
        "absensi_detail_id",
      );

      // Validasi field `absensiDetailFields` dulu; id + updated_at ditambahkan setelah (repository pattern).
      const validated = validateFields(
        {
          absensi_id: absensiId,
          siswa_id: detail.siswa_id,
          status_kehadiran: detail.status_kehadiran,
          catatan: detail.catatan,
          updated_by: userId,
        },
        absensiDetailFields,
        { label: ABSENSI_DETAIL_TABLE },
      );

      // `absensi_detail_id` + `updated_at` kolom worksheet ditambahkan setelah validasi; no unknown fields.
      const row = {
        absensi_detail_id: absensiDetailId,
        ...validated,
        updated_at: operationTimestamp,
      };

      workingDetails.push(row);
      return row;
    });

    // Satu record audit_log untuk create absensi; sama dalam batch (tidak terpisah).
    const auditRow = {
      audit_id: nextRecordId(ID_PREFIXES.audit_log, baseline.audit.records.map((item) => item.record), "audit_id"),
      idempotency_key: `${operationId}:${AUDIT_ACTION_CREATE}:${ABSENSI_TABLE}:${absensiId}`,
      user_id: userId,
      aksi: AUDIT_ACTION_CREATE,
      nama_tabel: ABSENSI_TABLE,
      record_id: absensiId,
      data_sebelum: "",
      data_sesudah: JSON.stringify(sanitizeAuditPayload(absensiRow)),
      keterangan: AUDIT_NOTE,
      created_at: operationTimestamp,
    };

    const dataRanges = [
      {
        range: buildRange(ABSENSI_TABLE, absensiSchema, baseline.absensi.maxRowNumber + 1),
        values: [rowValues(absensiSchema, absensiRow)],
      },
      ...detailRows.map((row, index) => ({
        range: buildRange(ABSENSI_DETAIL_TABLE, detailSchema, baseline.detail.maxRowNumber + index + 1),
        values: [rowValues(detailSchema, row)],
      })),
    ];
    const auditEntries = [
      {
        range: buildRange(AUDIT_TABLE, auditSchema, baseline.audit.maxRowNumber + 1),
        values: [rowValues(auditSchema, auditRow)],
      },
    ];

    // Guard concurrency sebelum satu call updateRanges; assert tidak ada append concurrent.
    const guard = await readStates();
    assertSameAuditTail(baseline.audit, guard.audit);
    if (
      guard.absensi.maxRowNumber !== baseline.absensi.maxRowNumber ||
      guard.detail.maxRowNumber !== baseline.detail.maxRowNumber
    ) {
      throw new ConflictError("Data berubah; silakan coba lagi");
    }

    // Mekanisme batch existing; `dataRanges` absensi + semua detail + `auditEntries` satu updateRanges.
    await commitAttendanceBatch({
      operationId,
      operationTimestamp,
      dataRanges,
      auditEntries,
    });

    redirect(`/pengajar/absensi/${encodeURIComponent(absensiId)}`);
  });
}
