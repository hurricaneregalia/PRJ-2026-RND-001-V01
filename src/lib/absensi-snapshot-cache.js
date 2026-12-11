import { createHash } from "node:crypto";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { isValidDate, isValidDateTime } from "@/lib/validation";

export const ABSENSI_BATCH_SIZE = 20;

const SNAPSHOT_TTL_MS = 60_000;
const CURSOR_VERSION = 1;
const MAX_CURSOR_LENGTH = 512;
const SNAPSHOT_KEY = Symbol.for("absensi.snapshot-cache");

function readSnapshot() {
  return globalThis[SNAPSHOT_KEY] ?? null;
}

function writeSnapshot(snapshot) {
  globalThis[SNAPSHOT_KEY] = snapshot;
}

function createdAtValue(item) {
  const value = String(item?.created_at ?? "").trim();

  return isValidDateTime(value) ? value : "";
}

function tanggalValue(item) {
  return String(item?.tanggal ?? "").trim();
}

export function compareAbsensi(a, b) {
  const createdA = createdAtValue(a);
  const createdB = createdAtValue(b);

  if (createdA !== createdB) {
    return createdB.localeCompare(createdA);
  }

  const tanggalA = tanggalValue(a);
  const tanggalB = tanggalValue(b);

  if (tanggalA !== tanggalB) {
    return tanggalB.localeCompare(tanggalA);
  }

  return String(a?.absensi_id ?? "").localeCompare(String(b?.absensi_id ?? ""));
}

function buildSnapshotId(records) {
  const hash = createHash("sha256");

  records.forEach((item) => {
    hash.update(
      [
        item.absensi_id ?? "",
        createdAtValue(item),
        tanggalValue(item),
        item.kelas_id ?? "",
        item.nama_kelas ?? "",
        item.topik ?? "",
        item.status_absensi ?? "",
      ].join("\u0000"),
    );
    hash.update("\n");
  });

  return hash.digest("hex").slice(0, 32);
}

async function buildSnapshot(kelas) {
  const absensi = await listAbsensi();
  const kelasRecords = kelas ?? (await listKelas());
  const kelasById = new Map(kelasRecords.map((item) => [item.kelas_id, item]));
  const records = [...absensi].sort(compareAbsensi).map((item) => ({
    ...item,
    nama_kelas: kelasById.get(item.kelas_id)?.nama_kelas || "",
  }));

  return {
    id: buildSnapshotId(records),
    records,
    expiresAt: Date.now() + SNAPSHOT_TTL_MS,
  };
}

export async function getAbsensiSnapshot({ kelas } = {}) {
  const cached = readSnapshot();

  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const snapshot = await buildSnapshot(kelas);
  writeSnapshot(snapshot);

  return snapshot;
}

export function invalidateAbsensiSnapshot() {
  writeSnapshot(null);
}

export function encodeAbsensiCursor(snapshot, record) {
  const payload = {
    v: CURSOR_VERSION,
    sid: snapshot.id,
    createdAt: createdAtValue(record),
    tanggal: tanggalValue(record),
    absensiId: String(record?.absensi_id ?? ""),
  };

  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeAbsensiCursor(value) {
  if (typeof value !== "string" || value.length === 0) {
    return null;
  }

  if (value.length > MAX_CURSOR_LENGTH) {
    return null;
  }

  let payload;

  try {
    payload = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }

  if (payload.v !== CURSOR_VERSION) {
    return null;
  }

  if (typeof payload.sid !== "string" || !/^[0-9a-f]{32}$/.test(payload.sid)) {
    return null;
  }

  if (typeof payload.createdAt !== "string") {
    return null;
  }

  if (payload.createdAt !== "" && !isValidDateTime(payload.createdAt)) {
    return null;
  }

  if (
    typeof payload.tanggal !== "string" ||
    (payload.tanggal !== "" && !isValidDate(payload.tanggal))
  ) {
    return null;
  }

  if (
    typeof payload.absensiId !== "string" ||
    !/^ABS-\d{4}$/.test(payload.absensiId)
  ) {
    return null;
  }

  return {
    sid: payload.sid,
    created_at: payload.createdAt,
    tanggal: payload.tanggal,
    absensi_id: payload.absensiId,
  };
}

export function getAbsensiBatch(snapshot, cursor) {
  const startIndex = cursor
    ? snapshot.records.findIndex((record) => compareAbsensi(record, cursor) > 0)
    : 0;
  const start = cursor
    ? startIndex === -1
      ? snapshot.records.length
      : startIndex
    : 0;
  const records = snapshot.records.slice(start, start + ABSENSI_BATCH_SIZE);
  const last = records[records.length - 1];

  return {
    records,
    nextCursor: last ? encodeAbsensiCursor(snapshot, last) : null,
    hasMore: start + records.length < snapshot.records.length,
  };
}
