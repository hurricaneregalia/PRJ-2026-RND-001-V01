import Link from "next/link";

import { BiCalendarCheck, BiCalendarX, BiTrendingUp } from "react-icons/bi";

import { FaGraduationCap, FaSchool } from "react-icons/fa";

import { FaUsers } from "react-icons/fa6";

export default function StatistikAdminMobileIcon({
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
      <div className="grid grid-cols-3 lg:gap-10 gap-6 sm:grid-cols-6">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.title}
              href={`/admin/${item.link}`}
              className="group flex min-w-0 flex-col items-center gap-2 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <div
                className={`relative flex aspect-square w-full min-w-0 items-center justify-center rounded-3xl ${item.color} ${item.iconColor} transition-transform duration-200 group-hover:-translate-y-1 group-active:scale-[0.98]`}
              >
                <Icon className="transition-transform sm:text-6xl text-4xl duration-200 group-hover:scale-110" />

                <span className="badge badge-error badge-sm absolute -right-1 -top-1 z-10 rounded-full px-1.5 font-bold tabular-nums">
                  {item.value}
                </span>
              </div>

              <div className="w-full min-w-0 text-center">
                <h3 className="line-clamp-2 text-xs font-semibold text-base-content">
                  {item.title}
                </h3>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
