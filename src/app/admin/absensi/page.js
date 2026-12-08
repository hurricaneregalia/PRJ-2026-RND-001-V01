import Link from "next/link";

import { connection } from "next/server";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";
import StatistikData from "@/components/ui/statistik-data";

export const instant = false;

export const metadata = {
  title: "Data Absensi",
};

export default async function DaftarAbsensiPage() {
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

  const absensiTerbaru = [...absensi]
    .sort((a, b) =>
      String(b.tanggal || "").localeCompare(String(a.tanggal || "")),
    )
    .slice(0, 10);
  const rekapDetailTerbaru = detail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .map((item) => ({
      detail: item,
      createdAt: absensiById.get(item.absensi_id)?.created_at || "",
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 10);

  return (
    <main>
      <header>
        <h1>Data Absensi</h1>
        <p>Kelola dan pantau catatan kehadiran siswa.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link>
        </p>
        <p>
          <Link href="/admin/absensi/tambah">+ Input Absensi</Link>
        </p>
      </header>

      <section>
        <h2>Statistik Utama</h2>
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
        <h2>Daftar Absensi</h2>
        <AbsensiDataKelas
          showFields={{ kuotaKelas: false, kuotaPengajar: false }}
          data={absensiTerbaru.map((item) => {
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
        <p>
          <Link href="/admin/absensi/kelas">Lihat lebih banyak</Link>
        </p>
      </section>

      <section>
        <h2>Rekap Kehadiran Siswa</h2>
        <AbsensiDataSiswa
          data={rekapDetailTerbaru.map(({ detail: item }) => {
            const siswaItem = siswaById.get(item.siswa_id);
            const rekap = rekapBySiswa.get(item.siswa_id);
            const kelasId =
              activeMembershipBySiswa.get(item.siswa_id)?.kelas_id || null;
            const pengajarItem = userById.get(
              kelasById.get(kelasId)?.pengajar_id,
            );

            return {
              siswa_id: item.siswa_id,
              nis: siswaItem?.nis || "-",
              kelas: kelasById.get(kelasId)?.nama_kelas || "-",
              kelas_id: kelasId,
              pengajar: pengajarItem?.name || "",
              pengajar_id: pengajarItem?.user_id ?? null,
              nama: siswaItem?.nama || item.siswa_id,
              tanggal: absensiById.get(item.absensi_id)?.created_at || "",
              hadir: rekap?.hadir || 0,
              sakit: rekap?.sakit || 0,
              izin: rekap?.izin || 0,
              alfa: rekap?.alfa || 0,
              statusTerakhir:
                statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
              statusKehadiran: item.status_kehadiran,
            };
          })}
          showFields={{
            tanggal: true,
          }}
          sortBy="tanggal"
        />
        <p>
          <Link href="/admin/absensi/siswa">Lihat lebih banyak</Link>
        </p>
      </section>
    </main>
  );
}
