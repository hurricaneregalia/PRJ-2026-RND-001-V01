"use client";

import Link from "next/link";

const LABEL_GANGGUAN = {
  "internet-terputus": {
    title: "Internet Tidak Tersambung",
    description:
      "Perangkat belum terhubung ke internet. Periksa koneksi Wi-Fi atau data seluler, lalu coba lagi.",
  },
  "server-offline": {
    title: "Layanan Aplikasi Tidak Dapat Dihubungi",
    description:
      "Aplikasi belum dapat terhubung ke layanan utamanya. Coba lagi beberapa saat.",
  },
  "google-sheets-bermasalah": {
    title: "Data Aplikasi Bermasalah",
    description: "Data aplikasi belum dapat diakses. Coba lagi beberapa saat.",
  },
};

function labelGangguan(issue) {
  return (
    LABEL_GANGGUAN[issue.key] || {
      title: issue.title,
      description: issue.description,
    }
  );
}

export function formatWaktuMonitoring(value) {
  if (!value) {
    return "-";
  }

  const tanggal = new Date(value);

  if (Number.isNaN(tanggal.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(tanggal);
}

export default function ConnectionNotification({ notification, onDismiss }) {
  if (!notification) {
    return null;
  }

  const pulih = notification.mode === "pulih";

  return (
    <div className="modal modal-open">
      <aside
        role="status"
        aria-live={pulih ? "polite" : "assertive"}
        aria-label="Notifikasi monitoring koneksi"
        className="modal-box"
      >
        <p>
          <strong>{pulih ? "Koneksi Pulih" : "Gangguan Koneksi"}</strong>{" "}
          <button type="button" onClick={onDismiss} aria-label="Tutup notifikasi">
            Tutup
          </button>
        </p>

        {pulih ? (
          <p>Aplikasi dan data sudah dapat diakses kembali.</p>
        ) : (
          <ul>
            {notification.issues.map((issue) => {
              const label = labelGangguan(issue);

              return (
                <li key={issue.key}>
                  <strong>{label.title}</strong>
                  <p>{label.description}</p>
                  {issue.httpStatus !== null && issue.httpStatus !== undefined ? (
                    <p>Kode respons server: {issue.httpStatus}</p>
                  ) : null}
                  {issue.message ? <p>Pesan teknis: {issue.message}</p> : null}
                </li>
              );
            })}
          </ul>
        )}

        <p>
          Waktu kejadian:{" "}
          <time dateTime={notification.at}>
            {formatWaktuMonitoring(notification.at)}
          </time>
        </p>

        <p>
          <Link href="/monitoring-koneksi">Lihat riwayat pemeriksaan</Link>
        </p>
      </aside>
    </div>
  );
}
