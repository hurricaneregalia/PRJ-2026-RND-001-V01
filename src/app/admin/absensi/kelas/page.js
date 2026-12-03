import Link from "next/link";

import { connection } from "next/server";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";

export const instant = false;

export const metadata = {
  title: "Seluruh Data Absensi Kelas",
};

export default async function SeluruhAbsensiKelasPage() {
  await connection();
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const kelas = await listKelas();
  const users = await listUsers();
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const jadwal = await listJadwal();
  const jadwalByKelas = new Map(jadwal.map((item) => [item.kelas_id, item]));
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const kelasCountByPengajar = new Map();
  kelas.forEach((item) => {
    kelasCountByPengajar.set(
      item.pengajar_id,
      (kelasCountByPengajar.get(item.pengajar_id) || 0) + 1,
    );
  });
  const memberships = await listKelasSiswa();
  const activeCountByKelas = new Map();
  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  const detailCountByAbsensi = new Map();
  const countByAbsensi = new Map();
  detail.forEach((item) => {
    detailCountByAbsensi.set(
      item.absensi_id,
      (detailCountByAbsensi.get(item.absensi_id) || 0) + 1,
    );
    const current = countByAbsensi.get(item.absensi_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };
    current[item.status_kehadiran] = (current[item.status_kehadiran] || 0) + 1;
    countByAbsensi.set(item.absensi_id, current);
  });

  return (
    <main>
      <header>
        <h1>Seluruh Data Absensi Kelas</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link> / Data Absensi Kelas
        </p>
        <p>
          <Link href="/admin/absensi">Kembali ke Ringkasan Absensi</Link>
        </p>
      </header>

      <section>
        <AbsensiDataKelas
          data={absensi.map((item) => {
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
                Number(kelasById.get(item.kelas_id)?.kapasitas || 0) -
                  (activeCountByKelas.get(item.kelas_id) || 0),
              ),
              kuotaPengajar: Math.max(
                0,
                Number(
                  userById.get(kelasById.get(item.kelas_id)?.pengajar_id)
                    ?.limit_kelas || 0,
                ) -
                  (kelasCountByPengajar.get(
                    kelasById.get(item.kelas_id)?.pengajar_id,
                  ) || 0),
              ),
              catatan: item.topik || "-",
              siswa: detailCountByAbsensi.get(item.absensi_id) || 0,
              hadir: itemCounts.hadir,
              sakit: itemCounts.sakit,
              izin: itemCounts.izin,
              alfa: itemCounts.alfa,
            };
          })}
        />
      </section>
    </main>
  );
}
