"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

import {
  FiWifi,
  FiAlertTriangle,
  FiInfo,
  FiClock,
  FiActivity,
  FiX,
  FiCheckCircle,
} from "react-icons/fi";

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
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (notification && dialog && !dialog.open) {
      dialog.showModal();
    }

    if (!notification && dialog?.open) {
      dialog.close();
    }
  }, [notification]);

  if (!notification) {
    return null;
  }

  const pulih = notification.mode === "pulih";

  function handleDismiss() {
    dialogRef.current?.close();
    onDismiss?.();
  }

  function handleBackdrop(event) {
    if (event.target === dialogRef.current) {
      handleDismiss();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal modal-bottom sm:modal-middle"
      onClick={handleBackdrop}
      onCancel={handleDismiss}
      aria-live={pulih ? "polite" : "assertive"}
      aria-label="Notifikasi monitoring koneksi"
    >
      <div className="modal-box max-w-md p-0 overflow-hidden rounded-2xl shadow-2xl">
        {/* Header */}
        <div className={`p-6 ${pulih ? "bg-success/10" : "bg-error/10"}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                  pulih
                    ? "bg-success/15 text-success"
                    : "bg-error/15 text-error"
                }`}
              >
                {pulih ? <FiWifi size={28} /> : <FiAlertTriangle size={28} />}
              </div>

              <div>
                <div
                  className={`text-xs font-bold uppercase tracking-wider mb-1 ${
                    pulih ? "text-success" : "text-error"
                  }`}
                >
                  {pulih ? "Status Normal" : "Peringatan Sistem"}
                </div>

                <h3 className="text-xl font-bold">
                  {pulih ? "Koneksi Pulih" : "Gangguan Koneksi"}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="btn btn-sm btn-circle btn-ghost"
              aria-label="Tutup notifikasi"
            >
              <FiX size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {pulih ? (
            <div className="flex items-start gap-3 rounded-xl bg-success/10 p-4">
              <FiCheckCircle
                className="text-success shrink-0 mt-0.5"
                size={22}
              />

              <div>
                <p className="font-semibold text-success">
                  Semua layanan kembali normal
                </p>

                <p className="text-sm opacity-75 mt-1">
                  Aplikasi dan data sudah dapat diakses kembali.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <FiInfo className="text-error" size={18} />
                <span>Detail gangguan yang terdeteksi</span>
              </div>

              {notification.issues.map((issue) => {
                const label = labelGangguan(issue);

                return (
                  <div
                    key={issue.key}
                    className="rounded-xl border border-base-300 p-4 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <FiAlertTriangle
                        className="text-error shrink-0 mt-1"
                        size={17}
                      />

                      <p className="font-semibold text-sm">{label.title}</p>
                    </div>

                    <p className="text-sm opacity-70 leading-relaxed">
                      {label.description}
                    </p>

                    {issue.httpStatus !== null &&
                      issue.httpStatus !== undefined && (
                        <div className="text-xs bg-base-200 rounded-lg p-2">
                          <span className="font-semibold">
                            Kode respons server:
                          </span>{" "}
                          {issue.httpStatus}
                        </div>
                      )}

                    {issue.message && (
                      <div className="text-xs bg-base-200 rounded-lg p-2 wrap-break-word">
                        <span className="font-semibold">Pesan teknis:</span>{" "}
                        {issue.message}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Timestamp */}
          <div className="flex items-center gap-3 mt-6 pt-4 border-t border-base-300">
            <div className="w-10 h-10 rounded-xl bg-base-200 flex items-center justify-center">
              <FiClock size={19} className="opacity-70" />
            </div>

            <div>
              <p className="text-xs opacity-60">Waktu kejadian</p>

              <p className="text-sm font-semibold">
                {formatWaktuMonitoring(notification.at)}
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-col gap-3 mt-6">
            <Link
              href="/monitoring-koneksi"
              onClick={handleDismiss}
              className="btn btn-outline btn-primary w-full"
            >
              <FiActivity size={18} />
              Lihat Riwayat Pemeriksaan
            </Link>

            <button
              type="button"
              onClick={handleDismiss}
              className={`btn w-full ${pulih ? "btn-success" : "btn-error"}`}
            >
              <FiX size={18} />
              Tutup Notifikasi
            </button>
          </div>
        </div>
      </div>

      {/* Backdrop */}
      <form method="dialog" className="modal-backdrop">
        <button
          type="submit"
          onClick={handleDismiss}
          aria-label="Tutup notifikasi"
        >
          close
        </button>
      </form>
    </dialog>
  );
}
