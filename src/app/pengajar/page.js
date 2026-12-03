import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AvatarImage from "@/components/ui/avatar-image";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import StatusBadge from "@/components/ui/status-badge";
import TeacherCapacityLabel from "@/components/ui/teacher-capacity-label";
import { formatJenisKelamin } from "@/lib/domain-labels";
import { todayDate } from "@/lib/date-time";
import { buildTeacherDashboardData } from "@/lib/teacher-dashboard-recap";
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
  title: "Dashboard Pengajar",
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

function formatJadwal(items) {
  if (!items || items.length === 0) {
    return "-";
  }

  return items
    .map(
      (item) =>
        `${item.hari || "-"} ${item.jam_mulai || "-"}–${item.jam_selesai || "-"}`,
    )
    .join(", ");
}

export default async function DashboardPengajarPage() {
  await connection();
  const user = await requirePengajar();

  const [
    userRecord,
    activeKelasResult,
    allOwnedKelasResult,
    ownedKelasIdsResult,
    memberships,
    siswa,
    jadwal,
    absensi,
    detail,
  ] = await Promise.all([
    getUserById(user.id),
    listKelasForPengajar(user.id),
    listKelasForPengajar(user.id, { includeNonaktif: true }),
    getKelasIdsForPengajar(user.id),
    listKelasSiswa(),
    listSiswa(),
    listJadwal(),
    listAbsensi(),
    listAbsensiDetail(),
  ]);

  const activeKelas =
    activeKelasResult.status === "ok" ? activeKelasResult.data : [];
  const allOwnedKelas =
    allOwnedKelasResult.status === "ok" ? allOwnedKelasResult.data : [];
  const ownedKelasIds =
    ownedKelasIdsResult.status === "ok" ? ownedKelasIdsResult.data : [];
  const { activeCountByKelas, jadwalByKelas, recapSiswa } =
    buildTeacherDashboardData({
      activeKelas,
      allOwnedKelas,
      ownedKelasIds,
      memberships,
      siswa,
      jadwal,
      absensi,
      detail,
    });

  const kelasIds = new Set(activeKelas.map((item) => item.kelas_id));
  const membershipsForTeacher = memberships.filter(
    (item) =>
      kelasIds.has(item.kelas_id) && item.status_keanggotaan === "aktif",
  );
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
  const membershipsByKelas = new Map();
  for (const item of membershipsForTeacher) {
    const list = membershipsByKelas.get(item.kelas_id) || [];
    list.push(item);
    membershipsByKelas.set(item.kelas_id, list);
  }
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const rekapBySiswa = new Map();
  detail.forEach((item) => {
    if (!finalAbsensiIds.has(item.absensi_id)) {
      return;
    }
    const rekap = rekapBySiswa.get(item.siswa_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };
    if (rekap[item.status_kehadiran] !== undefined) {
      rekap[item.status_kehadiran] += 1;
    }
    rekapBySiswa.set(item.siswa_id, rekap);
  });

  return (
    <main>
      <header>
        <h1>Dashboard Pengajar</h1>
        <p>Selamat datang, {userRecord?.name || user.id}</p>
        <p>Hari ini: {todayDate()}</p>
        <AvatarImage
          src={userRecord?.photo_url}
          alt={userRecord?.name || user.id}
        />
        <p>{userRecord?.name || user.id}</p>
      </header>

      <section>
        <h2>Profil Pengajar</h2>
        <ul>
          <li>ID: {userRecord?.user_id || user.id}</li>
          <li>Email: {userRecord?.email || "-"}</li>
          <li>
            Jenis Kelamin: {formatJenisKelamin(userRecord?.jenis_kelamin)}
          </li>
          <li>Jenis Akun: {userRecord?.role || user.role}</li>
          <li>
            Status Akun: <StatusBadge value={userRecord?.account_status} />
          </li>
          <li>Nomor WhatsApp: {userRecord?.no_hp || "-"}</li>
          <li>Limit Kelas: {userRecord?.limit_kelas ?? 0}</li>
          <li>Kelas Aktif: {activeKelas.length}</li>
          <li>
            Sisa Kuota Kelas:{" "}
            {(userRecord?.limit_kelas ?? 0) - activeKelas.length}
          </li>
          <li>
            Status Kelas:{" "}
            <TeacherCapacityLabel
              terisi={activeKelas.length}
              limit={userRecord?.limit_kelas ?? 0}
            />
          </li>
        </ul>
        <p>
          <Link href="/pengajar/profil/edit">Edit</Link>
        </p>
      </section>

      <section>
        <h2>Kelas</h2>
        {activeKelas.length === 0 ? (
          <p>Belum ada kelas aktif.</p>
        ) : (
          <ol>
            {activeKelas.map((kelas) => {
              const siswaKelas = (membershipsByKelas.get(kelas.kelas_id) || [])
                .map((item) => siswaById.get(item.siswa_id))
                .filter((item) => Boolean(item) && item.status === "aktif");

              const jumlahLakiLaki = siswaKelas.filter(
                (siswaItem) => siswaItem.jenis_kelamin === "L",
              ).length;
              const jumlahPerempuan = siswaKelas.filter(
                (siswaItem) => siswaItem.jenis_kelamin === "P",
              ).length;
              const totalHadir = siswaKelas.reduce(
                (total, siswaItem) =>
                  total + (rekapBySiswa.get(siswaItem.siswa_id)?.hadir || 0),
                0,
              );
              const totalSakit = siswaKelas.reduce(
                (total, siswaItem) =>
                  total + (rekapBySiswa.get(siswaItem.siswa_id)?.sakit || 0),
                0,
              );
              const totalIzin = siswaKelas.reduce(
                (total, siswaItem) =>
                  total + (rekapBySiswa.get(siswaItem.siswa_id)?.izin || 0),
                0,
              );
              const totalAlfa = siswaKelas.reduce(
                (total, siswaItem) =>
                  total + (rekapBySiswa.get(siswaItem.siswa_id)?.alfa || 0),
                0,
              );

              return (
                <li key={kelas.kelas_id}>
                  <Link href={`/pengajar/kelas/${kelas.kelas_id}`}>
                    {kelas.nama_kelas}
                  </Link>{" "}
                  | Kapasitas Kelas ({siswaKelas.length}/{kelas.kapasitas}) |{" "}
                  <ClassCapacityLabel
                    terisi={siswaKelas.length}
                    kapasitas={kelas.kapasitas}
                  />{" "}
                  |{" "}
                  <Link
                    href={`/pengajar/kelas/${kelas.kelas_id}/absensi/tambah`}
                  >
                    Isi Absensi
                  </Link>
                  <p>
                    Hadir {totalHadir} | Sakit {totalSakit} | Izin {totalIzin} |
                    Alfa {totalAlfa}
                  </p>
                  <p>
                    Siswa {siswaKelas.length} | Laki-laki {jumlahLakiLaki} |
                    Perempuan {jumlahPerempuan}
                  </p>
                  <ol>
                    {siswaKelas.map((siswaItem) => {
                      const rekap = rekapBySiswa.get(siswaItem.siswa_id) || {
                        hadir: 0,
                        izin: 0,
                        sakit: 0,
                        alfa: 0,
                      };

                      return (
                        <li key={siswaItem.siswa_id}>
                          <Link href={`/pengajar/siswa/${siswaItem.siswa_id}`}>
                            {siswaItem.nama}
                          </Link>{" "}
                          | {siswaItem.nis} |{" "}
                          {formatJenisKelamin(siswaItem.jenis_kelamin)} | Hadir{" "}
                          {rekap.hadir} | Izin {rekap.izin} | Sakit{" "}
                          {rekap.sakit} | Alfa {rekap.alfa}
                        </li>
                      );
                    })}
                  </ol>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <nav>
        <ul>
          <li>
            <Link href="/pengajar/absensi">Absensi Lengkap</Link>
          </li>
          <li>
            <Link href="/pengajar/laporan">Laporan</Link>
          </li>
          <li>
            <Link href="/pengajar/profil">Profil</Link>
          </li>
          <li>
            <Link href="/sekolah">Informasi Sekolah</Link>
          </li>
          <li>
            <Link href="/login">Keluar</Link>
          </li>
        </ul>
      </nav>
    </main>
  );
}
