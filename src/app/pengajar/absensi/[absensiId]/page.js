import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import { getAbsensiById } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listAbsensiByKelasId } from "@/repositories/absensi-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { getSiswaById } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import StatusBadge from "@/components/ui/status-badge";
import AdminDataTable from "@/components/ui/admin-data-table";
import { getKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Detail Absensi",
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

export default async function DetailAbsensiPengajarPage({ params }) {
  await connection();
  const user = await requirePengajar();
  const { absensiId } = await params;
  const absensi = await getAbsensiById(absensiId);

  if (!absensi) {
    notFound();
  }

  const kelasResult = await getKelasForPengajar(user.id, absensi.kelas_id);

  if (kelasResult.status !== "ok") {
    notFound();
  }

  const kelas = kelasResult.data;
  const detail = await listAbsensiDetailByAbsensiId(absensiId);
  const pencatat = absensi.created_by
    ? await getUserById(absensi.created_by)
    : null;
  const memberships = await listKelasSiswaByKelasId(absensi.kelas_id);
  const activeMemberships = memberships.filter(
    (item) => item.status_keanggotaan === "aktif",
  );
  const siswa = await listSiswa();
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
  const membershipBySiswa = new Map(
    activeMemberships.map((item) => [item.siswa_id, item]),
  );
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

  const siswaList = detail.map((item) => {
    const siswaItem = siswaById.get(item.siswa_id);
    const membership = membershipBySiswa.get(item.siswa_id);
    const counts = countsBySiswa.get(item.siswa_id) || {
      hadir: 0,
      sakit: 0,
      izin: 0,
      alfa: 0,
    };
    return {
      detail: item,
      siswa: siswaItem,
      membership,
      counts,
    };
  });

  const counts = detail.reduce(
    (result, item) => {
      result[item.status_kehadiran] = (result[item.status_kehadiran] || 0) + 1;
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );

  return (
    <main>
      <header>
        <h1>Detail Absensi</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Kelas Saya</Link> /{" "}
          <Link href={`/pengajar/kelas/${kelas.kelas_id}`}>Detail Kelas</Link> /
          Detail Absensi
        </p>
      </header>

      <section>
        <h2>Informasi Utama</h2>
        <ul>
          <li>ID Absensi: {absensi.absensi_id}</li>
          <li>Kelas: {kelas?.nama_kelas || absensi.kelas_id}</li>
          <li>Tanggal: {absensi.tanggal}</li>
          <li>
            Waktu: {absensi.jam_mulai || "-"}–{absensi.jam_selesai || "-"}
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
        <ul>
          <li>Total siswa: {detail.length}</li>
          <li>Hadir: {counts.hadir}</li>
          <li>Izin: {counts.izin}</li>
          <li>Sakit: {counts.sakit}</li>
          <li>Alpa: {counts.alfa}</li>
        </ul>
      </section>

      <section>
        <h2>Daftar Siswa</h2>
        <ol>
          {[...siswaList]
            .sort((a, b) => {
              const namaA = a.siswa?.nama || "";
              const namaB = b.siswa?.nama || "";

              return namaA.localeCompare(namaB, "id");
            })
            .map((item) => (
              <li key={item.detail.absensi_detail_id}>
                <Link href={`/pengajar/siswa/${item.detail.siswa_id}`}>
                  {item.siswa?.nama || item.detail.siswa_id}
                </Link>{" "}
                | {item.siswa?.nis || "-"}| Jenis Kelamin:{" "}
                {item.siswa?.jenis_kelamin || "-"} | Mulai:{" "}
                {item.membership?.tanggal_mulai || "-"} | Hadir:{" "}
                {item.counts.hadir} | Sakit: {item.counts.sakit} | Izin:{" "}
                {item.counts.izin} | Alfa: {item.counts.alfa}
              </li>
            ))}
        </ol>
        <p>
          <Link
            href={`/pengajar/kelas/${kelas.kelas_id}/absensi/${absensi.absensi_id}/edit`}
          >
            Edit Status
          </Link>
        </p>
      </section>
    </main>
  );
}
