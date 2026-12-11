import Link from "next/link";

import { connection } from "next/server";

import { listKelas } from "@/repositories/kelas-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listUsers } from "@/repositories/user-repository";
import DataKelas from "@/components/ui/data-kelas";
import SectionWrapper from "@/components/layout/section-wrapper";
import TitleH1 from "@/components/ui/title-h1";
import StatistikDataPengajar from "@/components/ui/statistik-data-pengajar";
import LinkTambahData from "@/components/ui/link-tambah-data";

export const instant = false;

export const metadata = {
  title: "Data Kelas",
};

export default async function DaftarKelasPage() {
  await connection();
  const [kelas, jadwal] = await Promise.all([listKelas(), listJadwal()]);
  const users = await listUsers();
  const teachers = users.filter((item) => item.role === "Pengajar");
  const activeCountByTeacher = new Map();

  kelas
    .filter((item) => item.status_kelas === "aktif")
    .forEach((item) => {
      activeCountByTeacher.set(
        item.pengajar_id,
        (activeCountByTeacher.get(item.pengajar_id) || 0) + 1,
      );
    });

  const pengajarData = teachers.map((item) => {
    const jumlahKelas = activeCountByTeacher.get(item.user_id) || 0;
    const limitKelas = Number(item.limit_kelas) || 0;

    return {
      user_id: item.user_id,
      nama_pengajar: item.name,
      photo_url: item.photo_url,
      jenis_kelamin: item.jenis_kelamin,
      limit_kelas: limitKelas,
      jumlah_kelas: jumlahKelas,
      sisa_kuota_kelas: Math.max(0, limitKelas - jumlahKelas),
    };
  });

  return (
    <main>
      <TitleH1>Daftar Kelas</TitleH1>
      <SectionWrapper>
        <StatistikDataPengajar data={pengajarData} />
        <div className=" flex items-center justify-end">
          <LinkTambahData hrefLink="/admin/kelas/tambah" textLink="Kelas" />
        </div>
        <DataKelas data={kelas} jadwal={jadwal} />
      </SectionWrapper>
    </main>
  );
}
