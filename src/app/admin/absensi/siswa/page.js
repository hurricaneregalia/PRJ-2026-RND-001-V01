import Link from "next/link";

import { connection } from "next/server";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";

export const instant = false;

export const metadata = {
  title: "Seluruh Rekap Kehadiran Siswa",
};

export default async function SeluruhAbsensiSiswaPage() {
  await connection();

  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const kelas = await listKelas();

  // Pemetaan kelas berdasarkan kelas_id.
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const users = await listUsers();
  const userById = new Map(users.map((item) => [item.user_id, item]));

  // Pemetaan absensi berdasarkan absensi_id.
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));

  const memberships = await listKelasSiswa();

  const activeMembershipBySiswa = new Map(
    memberships
      .filter((item) => item.status_keanggotaan === "aktif")
      .map((item) => [item.siswa_id, item]),
  );

  const siswa = await listSiswa();

  // Hanya absensi berstatus final yang dihitung.
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );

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

      // Menghitung jumlah kehadiran berdasarkan status.
      if (current[item.status_kehadiran] !== undefined) {
        current[item.status_kehadiran] += 1;
      }

      // Mengambil tanggal absensi terbaru setiap siswa.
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

  return (
    <main>
      <header>
        <h1>Seluruh Rekap Kehadiran Siswa</h1>

        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link> / Rekap Kehadiran
          Siswa
        </p>

        <p>
          <Link href="/admin/absensi">Kembali ke Ringkasan Absensi</Link>
        </p>
      </header>

      <section>
        <AbsensiDataSiswa
          data={siswa.map((item) => {
            const rekap = rekapBySiswa.get(item.siswa_id);

            const kelasId =
              activeMembershipBySiswa.get(item.siswa_id)?.kelas_id || null;

            return {
              siswa_id: item.siswa_id,
              nis: item.nis,
              kelas: kelasById.get(kelasId)?.nama_kelas || "-",
              kelas_id: kelasId,
              pengajar:
                userById.get(kelasById.get(kelasId)?.pengajar_id)?.name || "",
              nama: item.nama,
              tanggal: rekap?.tanggal || "",
              hadir: rekap?.hadir || 0,
              sakit: rekap?.sakit || 0,
              izin: rekap?.izin || 0,
              alfa: rekap?.alfa || 0,
              statusTerakhir:
                statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
            };
          })}
          showFields={{ tanggal: true }}
          sortBy="tanggal"
        />
      </section>
    </main>
  );
}
