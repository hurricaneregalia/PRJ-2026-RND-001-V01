import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import KelasData1 from "@/components/ui/kelas-data-1";
import StatistikData from "@/components/ui/statistik-data";
import StatusBadge from "@/components/ui/status-badge";
import TeacherCapacityLabel from "@/components/ui/teacher-capacity-label";
import { formatJenisKelamin } from "@/lib/domain-labels";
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

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export default async function PengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // Identitas pengajar selalu dari session; session.user.id == users.user_id.
  const pengajarId = sessionUser.id;

  const user = await getUserById(pengajarId);

  if (!user || user.role !== "Pengajar") {
    return (
      <main>
        <h1>Detail Pengajar</h1>
        <p>Profil pengajar tidak ditemukan.</p>
        <p>
          <Link href="/pengajar">Dashboard</Link>
        </p>
      </main>
    );
  }

  const [
    kelasPengajarResult,
    ownedKelasIdsResult,
    membershipsAll,
    siswaList,
    absensi,
    detail,
    jadwal,
  ] = await Promise.all([
    listKelasForPengajar(pengajarId),
    getKelasIdsForPengajar(pengajarId),
    listKelasSiswa(),
    listSiswa(),
    listAbsensi(),
    listAbsensiDetail(),
    listJadwal(),
  ]);

  const kelasPengajar =
    kelasPengajarResult.status === "ok" ? kelasPengajarResult.data : [];
  // Semua kelas milik pengajar ini (termasuk nonaktif) hanya untuk membatasi data.
  const ownedKelasIds = new Set(
    ownedKelasIdsResult.status === "ok" ? ownedKelasIdsResult.data : [],
  );
  const kelasIds = new Set(kelasPengajar.map((item) => item.kelas_id));

  // Kelas hanya milik pengajar ini; siswa hanya dari kelas miliknya.
  const memberships = membershipsAll.filter(
    (item) =>
      kelasIds.has(item.kelas_id) && item.status_keanggotaan === "aktif",
  );
  const siswaById = new Map(siswaList.map((item) => [item.siswa_id, item]));
  const membershipsByKelas = new Map();
  for (const item of memberships) {
    const list = membershipsByKelas.get(item.kelas_id) || [];
    list.push(item);
    membershipsByKelas.set(item.kelas_id, list);
  }

  // Riwayat absensi hanya dari kelas yang menjadi tanggung jawab pengajar ini.
  const scopedAbsensi = absensi.filter((item) =>
    ownedKelasIds.has(item.kelas_id),
  );
  const absensiById = new Map(
    scopedAbsensi.map((item) => [item.absensi_id, item]),
  );

  // Jadwal hanya dari kelas milik pengajar ini.
  const scopedJadwal = jadwal.filter((item) =>
    ownedKelasIds.has(item.kelas_id),
  );

  const kelasNameById = new Map();
  for (const kelas of kelasPengajar) {
    kelasNameById.set(kelas.kelas_id, kelas.nama_kelas);
  }

  const limitKelas = toNumber(user.limit_kelas);
  const kelasAktif = kelasPengajar.length;
  const sisaKuotaKelas = Math.max(0, limitKelas - kelasAktif);

  return (
    <main>
      <header>
        <h1>Detail Pengajar</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> / Detail Pengajar
        </p>
      </header>

      <section>
        <h2> {user.name}</h2>
        <ul>
          <li>ID: {user.user_id}</li>
          <li>Jenis Akun: {user.role}</li>
          <li>Jenis Kelamin: {formatJenisKelamin(user.jenis_kelamin)}</li>
          <li>Email: {user.email || "-"}</li>
          <li>Nomor WhatsApp: {user.no_hp || "-"}</li>
          <li>
            Status Akun: <StatusBadge value={user.account_status} />
          </li>
        </ul>
        <ul>
          <li>Limit Kelas: {limitKelas}</li>
          <li>Kelas Aktif: {kelasAktif}</li>
          <li>Sisa Kuota Kelas: {sisaKuotaKelas}</li>
          <li>
            Status Kelas:{" "}
            <TeacherCapacityLabel terisi={kelasAktif} limit={limitKelas} />
          </li>
        </ul>
        <p>
          <Link href="/pengajar/profil/edit">Edit</Link>
        </p>
      </section>

      <section>
        <h2>Kelas</h2>
        {kelasPengajar.length === 0 ? (
          <p>Pengajar ini belum memiliki kelas aktif.</p>
        ) : (
          <ol>
            {kelasPengajar.map((kelas) => {
              const siswaKelas = (membershipsByKelas.get(kelas.kelas_id) || [])
                .map((item) => siswaById.get(item.siswa_id))
                .filter((item) => Boolean(item) && item.status === "aktif");
              const kelasScopedAbsensi = scopedAbsensi.filter(
                (item) =>
                  item.kelas_id === kelas.kelas_id &&
                  item.status_absensi === "final",
              );
              const absensiKelasIds = new Set(
                kelasScopedAbsensi.map((item) => item.absensi_id),
              );
              const detailKelas = detail.filter((item) =>
                absensiKelasIds.has(item.absensi_id),
              );
              const statusTerakhirBySiswa = new Map();
              detailKelas.forEach((item) => {
                const createdAt =
                  absensiById.get(item.absensi_id)?.created_at || "";
                const current = statusTerakhirBySiswa.get(item.siswa_id);
                if (!current || createdAt > current.createdAt) {
                  statusTerakhirBySiswa.set(item.siswa_id, {
                    createdAt,
                    status: item.status_kehadiran,
                  });
                }
              });
              const statistikKelas = detailKelas.reduce(
                (result, item) => {
                  if (result[item.status_kehadiran] !== undefined) {
                    result[item.status_kehadiran] += 1;
                  }
                  return result;
                },
                { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
              );
              const rekapKelasBySiswa = new Map();
              detailKelas.forEach((item) => {
                const rekap = rekapKelasBySiswa.get(item.siswa_id) || {
                  hadir: 0,
                  izin: 0,
                  sakit: 0,
                  alfa: 0,
                };
                if (rekap[item.status_kehadiran] !== undefined) {
                  rekap[item.status_kehadiran] += 1;
                }
                rekapKelasBySiswa.set(item.siswa_id, rekap);
              });
              const kelasData = {
                kelas_id: kelas.kelas_id,
                nama_kelas: kelas.nama_kelas,
                terisi: siswaKelas.length,
                kapasitas: kelas.kapasitas,
                tersedia: Math.max(
                  0,
                  Number(kelas.kapasitas || 0) - siswaKelas.length,
                ),
                jadwal: scopedJadwal.filter(
                  (item) => item.kelas_id === kelas.kelas_id,
                ),
              };
              const rekapSiswaKelas = siswaKelas.map((siswa) => ({
                siswa_id: siswa.siswa_id,
                nis: siswa.nis || "-",
                nama: siswa.nama,
                kelas_id: kelas.kelas_id,
                kelas: kelas.nama_kelas,
                pengajar: user.name || "",
                hadir: rekapKelasBySiswa.get(siswa.siswa_id)?.hadir || 0,
                sakit: rekapKelasBySiswa.get(siswa.siswa_id)?.sakit || 0,
                izin: rekapKelasBySiswa.get(siswa.siswa_id)?.izin || 0,
                alfa: rekapKelasBySiswa.get(siswa.siswa_id)?.alfa || 0,
                statusTerakhir:
                  statusTerakhirBySiswa.get(siswa.siswa_id)?.status || "",
              }));

              return (
                <li key={kelas.kelas_id}>
                  <KelasData1 data={[kelasData]} role="pengajar" />
                  <StatistikData
                    data={{
                      hadir: statistikKelas.hadir,
                      sakit: statistikKelas.sakit,
                      izin: statistikKelas.izin,
                      alfa: statistikKelas.alfa,
                      totalSiswa: siswaKelas.length,
                      lakiLaki: siswaKelas.filter(
                        (siswa) => siswa.jenis_kelamin === "L",
                      ).length,
                      perempuan: siswaKelas.filter(
                        (siswa) => siswa.jenis_kelamin === "P",
                      ).length,
                    }}
                  />
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </main>
  );
}
