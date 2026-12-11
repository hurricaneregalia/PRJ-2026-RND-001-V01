"use client";

import { useMemo } from "react";
import { BiCheck, BiEnvelope } from "react-icons/bi";
import { BsExclamationDiamond } from "react-icons/bs";
import { GiHealthNormal } from "react-icons/gi";

const STATUS_CONFIG = [
  {
    key: "hadir",
    label: "Hadir",
    color: "var(--color-success)",
    textColor: "text-success",
    bg: "bg-success",
    icon: <BiCheck />,
  },
  {
    key: "izin",
    label: "Izin",
    color: "var(--color-info)",
    textColor: "text-info",
    bg: "bg-info",
    icon: <BiEnvelope />,
  },
  {
    key: "sakit",
    label: "Sakit",
    color: "var(--color-warning)",
    textColor: "text-warning",
    bg: "bg-warning",
    icon: <GiHealthNormal />,
  },
  {
    key: "alfa",
    label: "Alfa",
    color: "var(--color-error)",
    textColor: "text-error",
    bg: "bg-error",
    icon: <BsExclamationDiamond />,
  },
];

export default function GrafikAdminDashboard({
  detailFinal = [],
  persentaseByStatus = {},
  totalSiswa = 0,
}) {
  const data = useMemo(() => {
    return STATUS_CONFIG.map((status) => ({
      ...status,
      value: Math.max(
        0,
        Math.min(100, Number(persentaseByStatus?.[status.key]) || 0),
      ),
    }));
  }, [persentaseByStatus]);

  const totalPersentase = data.reduce((total, item) => total + item.value, 0);

  const totalData = detailFinal.length;

  const gradient = useMemo(() => {
    let current = 0;

    const segments = data.map((item) => {
      const start = current;
      current += item.value;

      return `${item.color} ${start}% ${current}%`;
    });

    return `conic-gradient(${segments.join(", ")})`;
  }, [data]);

  if (totalData === 0) {
    return (
      <section className="w-full space-y-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
            Academic Overview
          </p>

          <h2 className="text-2xl font-bold mt-1">Grafik Absensi Siswa</h2>
        </div>

        <div className="card bg-base-100 border border-base-300  ">
          <div className="card-body items-center text-center py-12">
            <div className="w-20 h-20 rounded-3xl bg-primary text-primary-content flex items-center justify-center text-3xl">
              📊
            </div>

            <h3 className="font-bold text-lg mt-2">Belum ada data absensi</h3>

            <p className="text-sm text-base-content/70 max-w-xs">
              Data grafik kehadiran siswa akan ditampilkan setelah data absensi
              tersedia.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full grid sm:grid-cols-2 grid-cols-1 gap-2 px-4">
      {/* Main Card */}
      <div className="card bg-base-100 border border-base-300 overflow-hidden rounded-3xl">
        <div className="card-body p-5 sm:p-6">
          {/* Donut Chart */}
          <div className="flex flex-col sm:flex-row items-center gap-6 justify-center">
            <div
              className="relative w-48 h-48 shrink-0 rounded-full flex items-center justify-center"
              style={{
                background:
                  totalPersentase > 0 ? gradient : "var(--color-base-300)",
              }}
            >
              <div className="absolute inset-5 rounded-full bg-base-100 flex flex-col items-center justify-center shadow-inner">
                <span className="text-xs text-base-content/60 font-medium">
                  Kehadiran
                </span>

                <span className="text-3xl font-extrabold text-success">
                  {persentaseByStatus?.hadir ?? 0}%
                </span>

                <span className="text-xs text-base-content/60">Hadir</span>
              </div>
            </div>
          </div>
          <span className="text-sm font-medium mx-auto mt-4">
            Jumlah {totalSiswa.toLocaleString("id-ID")} siswa
          </span>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 gap-2">
        {data.map((item) => (
          <div
            key={item.key}
            className="card bg-base-100 border border-base-300 rounded-3xl "
          >
            <div className="card-body p-4 gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-base-content/70">
                  {item.label}
                </span>

                <span
                  className={`srink-0 text-white p-2 text-xl rounded-full ${item.bg} ${item.textColor} flex items-center justify-center font-bold`}
                >
                  {item.icon}
                </span>
              </div>

              <div>
                <h3 className="text-2xl font-extrabold tracking-tight">
                  {item.value}%
                </h3>

                <progress
                  className={`progress w-full bg-base-300 mt-3 ${item.textColor}`}
                  value={item.value}
                  max="100"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
