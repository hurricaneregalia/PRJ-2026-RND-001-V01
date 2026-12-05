"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  CONNECTION_CHECK_EVENT,
  CONNECTION_UPDATE_EVENT,
  MONITORING_STATUS_LABELS,
  bacaRiwayatMonitoring,
  bacaSnapshotTerakhir,
} from "@/components/monitoring/connection-monitor";
import { formatWaktuMonitoring } from "@/components/monitoring/connection-notification";

function labelStatus(kategori, nilai) {
  return MONITORING_STATUS_LABELS[kategori]?.[nilai] || "TIDAK DIKETAHUI";
}

function tampilkanRespons(nilai) {
  return Number.isFinite(nilai) ? `${nilai} ms` : "-";
}

function tampilkanHttpStatus(nilai) {
  return Number.isFinite(nilai) ? String(nilai) : "-";
}

export default function MonitoringKoneksiPage() {
  const [snapshot, setSnapshot] = useState(null);
  const [riwayat, setRiwayat] = useState([]);

  useEffect(() => {
    function sinkronkan() {
      setSnapshot(bacaSnapshotTerakhir());
      setRiwayat(bacaRiwayatMonitoring());
    }

    sinkronkan();

    function saatDiperbarui() {
      sinkronkan();
    }

    window.addEventListener(CONNECTION_UPDATE_EVENT, saatDiperbarui);
    window.addEventListener("storage", saatDiperbarui);

    return () => {
      window.removeEventListener(CONNECTION_UPDATE_EVENT, saatDiperbarui);
      window.removeEventListener("storage", saatDiperbarui);
    };
  }, []);

  function mintaPeriksa() {
    window.dispatchEvent(new CustomEvent(CONNECTION_CHECK_EVENT));
  }

  return (
    <main>
      <header>
        <h1>Monitoring Koneksi</h1>
        <p>
          <Link href="/">Beranda</Link> / Monitoring Koneksi
        </p>
      </header>

      <section>
        <h2>Status Saat Ini</h2>
        {snapshot ? (
          <ul>
            <li>
              Internet:{" "}
              <strong>
                {labelStatus("internet", snapshot.internet)}
              </strong>
            </li>
            <li>
              Server aplikasi:{" "}
              <strong>{labelStatus("server", snapshot.server)}</strong>
            </li>
            <li>
              Google Sheets:{" "}
              <strong>
                {labelStatus("googleSheets", snapshot.googleSheets)}
              </strong>
            </li>
            <li>
              Waktu pemeriksaan terakhir:{" "}
              <time dateTime={snapshot.checkedAt || undefined}>
                {formatWaktuMonitoring(snapshot.checkedAt)}
              </time>
            </li>
            <li>
              Waktu respons Google Sheets:{" "}
              {tampilkanRespons(snapshot.googleSheetsResponseMs)}
            </li>
            <li>HTTP status: {tampilkanHttpStatus(snapshot.httpStatus)}</li>
            <li>Kode API: {snapshot.apiCode || "-"}</li>
            <li>Error terakhir: {snapshot.message || "-"}</li>
          </ul>
        ) : (
          <p>
            Belum ada data pemeriksaan. Monitoring berjalan otomatis setiap 15
            detik.
          </p>
        )}
        <p>
          <button type="button" onClick={mintaPeriksa}>
            Periksa sekarang
          </button>
        </p>
      </section>

      <section>
        <h2>Riwayat Pemeriksaan</h2>
        {riwayat.length === 0 ? (
          <p>Belum ada riwayat pemeriksaan.</p>
        ) : (
          <ol>
            {riwayat.map((item, index) => (
              <li key={`${item.checkedAt || "tanpa-waktu"}-${index}`}>
                <p>
                  <time dateTime={item.checkedAt || undefined}>
                    {formatWaktuMonitoring(item.checkedAt)}
                  </time>
                </p>
                <ul>
                  <li>Internet: {labelStatus("internet", item.internet)}</li>
                  <li>Server: {labelStatus("server", item.server)}</li>
                  <li>
                    Google Sheets:{" "}
                    {labelStatus("googleSheets", item.googleSheets)}
                  </li>
                  <li>
                    Waktu respons Google Sheets:{" "}
                    {tampilkanRespons(item.googleSheetsResponseMs)}
                  </li>
                  <li>
                    HTTP status: {tampilkanHttpStatus(item.httpStatus)}
                  </li>
                  <li>Error: {item.message || "-"}</li>
                </ul>
              </li>
            ))}
          </ol>
        )}
        <p>
          Riwayat disimpan sementara di browser (localStorage), maksimal 50
          pemeriksaan terakhir. Riwayat tidak disimpan ke Google Sheets.
        </p>
      </section>
    </main>
  );
}
