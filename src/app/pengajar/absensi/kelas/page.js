import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Seluruh Data Absensi Kelas",
};

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (!user || !user.id || user.bootstrapPending || user.accountStatus !== "active") {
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

export default async function SeluruhAbsensiKelasPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;

  const [kelasResult, membershipsAll, absensiAll, detailAll, jadwalAll] =
    await Promise.all([
      listKelasForPengajar(pengajarId, { includeNonaktif: true }),
      listKelasSiswa(),
      listAbsensi(),
      listAbsensiDetail(),
      listJadwal(),
    ]);

  const kelasPengajar =
    kelasResult.status === "ok" ? kelasResult.data : [];

  // Kelas + membership + absensi hanya dari kelas milik Pengajar login.
  const kelas = kelasPengajar.filter(
    (item) => item.pengajar_id === pengajarId,
  );
  const ownedKelasIdSet = new Set(kelas.map((item) => item.kelas_id));
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));

  const activeMemberships = membershipsAll.filter(
    (item) =>
      ownedKelasIdSet.has(item.kelas_id) && item.status_keanggotaan === "aktif",
  );
  const siswaScopedIds = new Set(activeMemberships.map((item) => item.siswa_id));
  const activeCountByKelas = new Map();

  activeMemberships.forEach((item) => {
    activeCountByKelas.set(
      item.kelas_id,
      (activeCountByKelas.get(item.kelas_id) || 0) + 1,
    );
  });

  const jadwal = jadwalAll.filter((item) => ownedKelasIdSet.has(item.kelas_id));
  const jadwalByKelas = new Map(jadwal.map((item) => [item.kelas_id, item]));

  const absensi = absensiAll.filter((item) =>
    ownedKelasIdSet.has(item.kelas_id),
  );
  const scopedAbsensiIdSet = new Set(absensi.map((item) => item.absensi_id));
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));
  const countByAbsensi = new Map();

  detailAll
    .filter(
      (item) =>
        scopedAbsensiIdSet.has(item.absensi_id) && siswaScopedIds.has(item.siswa_id),
    )
    .forEach((item) => {
      if (!absensiById.has(item.absensi_id)) {
        return;
      }

      const current = countByAbsensi.get(item.absensi_id) || {
        siswa: 0,
        hadir: 0,
        sakit: 0,
        izin: 0,
        alfa: 0,
      };

      current.siswa += 1;
      if (current[item.status_kehadiran] !== undefined) {
        current[item.status_kehadiran] += 1;
      }

      countByAbsensi.set(item.absensi_id, current);
    });

  return (
    <main>
      <header>
        <h1>Seluruh Data Absensi Kelas</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/absensi">Manajemen Absensi</Link> / Data Absensi Kelas
        </p>
        <p>
          <Link href="/pengajar/absensi">Kembali ke Ringkasan Absensi</Link>
        </p>
      </header>

      <section>
        <AbsensiDataKelas
          role="pengajar"
          showFields={{ kuotaKelas: false, kuotaPengajar: false, guru: false }}
          data={absensi.map((item) => {
            const kelasItem = kelasById.get(item.kelas_id);
            const itemCounts = countByAbsensi.get(item.absensi_id) || {
              siswa: 0,
              hadir: 0,
              sakit: 0,
              izin: 0,
              alfa: 0,
            };

            return {
              absensi_id: item.absensi_id,
              tanggal: item.tanggal,
              kelas_id: item.kelas_id,
              kelas: kelasItem?.nama_kelas || item.kelas_id,
              guru: sessionUser.name || "",
              guru_id: null,
              ruangan: jadwalByKelas.get(item.kelas_id)?.ruangan || "-",
              kuotaKelas: Math.max(
                0,
                Number(kelasItem?.kapasitas || 0) -
                  (activeCountByKelas.get(item.kelas_id) || 0),
              ),
              kuotaPengajar: 0,
              catatan: item.topik || "-",
              siswa: itemCounts.siswa,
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
