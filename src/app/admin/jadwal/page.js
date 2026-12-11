import { connection } from "next/server";

import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listUsers } from "@/repositories/user-repository";
import JadwalKelas from "@/components/ui/jadwal-kelas";
import SectionWrapper from "@/components/layout/section-wrapper";
import TitleH1 from "@/components/ui/title-h1";
import DataJadwal from "@/components/ui/data-jadwal";
import TotalJadwal from "@/components/ui/total-jadwal";
import LinkTambahData from "@/components/ui/link-tambah-data";

export const instant = false;

export const metadata = {
  title: "Manajemen Jadwal",
};

export default async function DaftarJadwalPage() {
  await connection();
  const jadwal = await listJadwal();
  const kelas = await listKelas();
  const users = await listUsers();
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const jadwalData = jadwal.map((item) => {
    const kelasItem = kelasById.get(item.kelas_id);
    const pengajar = kelasItem ? userById.get(kelasItem.pengajar_id) : null;

    return {
      jadwal_id: item.jadwal_id,
      kelas_id: kelasItem?.kelas_id || null,
      nama_kelas: kelasItem?.nama_kelas || "-",
      hari: item.hari,
      jam_mulai: item.jam_mulai,
      jam_selesai: item.jam_selesai,
      ruangan: item.ruangan || "-",
      pengajar_id: pengajar?.user_id || null,
      nama_pengajar: pengajar?.name || "-",
      status_jadwal: item.status_jadwal,
    };
  });
  const aktif = jadwal.filter((item) => item.status_jadwal === "aktif");
  const nonaktif = jadwal.filter((item) => item.status_jadwal !== "aktif");
  const kelasIds = new Set(jadwal.map((item) => item.kelas_id));

  return (
    <main>
      <TitleH1>Daftar Jadwal</TitleH1>
      <SectionWrapper>
        <TotalJadwal totalJadwal={jadwalData.length} />
        <LinkTambahData hrefLink="/admin/jadwal/tambah" textLink="Jadwal" />
        <DataJadwal data={jadwalData} />
      </SectionWrapper>
    </main>
  );
}
