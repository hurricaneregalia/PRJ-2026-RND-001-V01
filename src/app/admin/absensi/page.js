import Link from "next/link";

import { connection } from "next/server";

import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import {
  ABSENSI_BATCH_SIZE,
  encodeAbsensiCursor,
  getAbsensiSnapshot,
} from "@/lib/absensi-snapshot-cache";
import DataAbsensi from "@/components/ui/data-absensi";
import StatistikDataSiswa from "@/components/ui/statistik-data-siswa";
import SectionWrapper from "@/components/layout/section-wrapper";
import TitleH2 from "@/components/ui/title-h2";
import TitleH1 from "@/components/ui/title-h1";

export const instant = false;

export const metadata = {
  title: "Data Absensi",
};

export default async function DaftarAbsensiPage() {
  await connection();
  const detail = await listAbsensiDetail();
  const kelas = await listKelas();
  const snapshot = await getAbsensiSnapshot({ kelas });
  const absensi = snapshot.records;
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
  const activeMembershipBySiswa = new Map(
    memberships
      .filter((item) => item.status_keanggotaan === "aktif")
      .map((item) => [item.siswa_id, item]),
  );
  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  const siswa = await listSiswa();
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
  const jumlahLakiLaki = siswa.filter(
    (item) => item.jenis_kelamin === "L",
  ).length;
  const jumlahPerempuan = siswa.filter(
    (item) => item.jenis_kelamin === "P",
  ).length;
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));
  const rekapBySiswa = new Map();
  detail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .forEach((item) => {
      const current = rekapBySiswa.get(item.siswa_id) || {
        hadir: 0,
        izin: 0,
        sakit: 0,
        alfa: 0,
        tanggal: "",
      };
      if (current[item.status_kehadiran] !== undefined) {
        current[item.status_kehadiran] += 1;
      }
      const tanggalAbsensi = absensiById.get(item.absensi_id)?.tanggal || "";
      if (tanggalAbsensi > current.tanggal) {
        current.tanggal = tanggalAbsensi;
      }
      rekapBySiswa.set(item.siswa_id, current);
    });
  const statusTerakhirBySiswa = new Map();
  detail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .forEach((item) => {
      const createdAt = absensiById.get(item.absensi_id)?.created_at || "";
      const current = statusTerakhirBySiswa.get(item.siswa_id);
      if (!current || createdAt > current.createdAt) {
        statusTerakhirBySiswa.set(item.siswa_id, {
          createdAt,
          status: item.status_kehadiran,
        });
      }
    });
  const siswaDiurutkan = [...siswa].sort(
    (a, b) =>
      (rekapBySiswa.get(b.siswa_id)?.hadir || 0) -
        (rekapBySiswa.get(a.siswa_id)?.hadir || 0) ||
      String(a.nama || "").localeCompare(String(b.nama || ""), "id", {
        sensitivity: "base",
      }),
  );

  const counts = detail.reduce(
    (result, item) => {
      if (result[item.status_kehadiran] !== undefined) {
        result[item.status_kehadiran] += 1;
      }
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );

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

  const absensiTerbaru = absensi.slice(0, ABSENSI_BATCH_SIZE).map((item) => ({
    ...item,
    nama_kelas: kelasById.get(item.kelas_id)?.nama_kelas || "",
  }));
  const initialCursor =
    absensiTerbaru.length > 0
      ? encodeAbsensiCursor(snapshot, absensiTerbaru[absensiTerbaru.length - 1])
      : null;
  const hasMoreAbsensi = absensi.length > absensiTerbaru.length;

  return (
    <main>
      <TitleH1>Data Absensi</TitleH1>
      <SectionWrapper>
        <StatistikDataSiswa
          totalSiswa={siswa.length}
          jumlahLakiLaki={jumlahLakiLaki}
          jumlahPerempuan={jumlahPerempuan}
        />
        <DataAbsensi
          data={absensiTerbaru}
          initialCursor={initialCursor}
          initialHasMore={hasMoreAbsensi}
        />
      </SectionWrapper>
    </main>
  );
}
