import Link from "next/link";

import { connection } from "next/server";

import { listSiswa } from "@/repositories/siswa-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import StatistikData from "@/components/ui/statistik-data";
import DataSiswa from "@/components/ui/data-siswa";
import SectionWrapper from "@/components/layout/section-wrapper";
import StatistikDataSiswa from "@/components/ui/statistik-data-siswa";
import TitleH2 from "@/components/ui/title-h2";
import TitleH1 from "@/components/ui/title-h1";

export const instant = false;

export const metadata = {
  title: "Data Siswa",
};

export default async function DaftarSiswaPage() {
  await connection();
  const siswa = await listSiswa();
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const counts = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };

  detail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .forEach((item) => {
      if (counts[item.status_kehadiran] !== undefined) {
        counts[item.status_kehadiran] += 1;
      }
    });

  const jumlahLakiLaki = siswa.filter(
    (item) => item.jenis_kelamin === "L",
  ).length;
  const jumlahPerempuan = siswa.filter(
    (item) => item.jenis_kelamin === "P",
  ).length;

  return (
    <main>
      <TitleH1>Data Siswa</TitleH1>
      <SectionWrapper>
        <StatistikDataSiswa
          totalSiswa={siswa.length}
          jumlahLakiLaki={jumlahLakiLaki}
          jumlahPerempuan={jumlahPerempuan}
        />
        <DataSiswa data={siswa} />
      </SectionWrapper>
    </main>
  );
}
