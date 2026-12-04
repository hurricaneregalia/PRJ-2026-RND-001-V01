import Link from "next/link";

import { connection } from "next/server";

import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listUsers } from "@/repositories/user-repository";
import JadwalKelas from "@/components/ui/jadwal-kelas";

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
      <header>
        <h1>Manajemen Jadwal</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/jadwal">Manajemen Jadwal</Link>
        </p>
        <p>Kelola jadwal kegiatan belajar seluruh kelas.</p>
        <p>
          <Link href="/admin/jadwal/tambah">+ Tambah Jadwal</Link>
        </p>
      </header>

      <section>
        <h2>Ringkasan</h2>
        <ul>
          <li>Total jadwal: {jadwal.length}</li>
          <li>Jadwal aktif: {aktif.length}</li>
          <li>Jadwal tidak aktif: {nonaktif.length}</li>
          <li>Jumlah kelas yang memiliki jadwal: {kelasIds.size}</li>
        </ul>
      </section>

      <section>
        <h2>Daftar Jadwal</h2>
        <JadwalKelas data={jadwalData} />
      </section>
    </main>
  );
}
