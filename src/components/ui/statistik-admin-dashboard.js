"use client";

import Link from "next/link";

import { BiCalendarCheck, BiCalendarX, BiTrendingUp } from "react-icons/bi";

import { FaGraduationCap, FaSchool } from "react-icons/fa";

import { FaUsers } from "react-icons/fa6";

export default function StatistikAdminDashboard({
  siswa = [],
  teachers = [],
  kelas = [],
  kelasTanpaJadwalData = [],
  persentaseHariIni = 0,
}) {
  // ==========================================
  // CALCULATE STATISTICS
  // ==========================================

  const totalSiswa = siswa.length;
  const totalPengajar = teachers.length;
  const totalKelas = kelas.length;

  const kelasTerjadwal = totalKelas - kelasTanpaJadwalData.length;

  const kelasBelumTerjadwal = kelasTanpaJadwalData.length;

  const kehadiran = Math.min(100, Math.max(0, Number(persentaseHariIni) || 0));

  // ==========================================
  // STATISTICS DATA
  // ==========================================

  const statistics = [
    {
      title: "Total Siswa",
      value: totalSiswa,
      description: "Siswa terdaftar",
      icon: FaUsers,
      color: "bg-primary",
      iconColor: "text-primary-content",
      accent: "text-primary-content",
      link: "siswa",
    },
    {
      title: "Total Pengajar",
      value: totalPengajar,
      description: "Pengajar aktif",
      icon: FaGraduationCap,
      color: "bg-secondary",
      iconColor: "text-secondary-content",
      accent: "text-secondary-content",
      link: "pengajar",
    },
    {
      title: "Total Kelas",
      value: totalKelas,
      description: "Kelas tersedia",
      icon: FaSchool,
      color: "bg-accent",
      iconColor: "text-accent-content",
      accent: "text-accent-content",
      link: "kelas",
    },
    {
      title: "Kelas Terjadwal",
      value: kelasTerjadwal,
      description: "Kelas memiliki jadwal",
      icon: BiCalendarCheck,
      color: "bg-success",
      iconColor: "text-success-content",
      accent: "text-success-content",
      link: "kelas",
    },
    {
      title: "Belum Terjadwal",
      value: kelasBelumTerjadwal,
      description: "Menunggu penjadwalan",
      icon: BiCalendarX,
      color: "bg-warning",
      iconColor: "text-warning-content",
      accent: "text-warning-content",
      link: "kelas",
    },
    {
      title: "Kehadiran Hari Ini",
      value: `${kehadiran}%`,
      description: "Tingkat kehadiran siswa",
      icon: BiTrendingUp,
      color: "bg-info",
      iconColor: "text-info-content",
      accent: "text-info-content",
      link: "absensi",
    },
  ];

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.title}
              href={`/admin/${item.link}`}
              className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <div className="flex h-full items-center justify-between gap-2 rounded-2xl bg-base-200 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-primary/30  active:scale-[0.98]">
                {/* LEFT CONTENT */}
                <div className="flex min-w-0 items-center gap-3">
                  {/* ICON */}
                  <div
                    className={`flex size-12 shrink-0 items-center justify-center rounded-full ${item.color} ${item.iconColor} transition-transform duration-200 group-hover:scale-105`}
                  >
                    <Icon size={22} />
                  </div>

                  {/* TITLE */}
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-base-content">
                      {item.title}
                    </h3>

                    <p className="mt-1 truncate text-xs text-base-content/50">
                      {item.description}
                    </p>
                  </div>
                </div>

                {/* VALUE */}
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xl font-bold tabular-nums text-base-content">
                    {item.value}
                  </span>

                  <span className="text-base-content/30 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary">
                    →
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
