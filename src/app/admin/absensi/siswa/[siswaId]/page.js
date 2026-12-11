import Link from "next/link";

import { connection } from "next/server";

import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import { getSiswaById } from "@/repositories/siswa-repository";
import { findActiveKelasSiswaBySiswaId } from "@/repositories/kelas-siswa-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { getUserById } from "@/repositories/user-repository";

export const instant = false;

export const metadata = {
  title: "Riwayat Absensi Siswa",
};

export default async function RiwayatAbsensiSiswaPage({ params }) {
  await connection();
  const { siswaId } = await params;
  const siswa = await getSiswaById(siswaId);

  if (!siswa) {
    return (
      <main>
        <h1>Siswa tidak ditemukan</h1>
        <p>
          <Link href="/admin/siswa">Kembali ke Manajemen Siswa</Link>
        </p>
      </main>
    );
  }

  const membership = await findActiveKelasSiswaBySiswaId(siswa.siswa_id);
  const kelas = membership ? await getKelasById(membership.kelas_id) : null;
  const pengajar = kelas ? await getUserById(kelas.pengajar_id) : null;
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();

  // Hanya baris absensi_detail milik siswa pada URL.
  const absensiDetail = detail.filter(
    (item) => item.siswa_id === siswa.siswa_id,
  );
  const statusByAbsensiId = new Map(
    absensiDetail.map((item) => [item.absensi_id, item]),
  );

  const riwayatAbsensi = [...absensi]
    .filter((item) => statusByAbsensiId.has(item.absensi_id))
    .sort((a, b) =>
      String(b.tanggal || "").localeCompare(String(a.tanggal || "")),
    )
    .map((item) => {
      const status = statusByAbsensiId.get(item.absensi_id)?.status_kehadiran;

      return {
        absensi_id: item.absensi_id,
        siswa_id: siswa.siswa_id,
        nama: siswa.nama,
        nis: siswa.nis || "-",
        kelas_id: kelas?.kelas_id,
        kelas: kelas?.nama_kelas,
        pengajar: pengajar?.name || "",
        pengajar_id: pengajar?.user_id ?? null,
        tanggal: item.tanggal,
        hadir: status === "hadir" ? 1 : 0,
        sakit: status === "sakit" ? 1 : 0,
        izin: status === "izin" ? 1 : 0,
        alfa: status === "alfa" ? 1 : 0,
        statusTerakhir: status || "",
      };
    });

  return (
    <main>
      <header>
        <h1>Riwayat Absensi Siswa</h1>
        <p>
          {siswa.nama} — NIS {siswa.nis || "-"}
        </p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link> /{" "}
          <Link href={`/admin/siswa/${siswa.siswa_id}`}>Detail Siswa</Link> /
          Riwayat Absensi
        </p>
        <p>
          <Link href={`/admin/siswa/${siswa.siswa_id}`}>
            Kembali ke Detail Siswa
          </Link>
        </p>
      </header>

      <section>
        <AbsensiDataSiswa
          data={riwayatAbsensi}
          sortBy="tanggal"
          showFields={{
            tanggal: true,
            nama: false,
            nis: false,
            kelas: false,
            edit: true,
            hadir: false,
            sakit: false,
            izin: false,
            alfa: false,
            persentaseKehadiran: false,
          }}
          status="Status"
        />
      </section>
    </main>
  );
}
