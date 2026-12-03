import Link from "next/link";

import { connection } from "next/server";

import { getAbsensiById } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listAbsensiByKelasId } from "@/repositories/absensi-repository";
import { getSiswaById } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import StatusBadge from "@/components/ui/status-badge";
import AdminDataTable from "@/components/ui/admin-data-table";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import StatistikData from "@/components/ui/statistik-data";
import FormattedDate from "@/components/ui/formatted-date";

export const instant = false;

export const metadata = {
  title: "Detail Absensi",
};

export default async function DetailAbsensiPage({ params }) {
  await connection();
  const { absensiId } = await params;
  const absensi = await getAbsensiById(absensiId);

  if (!absensi) {
    return (
      <main>
        <h1>Absensi tidak ditemukan</h1>
        <p>
          <Link href="/admin/absensi">Kembali ke Manajemen Absensi</Link>
        </p>
      </main>
    );
  }

  const detail = await listAbsensiDetailByAbsensiId(absensiId);
  const kelas = await getKelasById(absensi.kelas_id);
  const pencatat = absensi.created_by
    ? await getUserById(absensi.created_by)
    : null;
  const pengajar = kelas ? await getUserById(kelas.pengajar_id) : null;
  const memberships = await listKelasSiswaByKelasId(absensi.kelas_id);
  const activeMemberships = memberships.filter(
    (item) => item.status_keanggotaan === "aktif",
  );
  const membershipBySiswa = new Map(
    activeMemberships.map((item) => [item.siswa_id, item]),
  );
  const siswa = await listSiswa();
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
  const absensiKelas = await listAbsensiByKelasId(absensi.kelas_id);
  const detailLists = await Promise.all(
    absensiKelas.map((item) => listAbsensiDetailByAbsensiId(item.absensi_id)),
  );
  const allDetail = detailLists.flat();
  const countsBySiswa = new Map();
  allDetail.forEach((item) => {
    const current = countsBySiswa.get(item.siswa_id) || {
      hadir: 0,
      sakit: 0,
      izin: 0,
      alfa: 0,
    };
    if (current[item.status_kehadiran] !== undefined) {
      current[item.status_kehadiran] += 1;
    }
    countsBySiswa.set(item.siswa_id, current);
  });
  const siswaList = detail.map((item) => ({
    detail: item,
    siswa: siswaById.get(item.siswa_id),
    membership: membershipBySiswa.get(item.siswa_id),
    counts: countsBySiswa.get(item.siswa_id) || {
      hadir: 0,
      sakit: 0,
      izin: 0,
      alfa: 0,
    },
  }));
  const rekapSiswaAbsensi = detail.map((item) => {
    const siswaItem = siswaById.get(item.siswa_id);
    const statusCounts = { hadir: 0, sakit: 0, izin: 0, alfa: 0 };
    if (statusCounts[item.status_kehadiran] !== undefined) {
      statusCounts[item.status_kehadiran] = 1;
    }

    return {
      siswa_id: item.siswa_id,
      nis: siswaItem?.nis || "-",
      nama: siswaItem?.nama || item.siswa_id,
      kelas_id: absensi.kelas_id,
      kelas: kelas?.nama_kelas || absensi.kelas_id,
      pengajar: pengajar?.name || "",
      hadir: statusCounts.hadir,
      sakit: statusCounts.sakit,
      izin: statusCounts.izin,
      alfa: statusCounts.alfa,
      statusTerakhir: item.status_kehadiran,
    };
  });

  const counts = detail.reduce(
    (result, item) => {
      result[item.status_kehadiran] = (result[item.status_kehadiran] || 0) + 1;
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );
  const jumlahLakiLaki = detail.filter(
    (item) => siswaById.get(item.siswa_id)?.jenis_kelamin === "L",
  ).length;
  const jumlahPerempuan = detail.filter(
    (item) => siswaById.get(item.siswa_id)?.jenis_kelamin === "P",
  ).length;

  return (
    <main>
      <header>
        <h1>Absensi {kelas?.nama_kelas || absensi.kelas_id}</h1>
        <p>
          {" "}
          <FormattedDate date={absensi.tanggal} />
        </p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link> / Detail Absensi
        </p>
      </header>

      <section>
        <h2>Detail</h2>
        <ul>
          <li>ID Absensi: {absensi.absensi_id}</li>

          <li>
            Jam Pelajaran: {absensi.jam_mulai || "-"}–
            {absensi.jam_selesai || "-"}
          </li>
          <li>Topik: {absensi.topik || "-"}</li>
          <li>
            Status Absensi: <StatusBadge value={absensi.status_absensi} />
          </li>
          <li>Dicatat oleh: {pencatat?.name || "-"}</li>
        </ul>
      </section>

      <section>
        <h2>Statistik</h2>
        <StatistikData
          data={{
            hadir: counts.hadir,
            sakit: counts.sakit,
            izin: counts.izin,
            alfa: counts.alfa,
            totalSiswa: detail.length,
            lakiLaki: jumlahLakiLaki,
            perempuan: jumlahPerempuan,
          }}
        />
      </section>

      <section>
        <h2>Daftar Siswa</h2>
        <AbsensiDataSiswa data={rekapSiswaAbsensi} />
        <p>
          <Link href={`/admin/absensi/${absensi.absensi_id}/edit`}>
            Edit Status
          </Link>
        </p>
      </section>
    </main>
  );
}
