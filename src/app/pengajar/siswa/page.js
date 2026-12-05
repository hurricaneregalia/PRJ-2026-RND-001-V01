import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import StatistikData from "@/components/ui/statistik-data";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import {
  getKelasIdsForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Data Siswa",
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

export default async function DaftarSiswaPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // Identitas pengajar selalu dari session; session.user.id == users.user_id.
  const pengajarId = sessionUser.id;

  const [
    kelasPengajarResult,
    ownedKelasIdsResult,
    siswaAll,
    membershipsAll,
    absensiAll,
    detailAll,
    pengajar,
  ] = await Promise.all([
    listKelasForPengajar(pengajarId, { includeNonaktif: true }),
    getKelasIdsForPengajar(pengajarId),
    listSiswa(),
    listKelasSiswa(),
    listAbsensi(),
    listAbsensiDetail(),
    getUserById(pengajarId),
  ]);

  const kelasPengajar =
    kelasPengajarResult.status === "ok" ? kelasPengajarResult.data : [];
  // Semua kelas milik pengajar ini (aktif + nonaktif) untuk membatasi data.
  const ownedKelasIdSet = new Set(
    ownedKelasIdsResult.status === "ok" ? ownedKelasIdsResult.data : [],
  );

  // Kelas hanya milik pengajar ini.
  const kelasById = new Map(kelasPengajar.map((item) => [item.kelas_id, item]));

  // Membership hanya kelas miliknya + status aktif.
  const activeMemberships = membershipsAll.filter(
    (item) =>
      ownedKelasIdSet.has(item.kelas_id) && item.status_keanggotaan === "aktif",
  );

  // Satu membership per siswa (tidak ada siswa ganda walau di banyak kelas).
  const activeMembershipBySiswa = new Map();
  activeMemberships.forEach((item) => {
    if (!activeMembershipBySiswa.has(item.siswa_id)) {
      activeMembershipBySiswa.set(item.siswa_id, item);
    }
  });

  // Siswa hanya yang terdaftar aktif di kelas milik pengajar ini; unik.
  const siswaScopedIds = new Set(
    activeMemberships.map((item) => item.siswa_id),
  );
  const siswa = siswaAll.filter((item) => siswaScopedIds.has(item.siswa_id));

  // Riwayat absensi hanya dari kelas miliknya + sesi final + siswa dalam cakupan.
  const absensi = absensiAll.filter((item) =>
    ownedKelasIdSet.has(item.kelas_id),
  );
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));

  const rekapBySiswa = new Map();
  const statusTerakhirBySiswa = new Map();
  const counts = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };

  detailAll
    .filter(
      (item) =>
        finalAbsensiIds.has(item.absensi_id) &&
        siswaScopedIds.has(item.siswa_id),
    )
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

  // Statistik hanya dari siswa dalam cakupan pengajar ini, bukan global Admin.
  const jumlahLakiLaki = siswa.filter(
    (item) => item.jenis_kelamin === "L",
  ).length;
  const jumlahPerempuan = siswa.filter(
    (item) => item.jenis_kelamin === "P",
  ).length;

  const pengajarName = pengajar?.name || sessionUser.name || "";

  return (
    <main>
      <header>
        <h1>Data Siswa</h1>
        <p>Kelola data siswa.</p>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/siswa">Manajemen Siswa</Link>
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
          role="pengajar"
          editMode="siswa"
          showFields={{
            hadir: false,
            sakit: false,
            izin: false,
            alfa: false,
            pengajar: false,
            statusTerakhir: false,
            edit: true,
          }}
          data={siswa.map((item) => {
            const membership = activeMembershipBySiswa.get(item.siswa_id);
            const kelasItem = membership
              ? kelasById.get(membership.kelas_id)
              : null;

            return {
              siswa_id: item.siswa_id,
              nis: item.nis || "-",
              kelas: kelasItem?.nama_kelas || "-",
              kelas_id: kelasItem?.kelas_id || null,

              pengajar: pengajarName,
              pengajar_id: pengajarId || null,

              nama: item.nama,
              hadir: rekapBySiswa.get(item.siswa_id)?.hadir || 0,
              sakit: rekapBySiswa.get(item.siswa_id)?.sakit || 0,
              izin: rekapBySiswa.get(item.siswa_id)?.izin || 0,
              alfa: rekapBySiswa.get(item.siswa_id)?.alfa || 0,
              statusTerakhir:
                statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
            };
          })}
        />
      </section>
    </main>
  );
}
