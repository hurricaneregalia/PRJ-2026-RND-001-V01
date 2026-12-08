import React from "react";
import { FiLayers, FiUser, FiActivity, FiCheckCircle } from "react-icons/fi";

export default function StatistikDataPengajar({ data = [] }) {
  const pengajar = Array.isArray(data) ? data : [];

  // ==========================================
  // STATISTICS
  // ==========================================

  const totalPengajar = pengajar.length;

  const totalLimitKelas = pengajar.reduce(
    (total, item) => total + (Number(item?.limit_kelas) || 0),
    0,
  );

  const totalKelasAktif = pengajar.reduce(
    (total, item) => total + (Number(item?.jumlah_kelas) || 0),
    0,
  );

  const sisaKuotaKelas = totalLimitKelas - totalKelasAktif;

  const persentasePemakaian =
    totalLimitKelas > 0
      ? Math.min(100, Math.max(0, (totalKelasAktif / totalLimitKelas) * 100))
      : 0;

  const formatAngka = (angka) => angka.toLocaleString("id-ID");

  // ==========================================
  // STATUS KUOTA
  // ==========================================

  const status =
    persentasePemakaian >= 90
      ? { label: "Kritis", dot: "bg-error" }
      : persentasePemakaian >= 70
        ? { label: "Waspada", dot: "bg-warning" }
        : { label: "Aman", dot: "bg-success" };

  // ==========================================
  // SECONDARY STATISTICS
  // ==========================================

  const statistics = [
    { title: "Pengajar", value: totalPengajar, icon: FiUser, unit: "Guru" },
    {
      title: "Kapasitas",
      value: totalLimitKelas,
      icon: FiLayers,
      unit: "Kelas",
    },
    {
      title: "Tersedia",
      value: sisaKuotaKelas,
      icon: FiCheckCircle,
      unit: "Kelas",
    },
  ];

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="w-full">
      <div className="relative overflow-hidden rounded-3xl bg-info p-4 text-info-content shadow-sm sm:p-6">
        {/* Dekorasi latar */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white opacity-40 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-8 h-36 w-36 rounded-full bg-secondary opacity-40 blur-2xl" />

        <div className="relative flex flex-col gap-4">
          {/* PERSENTASE + KETERANGAN (1 baris) */}
          <div className="flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-0.5">
              <span className="text-4xl font-bold leading-none tracking-tight sm:text-5xl">
                {persentasePemakaian.toFixed(1)}
              </span>
              <span className="text-lg font-semibold opacity-60">%</span>
            </div>

            <p className="pb-0.5 text-right text-xs leading-tight opacity-80">
              <span className="text-sm font-bold">
                {formatAngka(totalKelasAktif)}
              </span>
              <span> / {formatAngka(totalLimitKelas)}</span>
              <br />
              Kelas aktif
            </p>
          </div>

          {/* PROGRESS BAR */}
          <div
            role="progressbar"
            aria-valuenow={Number(persentasePemakaian.toFixed(1))}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Pemakaian kuota kelas"
            className="h-2.5 w-full overflow-hidden rounded-full bg-white/60"
          >
            <div
              className="h-full rounded-full bg-info-content transition-all duration-700 ease-out"
              style={{ width: `${persentasePemakaian}%` }}
            />
          </div>

          {/* STATISTIK (3 kolom, tetap rapat di mobile) */}
          <div className="grid grid-cols-3 gap-2">
            {statistics.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/60 px-3 py-2.5 backdrop-blur-sm"
                >
                  <div className="flex items-center gap-1 opacity-70 text-xs">
                    <Icon className="shrink-0" />
                    <p>{item.title}</p>
                  </div>

                  <p className="mt-1 text-xl font-bold leading-none text-base-content">
                    {formatAngka(item.value)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
