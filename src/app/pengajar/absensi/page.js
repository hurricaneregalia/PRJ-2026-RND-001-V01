import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";
import StatistikData from "@/components/ui/statistik-data";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import {
  getKelasIdsForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Data Absensi",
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

export default async function AbsensiPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // Identitas pengajar selalu dari session; session.user.id == users.user_id.
  const pengajarId = sessionUser.id;

  const [
    kelasPengajarResult,
    ownedKelasIdsResult,
    absensiAll,
    detailAll,
    kelasSiswaAll,
    siswaAll,
    jadwalAll,
    userRecord,
  ] = await Promise.all([
    listKelasForPengajar(pengajarId),
    getKelasIdsForPengajar(pengajarId),
    listAbsensi(),
    listAbsensiDetail(),
    listKelasSiswa(),
    listSiswa(),
    listJadwal(),
    getUserById(pengajarId),
  ]);

  const kelasPengajar =
    kelasPengajarResult.status === "ok" ? kelasPengajarResult.data : [];
  // Semua kelas milik pengajar ini (aktif + nonaktif) untuk membatasi data.
  const ownedKelasIdSet = new Set(
    ownedKelasIdsResult.status === "ok" ? ownedKelasIdsResult.data : [],
  );

  // Kelas hanya milik pengajar ini (untuk daftar tampilan: kelas aktif).
  const kelas = kelasPengajar;
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));

  // Jadwal hanya dari kelas miliknya.
  const jadwal = jadwalAll.filter((item) => ownedKelasIdSet.has(item.kelas_id));
  const jadwalByKelas = new Map(jadwal.map((item) => [item.kelas_id, item]));

  // Membership hanya kelas miliknya.
  const memberships = kelasSiswaAll.filter((item) =>
    ownedKelasIdSet.has(item.kelas_id),
  );
  const activeMemberships = memberships.filter(
    (item) => item.status_keanggotaan === "aktif",
  );
  const activeMembershipBySiswa = new Map(
    activeMemberships.map((item) => [item.siswa_id, item]),
  );
  const activeCountByKelas = new Map();
  activeMemberships.forEach((item) => {
    activeCountByKelas.set(
      item.kelas_id,
      (activeCountByKelas.get(item.kelas_id) || 0) + 1,
    );
  });

  // Siswa hanya yang terdaftar aktif di kelas milik pengajar ini.
  const siswaScopedIds = new Set(
    activeMemberships.map((item) => item.siswa_id),
  );
  const siswa = siswaAll.filter((item) => siswaScopedIds.has(item.siswa_id));
  const siswaById = new Map(siswaAll.map((item) => [item.siswa_id, item]));

  // Riwayat absensi hanya dari kelas miliknya.
  const absensi = absensiAll.filter((item) =>
    ownedKelasIdSet.has(item.kelas_id),
  );
  const scopedAbsensiIdSet = new Set(absensi.map((item) => item.absensi_id));
  const detail = detailAll.filter((item) =>
    scopedAbsensiIdSet.has(item.absensi_id),
  );

  const pengajarName = userRecord?.name || sessionUser.name || "";

  // Statistik utama hanya dari data pengajar ini, bukan global Admin.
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

  // Absensi terbaru hanya dari kelas milik pengajar ini (maks 10, seperti acuan).
  const absensiTerbaru = [...absensi]
    .sort((a, b) =>
      String(b.tanggal || "").localeCompare(String(a.tanggal || "")),
    )
    .slice(0, 10);

  // Rekap kehadiran siswa hanya dari sesi final kelas miliknya (maks 10).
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
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/absensi">Manajemen Absensi</Link>
        </p>
        <p>
          <Link href="/pengajar/absensi/tambah">+ Input Absensi</Link>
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
          role="pengajar"
          showFields={{ kuotaKelas: false, kuotaPengajar: false, guru: false }}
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
              guru: pengajarName || kelasItem?.pengajar_id || "-",
              guru_id: kelasItem?.pengajar_id || null,
              ruangan: jadwalByKelas.get(item.kelas_id)?.ruangan || "-",
              kuotaKelas: Math.max(
                0,
                Number(kelasItem?.kapasitas || 0) -
                  (activeCountByKelas.get(item.kelas_id) || 0),
              ),
              kuotaPengajar: Math.max(
                0,
                Number(userRecord?.limit_kelas || 0) - kelas.length,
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
          <Link href="/pengajar/absensi/kelas">Lihat lebih banyak</Link>
        </p>
      </section>

      <section>
        <h2>Rekap Kehadiran Siswa</h2>
        <AbsensiDataSiswa
          role="pengajar"
          data={rekapDetailTerbaru.map(({ detail: item }) => {
            const siswaItem = siswaById.get(item.siswa_id);
            const rekap = rekapBySiswa.get(item.siswa_id);
            const kelasId =
              activeMembershipBySiswa.get(item.siswa_id)?.kelas_id || null;
            const kelasItem = kelasById.get(kelasId);

            return {
              siswa_id: item.siswa_id,
              nis: siswaItem?.nis || "-",
              kelas: kelasItem?.nama_kelas || "-",
              kelas_id: kelasId,
              pengajar: pengajarName,
              nama: siswaItem?.nama || item.siswa_id,
              tanggal: absensiById.get(item.absensi_id)?.created_at || "",
              hadir: rekap?.hadir || 0,
              sakit: rekap?.sakit || 0,
              izin: rekap?.izin || 0,
              alfa: rekap?.alfa || 0,
              statusTerakhir:
                statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
            };
          })}
          showFields={{
            tanggal: true,
            pengajar: false,
          }}
          sortBy="tanggal"
        />
        <p>
          <Link href="/pengajar/absensi/siswa">Lihat lebih banyak</Link>
        </p>
      </section>
    </main>
  );
}
