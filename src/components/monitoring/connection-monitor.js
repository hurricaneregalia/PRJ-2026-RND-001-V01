"use client";

import { useEffect, useState } from "react";

import ConnectionNotification from "@/components/monitoring/connection-notification";

export const CONNECTION_HISTORY_KEY = "monitoring-koneksi:history:v1";
export const CONNECTION_LATEST_KEY = "monitoring-koneksi:latest:v1";
export const CONNECTION_UPDATE_EVENT = "monitoring-koneksi:update";
export const CONNECTION_CHECK_EVENT = "monitoring-koneksi:check";
export const CONNECTION_POLL_INTERVAL_MS = 15000;
export const CONNECTION_REQUEST_TIMEOUT_MS = 8000;

const HISTORY_LIMIT = 50;
const HEALTH_ENDPOINT = "/api/monitoring/health";

export const INTERNET_STATUS = {
  terhubung: "terhubung",
  terputus: "terputus",
};

export const SERVER_STATUS = {
  online: "online",
  offline: "offline",
  tidakDiketahui: "tidak_diketahui",
};

export const GOOGLE_SHEETS_STATUS = {
  normal: "normal",
  bermasalah: "bermasalah",
  tidakDiketahui: "tidak_diketahui",
};

export const MONITORING_STATUS_LABELS = {
  internet: {
    terhubung: "TERHUBUNG",
    terputus: "TERPUTUS",
  },
  server: {
    online: "ONLINE",
    offline: "OFFLINE",
    tidak_diketahui: "TIDAK DIKETAHUI",
  },
  googleSheets: {
    normal: "NORMAL",
    bermasalah: "BERMASALAH",
    tidak_diketahui: "TIDAK DIKETAHUI",
  },
};

function sekarang() {
  return new Date().toISOString();
}

export function bacaSnapshotTerakhir() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const mentah = window.localStorage.getItem(CONNECTION_LATEST_KEY);

    if (!mentah) {
      return null;
    }

    const data = JSON.parse(mentah);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

export function bacaRiwayatMonitoring() {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const mentah = window.localStorage.getItem(CONNECTION_HISTORY_KEY);

    if (!mentah) {
      return [];
    }

    const data = JSON.parse(mentah);
    return Array.isArray(data)
      ? data.filter((item) => item && typeof item === "object")
      : [];
  } catch {
    return [];
  }
}

function simpanSnapshot(snapshot) {
  try {
    window.localStorage.setItem(CONNECTION_LATEST_KEY, JSON.stringify(snapshot));

    const riwayat = bacaRiwayatMonitoring();
    const riwayatBaru = [snapshot, ...riwayat].slice(0, HISTORY_LIMIT);

    window.localStorage.setItem(
      CONNECTION_HISTORY_KEY,
      JSON.stringify(riwayatBaru),
    );
  } catch {
    // localStorage penuh atau diblokir: monitoring tetap berjalan tanpa riwayat.
  }
}

function buatGangguan(snapshot) {
  const gangguan = [];

  if (snapshot.internet === INTERNET_STATUS.terputus) {
    gangguan.push({
      key: "internet-terputus",
      title: "INTERNET TERPUTUS",
      description: "Perangkat tidak dapat terhubung ke internet.",
      httpStatus: null,
      message: "",
    });
  }

  if (snapshot.server === SERVER_STATUS.offline) {
    gangguan.push({
      key: "server-offline",
      title: "SERVER TIDAK MERESPONS",
      description: "Server aplikasi tidak dapat dihubungi.",
      httpStatus: null,
      message: "",
    });
  }

  if (snapshot.googleSheets === GOOGLE_SHEETS_STATUS.bermasalah) {
    gangguan.push({
      key: "google-sheets-bermasalah",
      title: "GOOGLE SHEETS BERMASALAH",
      description: "Database Google Sheets gagal diakses.",
      httpStatus: snapshot.httpStatus,
      message: snapshot.message,
    });
  }

  return gangguan;
}

function snapshotDariRespons(payload) {
  const googleSheets =
    payload?.googleSheets === GOOGLE_SHEETS_STATUS.normal ||
    payload?.googleSheets === GOOGLE_SHEETS_STATUS.bermasalah
      ? payload.googleSheets
      : GOOGLE_SHEETS_STATUS.tidakDiketahui;

  return {
    checkedAt:
      typeof payload?.checkedAt === "string" ? payload.checkedAt : sekarang(),
    internet: INTERNET_STATUS.terhubung,
    server: SERVER_STATUS.online,
    googleSheets,
    googleSheetsResponseMs: Number.isFinite(payload?.googleSheetsResponseMs)
      ? payload.googleSheetsResponseMs
      : null,
    httpStatus: Number.isFinite(payload?.googleHttpStatus)
      ? payload.googleHttpStatus
      : null,
    apiCode:
      typeof payload?.googleApiCode === "string" ||
      typeof payload?.googleApiCode === "number"
        ? payload.googleApiCode
        : null,
    message: typeof payload?.message === "string" ? payload.message : "",
  };
}

export default function ConnectionMonitor() {
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    let aktif = true;
    let intervalId = null;
    let timerAwal = null;
    let controllerAktif = null;
    let timerPulih = null;
    let signatureGangguan = "";

    function bersihkanTimerPulih() {
      if (timerPulih) {
        clearTimeout(timerPulih);
        timerPulih = null;
      }
    }

    function publikasikan(snapshot) {
      if (!aktif) {
        return;
      }

      simpanSnapshot(snapshot);
      window.dispatchEvent(
        new CustomEvent(CONNECTION_UPDATE_EVENT, { detail: snapshot }),
      );

      const gangguan = buatGangguan(snapshot);
      const signature = gangguan.map((item) => item.key).join("|");

      if (gangguan.length > 0) {
        bersihkanTimerPulih();

        // Notifikasi hanya saat jenis gangguan berubah, bukan tiap 15 detik.
        if (signature !== signatureGangguan) {
          signatureGangguan = signature;
          setNotification({
            mode: "gangguan",
            issues: gangguan,
            at: snapshot.checkedAt,
          });
        }

        return;
      }

      if (signatureGangguan) {
        signatureGangguan = "";
        setNotification({
          mode: "pulih",
          issues: [],
          at: snapshot.checkedAt,
        });

        bersihkanTimerPulih();
        timerPulih = setTimeout(() => {
          if (aktif) {
            setNotification((sebelumnya) =>
              sebelumnya?.mode === "pulih" ? null : sebelumnya,
            );
          }
        }, 8000);
      }
    }

    function publikasikanInternetTerputus() {
      publikasikan({
        checkedAt: sekarang(),
        internet: INTERNET_STATUS.terputus,
        server: SERVER_STATUS.tidakDiketahui,
        googleSheets: GOOGLE_SHEETS_STATUS.tidakDiketahui,
        googleSheetsResponseMs: null,
        httpStatus: null,
        apiCode: null,
        message: "",
      });
    }

    async function periksa() {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        publikasikanInternetTerputus();
        return;
      }

      if (controllerAktif) {
        const sebelumnya = controllerAktif;
        controllerAktif = null;
        sebelumnya.abort();
      }

      const controller = new AbortController();
      controllerAktif = controller;

      const timeoutId = setTimeout(
        () => controller.abort(),
        CONNECTION_REQUEST_TIMEOUT_MS,
      );

      try {
        const respons = await fetch(HEALTH_ENDPOINT, {
          method: "GET",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        let payload = null;

        try {
          payload = await respons.json();
        } catch {
          payload = null;
        }

        if (!aktif || controllerAktif !== controller) {
          return;
        }

        // Server merespons: server online. Status Google Sheets hanya dari payload server.
        publikasikan(snapshotDariRespons(payload));
      } catch (error) {
        if (!aktif || controllerAktif !== controller) {
          return;
        }

        const timeout = error?.name === "AbortError";

        publikasikan({
          checkedAt: sekarang(),
          internet: INTERNET_STATUS.terhubung,
          server: SERVER_STATUS.offline,
          googleSheets: GOOGLE_SHEETS_STATUS.tidakDiketahui,
          googleSheetsResponseMs: null,
          httpStatus: null,
          apiCode: null,
          message: timeout
            ? "Pemeriksaan melewati batas waktu."
            : "Server aplikasi tidak dapat dihubungi.",
        });
      } finally {
        clearTimeout(timeoutId);

        if (controllerAktif === controller) {
          controllerAktif = null;
        }
      }
    }

    function saatOnline() {
      periksa();
    }

    function saatOffline() {
      if (controllerAktif) {
        const sebelumnya = controllerAktif;
        controllerAktif = null;
        sebelumnya.abort();
      }

      publikasikanInternetTerputus();
    }

    function saatDimintaPeriksa() {
      periksa();
    }

    // Pemeriksaan awal ditunda sedikit agar remount StrictMode tidak mengirim request ganda.
    timerAwal = setTimeout(periksa, 0);
    intervalId = setInterval(periksa, CONNECTION_POLL_INTERVAL_MS);

    window.addEventListener("online", saatOnline);
    window.addEventListener("offline", saatOffline);
    window.addEventListener(CONNECTION_CHECK_EVENT, saatDimintaPeriksa);

    return () => {
      aktif = false;

      if (timerAwal) {
        clearTimeout(timerAwal);
      }

      if (intervalId) {
        clearInterval(intervalId);
      }

      bersihkanTimerPulih();

      if (controllerAktif) {
        const sebelumnya = controllerAktif;
        controllerAktif = null;
        sebelumnya.abort();
      }

      window.removeEventListener("online", saatOnline);
      window.removeEventListener("offline", saatOffline);
      window.removeEventListener(CONNECTION_CHECK_EVENT, saatDimintaPeriksa);
    };
  }, []);

  function tutupNotifikasi() {
    setNotification(null);
  }

  return (
    <ConnectionNotification
      notification={notification}
      onDismiss={tutupNotifikasi}
    />
  );
}
