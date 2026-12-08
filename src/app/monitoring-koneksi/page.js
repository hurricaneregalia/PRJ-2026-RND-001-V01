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

function labelStatusSederhana(kategori, nilai) {
  if (kategori === "internet") {
    if (nilai === "terhubung") return "Tersambung";
    if (nilai === "terputus") return "Tidak tersambung";
    return "Belum diketahui";
  }

  if (kategori === "server") {
    if (nilai === "online") return "Normal";
    if (nilai === "offline") return "Tidak dapat dihubungi";
    return "Belum diketahui";
  }

  if (kategori === "googleSheets") {
    if (nilai === "normal") return "Normal";
    if (nilai === "bermasalah") return "Bermasalah";
    return "Belum diketahui";
  }

  return "Belum diketahui";
}

function pesanKondisi(snapshot) {
  if (snapshot.internet === "terputus") {
    return "Perangkat tidak terhubung ke internet. Periksa koneksi Wi-Fi atau data seluler, lalu tekan Periksa sekarang.";
  }

  if (snapshot.server === "offline") {
    return "Layanan aplikasi belum dapat dihubungi. Tunggu beberapa saat, lalu tekan Periksa sekarang.";
  }

  if (snapshot.googleSheets === "bermasalah") {
    return "Data aplikasi belum dapat diakses. Coba lagi beberapa saat lagi.";
  }

  if (
    snapshot.internet === "terhubung" &&
    snapshot.server === "online" &&
    snapshot.googleSheets === "normal"
  ) {
    return "Semua layanan berjalan normal. Tidak ada tindakan yang diperlukan.";
  }

  return "Status layanan belum dapat dipastikan. Tekan Periksa sekarang untuk memeriksa ulang.";
}

function tampilkanRespons(nilai, kosong = "-") {
  return Number.isFinite(nilai) ? `${nilai} ms` : kosong;
}

function tampilkanHttpStatus(nilai, kosong = "-") {
  return Number.isFinite(nilai) ? String(nilai) : kosong;
}

function tampilkanTeks(nilai, kosong = "-") {
  if (nilai === null || nilai === undefined || nilai === "") {
    return kosong;
  }

  return String(nilai);
}

function tampilkanWaktu(nilai, kosong = "-") {
  if (!nilai) {
    return kosong;
  }

  const hasil = formatWaktuMonitoring(nilai);
  return hasil === "-" ? kosong : hasil;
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
          <>
            <ul>
              <li>
                Internet:{" "}
                <strong>
                  {labelStatusSederhana("internet", snapshot.internet)}
                </strong>
              </li>
              <li>
                Layanan aplikasi:{" "}
                <strong>
                  {labelStatusSederhana("server", snapshot.server)}
                </strong>
              </li>
              <li>
                Data aplikasi:{" "}
                <strong>
                  {labelStatusSederhana("googleSheets", snapshot.googleSheets)}
                </strong>
              </li>
              <li>
                Terakhir diperiksa:{" "}
                <time dateTime={snapshot.checkedAt || undefined}>
                  {tampilkanWaktu(snapshot.checkedAt, "Tidak tersedia")}
                </time>
              </li>
              <li>
                Kecepatan akses data:{" "}
                {tampilkanRespons(
                  snapshot.googleSheetsResponseMs,
                  "Tidak tersedia",
                )}
              </li>
            </ul>

            <p>{pesanKondisi(snapshot)}</p>

            <p>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  document
                    .getElementById("modal-detail-monitoring-koneksi")
                    .showModal()
                }
              >
                Lihat detail teknis
              </button>
            </p>

            <dialog
              id="modal-detail-monitoring-koneksi"
              className="modal "
              aria-labelledby="modal-detail-monitoring-koneksi-title"
            >
              <div className="modal-box ">
                <h3 id="modal-detail-monitoring-koneksi-title">
                  Detail Teknis Pemeriksaan
                </h3>

                <ul>
                  <li>
                    Waktu pemeriksaan terakhir:{" "}
                    {tampilkanWaktu(snapshot.checkedAt, "Tidak tersedia")}
                  </li>
                  <li>
                    Waktu respons Google Sheets:{" "}
                    {tampilkanRespons(
                      snapshot.googleSheetsResponseMs,
                      "Tidak tersedia",
                    )}
                  </li>
                  <li>
                    HTTP status:{" "}
                    {tampilkanHttpStatus(snapshot.httpStatus, "Tidak tersedia")}
                  </li>
                  <li>
                    Kode API:{" "}
                    {tampilkanTeks(snapshot.apiCode, "Tidak tersedia")}
                  </li>
                  <li>
                    Error terakhir:{" "}
                    {tampilkanTeks(snapshot.message, "Tidak tersedia")}
                  </li>
                </ul>

                <form method="dialog" className="modal-action">
                  <button className="btn">Tutup</button>
                </form>
              </div>

              <form method="dialog" className="modal-backdrop">
                <button>Tutup</button>
              </form>
            </dialog>
          </>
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
                  <li>HTTP status: {tampilkanHttpStatus(item.httpStatus)}</li>
                  <li>Error: {item.message || "-"}</li>
                </ul>
              </li>
            ))}
          </ol>
        )}
        <p>
          Riwayat hanya tersimpan sementara di perangkat ini, maksimal 50
          pemeriksaan terakhir. Riwayat tidak disimpan ke penyimpanan data
          aplikasi.
        </p>
      </section>
    </main>
  );
}
