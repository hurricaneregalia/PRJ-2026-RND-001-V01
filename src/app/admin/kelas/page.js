import Link from "next/link";

import { connection } from "next/server";

import { listKelas } from "@/repositories/kelas-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import DaftarKelas from "@/components/ui/daftar-kelas";

export const instant = false;

export const metadata = {
  title: "Data Kelas",
};

export default async function DaftarKelasPage() {
  await connection();
  const kelas = await listKelas();
  const memberships = await listKelasSiswa();
  const users = await listUsers();
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const activeCountByKelas = new Map();
  const activeCountByTeacher = new Map();

  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  kelas
    .filter((item) => item.status_kelas === "aktif")
    .forEach((item) => {
      activeCountByTeacher.set(
        item.pengajar_id,
        (activeCountByTeacher.get(item.pengajar_id) || 0) + 1,
      );
    });

  const kelasData = kelas.map((item) => {
    const pengajar = userById.get(item.pengajar_id);
    const terisi = activeCountByKelas.get(item.kelas_id) || 0;
    const kapasitas = Number(item.kapasitas) || 0;

    return {
      kelas_id: item.kelas_id,
      nama_kelas: item.nama_kelas,
      pengajar_id: item.pengajar_id,
      nama_pengajar: pengajar?.name || "-",
      kapasitas,
      terisi,
      sisa: kapasitas - terisi,
      status_kelas: item.status_kelas,
      teacherTerisi: activeCountByTeacher.get(item.pengajar_id) || 0,
      teacherLimit: Number(pengajar?.limit_kelas) || 0,
    };
  });

  return (
    <main>
      <header>
        <h1>Data Kelas</h1>
        <p>Kelola kelas bimbingan.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/kelas">Manajemen Kelas</Link>
        </p>
        <p>
          <Link href="/admin/kelas/tambah">+ Tambah Kelas</Link>
        </p>
      </header>

      <section>
        <h2>Daftar Kelas</h2>
        <DaftarKelas data={kelasData} />
      </section>
    </main>
  );
}
