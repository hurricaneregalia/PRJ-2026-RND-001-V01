import Link from "next/link";

import { connection } from "next/server";

import { listSiswa } from "@/repositories/siswa-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listUsers } from "@/repositories/user-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import StatistikData from "@/components/ui/statistik-data";

export const instant = false;

export const metadata = {
  title: "Data Siswa",
};

export default async function DaftarSiswaPage() {
  await connection();
  const siswa = await listSiswa();
  const memberships = await listKelasSiswa();
  const kelas = await listKelas();
  const users = await listUsers();
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const activeMembershipBySiswa = new Map(
    memberships
      .filter((item) => item.status_keanggotaan === "aktif")
      .map((item) => [item.siswa_id, item]),
  );
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));
  const rekapBySiswa = new Map();
  const statusTerakhirBySiswa = new Map();
  const counts = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };

  detail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .forEach((item) => {
      const current = rekapBySiswa.get(item.siswa_id) || {
        hadir: 0,
        izin: 0,
        sakit: 0,
        alfa: 0,
      };
      if (current[item.status_kehadiran] !== undefined) {
        current[item.status_kehadiran] += 1;
        counts[item.status_kehadiran] += 1;
      }
      rekapBySiswa.set(item.siswa_id, current);

      const createdAt = absensiById.get(item.absensi_id)?.created_at || "";
      const latest = statusTerakhirBySiswa.get(item.siswa_id);
      if (!latest || createdAt > latest.createdAt) {
        statusTerakhirBySiswa.set(item.siswa_id, {
          createdAt,
          status: item.status_kehadiran,
        });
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
      <header>
        <h1>Data Siswa</h1>
        <p>Kelola data siswa.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/siswa">Manajemen Siswa</Link>
        </p>
        <p>
          <Link href="/admin/siswa/tambah">+ Tambah Siswa</Link>
        </p>
      </header>
      <section>
        <h2>Statistik</h2>
        <StatistikData
          data={{
            hadir: counts.hadir,
            sakit: counts.sakit,
            izin: counts.izin,
            alfa: counts.alfa,
            totalSiswa: siswa.length,
            lakiLaki: jumlahLakiLaki,
            perempuan: jumlahPerempuan,
          }}
        />
      </section>

      <section>
        <h2>Daftar Siswa</h2>
        <AbsensiDataSiswa
          editMode="siswa"
          showFields={{
            hadir: false,
            sakit: false,
            izin: false,
            alfa: false,
            statusTerakhir: false,
            edit: true,
          }}
          data={siswa.map((item) => {
            const membership = activeMembershipBySiswa.get(item.siswa_id);
            const kelasItem = membership
              ? kelasById.get(membership.kelas_id)
              : null;
            const rekap = rekapBySiswa.get(item.siswa_id);
            const pengajarItem = userById.get(kelasItem?.pengajar_id);

            return {
              siswa_id: item.siswa_id,
              nis: item.nis || "-",
              kelas: kelasItem?.nama_kelas || "-",
              kelas_id: kelasItem?.kelas_id || null,

              pengajar: pengajarItem?.name || "",
              pengajar_id: pengajarItem?.user_id || null,

              nama: item.nama,
              hadir: rekap?.hadir || 0,
              sakit: rekap?.sakit || 0,
              izin: rekap?.izin || 0,
              alfa: rekap?.alfa || 0,
              statusTerakhir:
                statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
            };
          })}
        />
      </section>
    </main>
  );
}
