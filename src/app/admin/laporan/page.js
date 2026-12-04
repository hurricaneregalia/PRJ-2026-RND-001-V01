import Link from "next/link";

import { connection } from "next/server";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";

export const instant = false;

export const metadata = {
  title: "Laporan",
};

export default async function LaporanPage() {
  await connection();
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const kelas = await listKelas();
  const jadwal = await listJadwal();
  const memberships = await listKelasSiswa();
  const siswa = await listSiswa();
  const users = await listUsers();
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));
  const jadwalByKelas = new Map(jadwal.map((item) => [item.kelas_id, item]));
  const kelasCountByPengajar = new Map();
  kelas.forEach((item) => {
    kelasCountByPengajar.set(
      item.pengajar_id,
      (kelasCountByPengajar.get(item.pengajar_id) || 0) + 1,
    );
  });
  const activeCountByKelas = new Map();
  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  const counts = detail.reduce(
    (result, item) => {
      result[item.status_kehadiran] = (result[item.status_kehadiran] || 0) + 1;
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );
  const totalKehadiran = detail.length;
  const persentaseHadir =
    totalKehadiran === 0
      ? 0
      : Math.round((counts.hadir / totalKehadiran) * 1000) / 10;

  const perKelas = new Map();
  const detailCountByAbsensi = new Map();
  const countByAbsensi = new Map();

  detail.forEach((item) => {
    const absensiItem = absensiById.get(item.absensi_id);
    if (!absensiItem) {
      return;
    }

    detailCountByAbsensi.set(
      item.absensi_id,
      (detailCountByAbsensi.get(item.absensi_id) || 0) + 1,
    );
    const itemCounts = countByAbsensi.get(item.absensi_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };
    itemCounts[item.status_kehadiran] =
      (itemCounts[item.status_kehadiran] || 0) + 1;
    countByAbsensi.set(item.absensi_id, itemCounts);

    const current = perKelas.get(absensiItem.kelas_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
      total: 0,
    };
    current[item.status_kehadiran] = (current[item.status_kehadiran] || 0) + 1;
    current.total += 1;
    perKelas.set(absensiItem.kelas_id, current);
  });

  const absensiData = absensi.map((item) => {
    const kelasItem = kelasById.get(item.kelas_id);
    const itemCounts = countByAbsensi.get(item.absensi_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };

    return {
      absensi_id: item.absensi_id,
      tanggal: item.tanggal,
      kelas_id: item.kelas_id,
      kelas: kelasItem?.nama_kelas || item.kelas_id,
      guru:
        userById.get(kelasItem?.pengajar_id)?.name ||
        kelasItem?.pengajar_id ||
        "-",
      guru_id: kelasItem?.pengajar_id || null,
      ruangan: jadwalByKelas.get(item.kelas_id)?.ruangan || "-",
      kuotaKelas: Math.max(
        0,
        Number(kelasItem?.kapasitas || 0) -
          (activeCountByKelas.get(item.kelas_id) || 0),
      ),
      kuotaPengajar: Math.max(
        0,
        Number(userById.get(kelasItem?.pengajar_id)?.limit_kelas || 0) -
          (kelasCountByPengajar.get(kelasItem?.pengajar_id) || 0),
      ),
      catatan: item.topik || "-",
      siswa: detailCountByAbsensi.get(item.absensi_id) || 0,
      hadir: itemCounts.hadir,
      sakit: itemCounts.sakit,
      izin: itemCounts.izin,
      alfa: itemCounts.alfa,
    };
  });

  return (
    <main>
      <header>
        <h1>Laporan</h1>
        <p>Rekapitulasi kehadiran berdasarkan data absensi.</p>
        <p>
          <Link href="/admin">Dashboard</Link> / Laporan
        </p>
      </header>

      <section>
        <h2>Ringkasan Statistik</h2>
        <ul>
          <li>Total siswa: {siswa.length}</li>
          <li>
            Total pengajar:{" "}
            {users.filter((user) => user.role === "Pengajar").length}
          </li>
          <li>Total kelas: {kelas.length}</li>
          <li>Total sesi absensi: {absensi.length}</li>
          <li>Total entri kehadiran: {detail.length}</li>
        </ul>
      </section>

      <section>
        <h2>Ringkasan Kehadiran</h2>
        <ul>
          <li>Total hadir: {counts.hadir}</li>
          <li>Total izin: {counts.izin}</li>
          <li>Total sakit: {counts.sakit}</li>
          <li>Total alpa: {counts.alfa}</li>
          <li>Persentase kehadiran: {persentaseHadir}%</li>
        </ul>
      </section>

      <section>
        <h2>Rekap per Kelas</h2>
        {perKelas.size === 0 ? (
          <p>Belum ada data absensi.</p>
        ) : (
          <ol>
            {[...perKelas.entries()].map(([kelasId, item]) => (
              <li key={kelasId}>
                {kelasById.get(kelasId)?.nama_kelas || kelasId} | Sesi:{" "}
                {item.total} | Hadir: {item.hadir} | Izin: {item.izin} | Sakit:{" "}
                {item.sakit} | Alpa: {item.alfa}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2>Navigasi Laporan</h2>
        <ul>
          <li>
            <Link href="/admin/laporan/kehadiran-siswa">
              Laporan Kehadiran Siswa
            </Link>
          </li>
          <li>
            <Link href="/admin/laporan/kehadiran-pengajar">
              Laporan Kehadiran Pengajar
            </Link>
          </li>
          <li>
            <Link href="/admin/laporan/aktivitas-kelas">
              Laporan Aktivitas Kelas
            </Link>
          </li>
          <li>
            <Link href="/admin/laporan/rekap-pembelajaran">
              Laporan Rekap Pembelajaran
            </Link>
          </li>
        </ul>
      </section>
      <AbsensiDataKelas data={absensiData} />
    </main>
  );
}
