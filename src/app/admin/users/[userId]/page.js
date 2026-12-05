import Link from "next/link";

import { connection } from "next/server";

import { getUserById } from "@/repositories/user-repository";
import StatusBadge from "@/components/ui/status-badge";
import TeacherCapacityLabel from "@/components/ui/teacher-capacity-label";
import { formatJenisKelamin } from "@/lib/domain-labels";
import { listKelas } from "@/repositories/kelas-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import StatistikData from "@/components/ui/statistik-data";
import KelasData1 from "@/components/ui/kelas-data-1";

export const instant = false;

export const metadata = {
  title: "Detail Pengguna",
};

export default async function DetailUserPage({ params }) {
  await connection();
  const { userId } = await params;
  const user = await getUserById(userId);

  if (!user) {
    return (
      <main>
        <h1>Pengguna tidak ditemukan</h1>
        <p>
          <Link href="/admin/users">Kembali ke Manajemen Pengguna</Link>
        </p>
      </main>
    );
  }

  const isPengajar = user.role === "Pengajar";
  const kelasPengajar = isPengajar
    ? (await listKelas()).filter(
        (item) =>
          item.pengajar_id === user.user_id && item.status_kelas === "aktif",
      )
    : [];
  const kelasIds = new Set(kelasPengajar.map((item) => item.kelas_id));
  const memberships = isPengajar
    ? (await listKelasSiswa()).filter(
        (item) =>
          kelasIds.has(item.kelas_id) && item.status_keanggotaan === "aktif",
      )
    : [];
  const siswaList = isPengajar ? await listSiswa() : [];
  const siswaById = new Map(siswaList.map((item) => [item.siswa_id, item]));
  const membershipsByKelas = new Map();
  for (const item of memberships) {
    const list = membershipsByKelas.get(item.kelas_id) || [];
    list.push(item);
    membershipsByKelas.set(item.kelas_id, list);
  }
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));
  const jadwal = isPengajar ? await listJadwal() : [];
  const jadwalByKelas = new Map();
  for (const item of jadwal) {
    const list = jadwalByKelas.get(item.kelas_id) || [];
    list.push(item);
    jadwalByKelas.set(item.kelas_id, list);
  }

  return (
    <main>
      <header>
        <h1>Detail Pengguna</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/users">Manajemen Pengguna</Link> / Detail Pengguna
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
          {isPengajar ? (
            <>
              <li>Limit Kelas: {user.limit_kelas ?? 0}</li>
              <li>Kelas Aktif: {kelasPengajar.length}</li>
              <li>
                Sisa Kuota Kelas: {user.limit_kelas - kelasPengajar.length}
              </li>
              <li>
                Status Kelas:{" "}
                <TeacherCapacityLabel
                  terisi={kelasPengajar.length}
                  limit={user.limit_kelas}
                />
              </li>
            </>
          ) : null}
        </ul>
        <p>
          <Link href={`/admin/users/${user.user_id}/edit`}>Edit</Link>
        </p>
      </section>

      {isPengajar ? (
        <section>
          <h2>Kelas</h2>
          {user.limit_kelas > 0 && kelasPengajar.length < user.limit_kelas ? (
            <p>
              <Link href={`/admin/kelas/tambah?user_id=${user.user_id}`}>
                Tambah Kelas
              </Link>
            </p>
          ) : null}
          {kelasPengajar.length === 0 ? (
            <p>Pengajar ini belum memiliki kelas aktif.</p>
          ) : (
            <ol>
              {kelasPengajar.map((kelas) => {
                const siswaKelas = (
                  membershipsByKelas.get(kelas.kelas_id) || []
                )
                  .map((item) => siswaById.get(item.siswa_id))
                  .filter((item) => Boolean(item) && item.status === "aktif");
                const absensiKelasIds = new Set(
                  absensi
                    .filter(
                      (item) =>
                        item.kelas_id === kelas.kelas_id &&
                        item.status_absensi === "final",
                    )
                    .map((item) => item.absensi_id),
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
                  jadwal: jadwalByKelas.get(kelas.kelas_id) || [],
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
                    <KelasData1 data={[kelasData]} />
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
      ) : (
        <></>
      )}
    </main>
  );
}
