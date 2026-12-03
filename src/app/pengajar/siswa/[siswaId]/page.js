import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import StatusBadge from "@/components/ui/status-badge";
import { getSiswaById } from "@/repositories/siswa-repository";
import { findActiveKelasSiswaBySiswaId } from "@/repositories/kelas-siswa-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { getKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Detail Siswa",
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

export default async function DetailSiswaPengajarPage({ params }) {
  await connection();
  const user = await requirePengajar();
  const { siswaId } = await params;
  const siswa = await getSiswaById(siswaId);

  if (!siswa) {
    notFound();
  }

  const membership = await findActiveKelasSiswaBySiswaId(siswaId);
  const kelas = membership ? await getKelasById(membership.kelas_id) : null;
  const kelasResult = membership
    ? await getKelasForPengajar(user.id, membership.kelas_id)
    : { status: "not_found" };

  if (!membership || kelasResult.status !== "ok") {
    notFound();
  }

  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const ownedAbsensiIds = new Set(
    absensi
      .filter((item) => item.kelas_id === membership.kelas_id)
      .map((item) => item.absensi_id),
  );
  const absensiDetail = detail.filter(
    (item) => item.siswa_id === siswaId && ownedAbsensiIds.has(item.absensi_id),
  );
  const finalAbsensiIds = new Set(
    absensi
      .filter(
        (item) =>
          item.status_absensi === "final" &&
          item.kelas_id === membership.kelas_id,
      )
      .map((item) => item.absensi_id),
  );
  const rekapKehadiran = absensiDetail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .reduce(
      (result, item) => {
        if (result[item.status_kehadiran] !== undefined) {
          result[item.status_kehadiran] += 1;
        }
        return result;
      },
      { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
    );

  const riwayat = absensi
    .filter(
      (item) =>
        item.kelas_id === membership.kelas_id &&
        absensiDetail.some(
          (detailItem) => detailItem.absensi_id === item.absensi_id,
        ),
    )
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  return (
    <main>
      <header>
        <h1>Detail Siswa</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Kelas Saya</Link> /{" "}
          <Link href={`/pengajar/kelas/${membership.kelas_id}`}>
            Detail Kelas
          </Link>{" "}
          / Detail Siswa
        </p>
      </header>

      <section>
        <h2>Informasi Siswa</h2>
        <ul>
          <li>NIS: {siswa.nis || "-"}</li>
          <li>Nama lengkap: {siswa.nama}</li>
          <li>Jenis kelamin: {siswa.jenis_kelamin || "-"}</li>
          <li>Tanggal lahir: {siswa.tanggal_lahir || "-"}</li>
          <li>Alamat: {siswa.alamat || "-"}</li>
          <li>Nomor HP: {siswa.no_hp || "-"}</li>
          <li>
            Status: <StatusBadge value={siswa.status} />
          </li>
          <li>
            Kelas yang diikuti:{" "}
            <Link href={`/pengajar/kelas/${kelas.kelas_id}`}>
              {kelas?.nama_kelas || "-"}
            </Link>
          </li>
        </ul>
        <p>
          <Link href={`/pengajar/siswa/${siswaId}/edit`}>Edit</Link>
        </p>
      </section>

      <section>
        <h2>Rekap Kehadiran</h2>
        <ul>
          <li>Hadir: {rekapKehadiran.hadir}</li>
          <li>Izin: {rekapKehadiran.izin}</li>
          <li>Sakit: {rekapKehadiran.sakit}</li>
          <li>Alpa: {rekapKehadiran.alfa}</li>
        </ul>
      </section>

      <section>
        <h2>Riwayat Absensi</h2>
        {riwayat.length === 0 ? (
          <p>Belum ada riwayat absensi.</p>
        ) : (
          <ol>
            {riwayat.map((item) => {
              const status = absensiDetail.find(
                (detailItem) => detailItem.absensi_id === item.absensi_id,
              )?.status_kehadiran;

              return (
                <li key={item.absensi_id}>
                  {item.tanggal} |{" "}
                  {status ? <StatusBadge value={status} /> : "-"} |{" "}
                  <Link href={`/pengajar/absensi/siswa/${siswaId}/edit?absensi_id=${item.absensi_id}`}>Edit</Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </main>
  );
}
