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

import ModalGlobals from "@/components/ui/modal-globals";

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
  const dismissedRef = useRef(false);

  useEffect(() => {
    if (notification) {
      dismissedRef.current = false;
    }
  }, [notification]);

  const pulih = notification?.mode === "pulih";

  function handleDismiss() {
    if (dismissedRef.current) {
      return;
    }

    dismissedRef.current = true;
    onDismiss?.();
  }

  function handleOpenChange(open) {
    if (open || !notification) {
      return;
    }

    handleDismiss();
  }

  return (
    <ModalGlobals
      open={Boolean(notification)}
      onOpenChange={handleOpenChange}
      showTrigger={false}
      title={pulih ? "Koneksi Pulih" : "Gangguan Koneksi"}
      modalType={pulih ? "success" : "error"}
      className="max-w-md"
      contentText=""
    >
      {notification ? (
        <div className="space-y-4" aria-live={pulih ? "polite" : "assertive"}>
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                pulih ? "bg-success/15 text-success" : "bg-error/15 text-error"
              }`}
            >
              {pulih ? <FiWifi size={28} /> : <FiAlertTriangle size={28} />}
            </div>

            <div
              className={`text-xs font-bold uppercase tracking-wider ${
                pulih ? "text-success" : "text-error"
              }`}
            >
              {pulih ? "Status Normal" : "Peringatan Sistem"}
            </div>
          </div>

          {pulih ? (
            <div className="flex items-start gap-3 rounded-xl bg-success/10 p-4">
              <FiCheckCircle
                className="mt-0.5 shrink-0 text-success"
                size={22}
              />

              <div>
                <p className="font-semibold text-success">
                  Semua layanan kembali normal
                </p>

                <p className="mt-1 text-sm opacity-75">
                  Aplikasi dan data sudah dapat diakses kembali.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {notification.issues.map((issue) => {
                const label = labelGangguan(issue);

                return (
                  <div
                    key={issue.key}
                    className="space-y-2 rounded-xl border border-base-300 p-4"
                  >
                    <div className="flex items-start gap-2">
                      <FiAlertTriangle
                        className="mt-1 shrink-0 text-error"
                        size={17}
                      />

                      <p className="text-sm font-semibold">{label.title}</p>
                    </div>

                    <p className="text-sm leading-relaxed opacity-70">
                      {label.description}
                    </p>

                    {issue.httpStatus !== null &&
                      issue.httpStatus !== undefined && (
                        <div className="rounded-lg bg-base-200 p-2 text-xs">
                          <span className="font-semibold">
                            Kode respons server:
                          </span>{" "}
                          {issue.httpStatus}
                        </div>
                      )}

                    {issue.message && (
                      <div className="wrap-break-word rounded-lg bg-base-200 p-2 text-xs">
                        <span className="font-semibold">Pesan teknis:</span>{" "}
                        {issue.message}
                      </div>
                    )}
                    <p className="text-sm font-semibold flex gap-2 items-center mt-6">
                      <FiClock size={19} className="opacity-70" />{" "}
                      {formatWaktuMonitoring(notification.at)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <Link
              href="/monitoring-koneksi"
              onClick={handleDismiss}
              className="btn btn-outline btn-primary w-full"
            >
              <FiActivity size={18} />
              Pemeriksaan
            </Link>

            <form method="dialog">
              <button
                type="submit"
                onClick={handleDismiss}
                className={`btn w-full ${pulih ? "btn-success" : "btn-error"}`}
              >
                <FiX size={18} />
                Tutup
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </ModalGlobals>
  );
}
