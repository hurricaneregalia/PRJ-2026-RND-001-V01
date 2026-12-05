"use client";

import Link from "next/link";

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
    <aside
      role="status"
      aria-live={pulih ? "polite" : "assertive"}
      aria-label="Notifikasi monitoring koneksi"
    >
      <p>
        <strong>{pulih ? "KONEKSI PULIH" : "GANGGUAN KONEKSI"}</strong>{" "}
        <button type="button" onClick={onDismiss} aria-label="Tutup notifikasi">
          Tutup
        </button>
      </p>

      {pulih ? (
        <p>Koneksi aplikasi dan Google Sheets kembali normal.</p>
      ) : (
        <ul>
          {notification.issues.map((issue) => (
            <li key={issue.key}>
              <strong>{issue.title}</strong>
              <p>{issue.description}</p>
              {issue.httpStatus !== null && issue.httpStatus !== undefined ? (
                <p>HTTP Status: {issue.httpStatus}</p>
              ) : null}
              {issue.message ? <p>Pesan: {issue.message}</p> : null}
            </li>
          ))}
        </ul>
      )}

      <p>
        Waktu kejadian:{" "}
        <time dateTime={notification.at}>
          {formatWaktuMonitoring(notification.at)}
        </time>
      </p>

      <p>
        <Link href="/monitoring-koneksi">Lihat riwayat monitoring</Link>
      </p>
    </aside>
  );
}
