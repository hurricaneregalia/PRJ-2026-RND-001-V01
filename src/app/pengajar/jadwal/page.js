import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import JadwalKelas from "@/components/ui/jadwal-kelas";
import { listJadwal } from "@/repositories/jadwal-repository";
import { getUserById } from "@/repositories/user-repository";
import { listKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Manajemen Jadwal",
};

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (!user || user.bootstrapPending || user.accountStatus !== "active") {
    redirect("/login");
  }

  if (user.role === "Admin") {
    redirect("/admin");
  }

  if (user.role !== "Pengajar") {
    redirect("/login");
  }

  return user;
}

export default async function DaftarJadwalPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // Identitas pengajar selalu session.user.id == users.user_id, bukan auth_user_id.
  const pengajarId = sessionUser.id;

  const [kelasResult, jadwalAll, pengajar] = await Promise.all([
    listKelasForPengajar(pengajarId, { includeNonaktif: true }),
    listJadwal(),
    getUserById(pengajarId),
  ]);

  const kelasPengajar = kelasResult.status === "ok" ? kelasResult.data : [];

  // Otorisasi server: hanya kelas yang pengajar_id-nya sama dengan pengajar login.
  const kelas = kelasPengajar.filter(
    (item) => String(item.pengajar_id) === String(pengajarId),
  );
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const ownedKelasIdSet = new Set(kelasById.keys());

  // Jadwal global repository difilter ke kelas milik pengajar; tidak ada kelas_id null.
  const jadwalData = jadwalAll
    .filter(
      (item) =>
        ownedKelasIdSet.has(item.kelas_id) && kelasById.has(item.kelas_id),
    )
    .map((item) => {
      const kelasItem = kelasById.get(item.kelas_id);

      return {
        jadwal_id: item.jadwal_id,
        kelas_id: kelasItem.kelas_id,
        nama_kelas: kelasItem.nama_kelas || "-",
        hari: item.hari,
        jam_mulai: item.jam_mulai,
        jam_selesai: item.jam_selesai,
        ruangan: item.ruangan || "-",
        pengajar_id: kelasItem.pengajar_id === pengajarId ? pengajarId : null,
        nama_pengajar: pengajar?.name || "-",
        status_jadwal: item.status_jadwal,
      };
    });

  // Statistik hanya dari jadwal kelas milik pengajar ini.
  const aktif = jadwalData.filter((item) => item.status_jadwal === "aktif");
  const nonaktif = jadwalData.filter((item) => item.status_jadwal !== "aktif");
  const kelasIds = new Set(jadwalData.map((item) => item.kelas_id));

  return (
    <main>
      <header>
        <h1>Manajemen Jadwal</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/jadwal">Manajemen Jadwal</Link>
        </p>
        <p>Kelola jadwal kegiatan belajar kelas Anda.</p>
        <p>
          <Link href="/pengajar/jadwal/tambah">+ Tambah Jadwal</Link>
        </p>
      </header>

      <section>
        <h2>Ringkasan</h2>
        <ul>
          <li>Total jadwal: {jadwalData.length}</li>
          <li>Jadwal aktif: {aktif.length}</li>
          <li>Jadwal tidak aktif: {nonaktif.length}</li>
          <li>Jumlah kelas yang memiliki jadwal: {kelasIds.size}</li>
        </ul>
      </section>

      <section>
        <h2>Daftar Jadwal</h2>
        <JadwalKelas
          data={jadwalData}
          role="pengajar"
          showFields={{ pengajar: false }}
        />
      </section>
    </main>
  );
}
