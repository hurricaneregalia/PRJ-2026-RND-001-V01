import { connection } from "next/server";

import { GOOGLE_SHEETS_CONFIG } from "@/config/google-sheets";
import { readRange } from "@/repositories/sheets-repository";

// Satu sel saja: ringan, tidak membaca seluruh worksheet (termasuk absensi_detail).
const PROBE_RANGE = "absensi!A1:A1";
// Cache 15 detik: banyak tab/pengguna berbagi satu pembacaan, maksimal ~4 baca/menit per instance.
const CACHE_TTL_MS = 15000;

let cachePayload = null;
let cacheAt = 0;
let pendingProbe = null;

function pesanAman(value) {
  if (typeof value !== "string") {
    return "";
  }

  const spreadsheetId = GOOGLE_SHEETS_CONFIG.spreadsheetId;
  let teks = value.replace(/\s+/g, " ").trim();

  if (spreadsheetId) {
    teks = teks.split(spreadsheetId).join("[redacted]");
  }

  return teks.length > 300 ? `${teks.slice(0, 297)}...` : teks;
}

async function jalankanProbe() {
  const mulai = Date.now();

  try {
    await readRange(PROBE_RANGE);

    return {
      ok: true,
      durationMs: Date.now() - mulai,
    };
  } catch (error) {
    const httpStatus = error?.details?.status;
    const apiCode = error?.details?.apiCode;

    return {
      ok: false,
      durationMs: Date.now() - mulai,
      httpStatus: Number.isFinite(httpStatus) ? httpStatus : null,
      apiCode:
        typeof apiCode === "string" || typeof apiCode === "number"
          ? apiCode
          : null,
      message: pesanAman(error?.message) || "Gagal mengakses Google Sheets.",
    };
  }
}

function buatPayload(hasil, cached = false) {
  const checkedAt = new Date().toISOString();

  if (hasil.ok) {
    return {
      status: "ok",
      server: "online",
      googleSheets: "normal",
      checkedAt,
      googleSheetsResponseMs: hasil.durationMs,
      googleHttpStatus: null,
      googleApiCode: null,
      message: "",
      cached,
    };
  }

  return {
    status: "degraded",
    server: "online",
    googleSheets: "bermasalah",
    checkedAt,
    googleSheetsResponseMs: hasil.durationMs,
    googleHttpStatus: hasil.httpStatus,
    googleApiCode: hasil.apiCode,
    message: hasil.message,
    cached,
  };
}

function kirimJson(payload, status = 200) {
  return Response.json(payload, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

export async function GET() {
  // Pastikan handler berjalan saat request, bukan saat prerender.
  await connection();

  const sekarang = Date.now();

  // Cache singkat agar banyak tab/pengguna berbagi satu pembacaan Google Sheets.
  if (cachePayload && sekarang - cacheAt < CACHE_TTL_MS) {
    return kirimJson({ ...cachePayload, cached: true });
  }

  if (!pendingProbe) {
    pendingProbe = jalankanProbe()
      .then((hasil) => buatPayload(hasil))
      .finally(() => {
        pendingProbe = null;
      });
  }

  try {
    const payload = await pendingProbe;
    cachePayload = payload;
    cacheAt = Date.now();

    return kirimJson(payload);
  } catch {
    return kirimJson(
      {
        status: "degraded",
        server: "online",
        googleSheets: "tidak_diketahui",
        checkedAt: new Date().toISOString(),
        googleSheetsResponseMs: null,
        googleHttpStatus: null,
        googleApiCode: null,
        message: "Pemeriksaan Google Sheets gagal dijalankan.",
        cached: false,
      },
      500,
    );
  }
}
