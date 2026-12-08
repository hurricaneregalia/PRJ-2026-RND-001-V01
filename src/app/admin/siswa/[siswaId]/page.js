import Link from "next/link";

import { connection } from "next/server";

import StatusBadge from "@/components/ui/status-badge";
import StatistikData from "@/components/ui/statistik-data";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import { getSiswaById } from "@/repositories/siswa-repository";
import { findActiveKelasSiswaBySiswaId } from "@/repositories/kelas-siswa-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { getUserById } from "@/repositories/user-repository";
import FormattedDate from "@/components/ui/formatted-date";

export const instant = false;

export const metadata = {
  title: "Detail Siswa",
};

export default async function DetailSiswaPage({ params }) {
  await connection();
  const { siswaId } = await params;
  const siswa = await getSiswaById(siswaId);
  const membership = await findActiveKelasSiswaBySiswaId(siswaId);
  const kelas = membership ? await getKelasById(membership.kelas_id) : null;
  const pengajar = kelas ? await getUserById(kelas.pengajar_id) : null;
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const absensiDetail = detail.filter((item) => item.siswa_id === siswaId);
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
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

  const riwayat = absensi
    .filter((item) =>
      absensiDetail.some(
        (detailItem) => detailItem.absensi_id === item.absensi_id,
      ),
    )
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  const statusByAbsensiId = new Map(
    absensiDetail.map((item) => [item.absensi_id, item]),
  );
  const riwayatAbsensi = [...riwayat]
    .sort((a, b) =>
      String(b.created_at || b.tanggal || "").localeCompare(
        String(a.created_at || a.tanggal || ""),
      ),
    )
    .map((item) => {
      const status = statusByAbsensiId.get(item.absensi_id)?.status_kehadiran;

      return {
        absensi_id: item.absensi_id,
        siswa_id: siswaId,
        nama: siswa.nama,
        nis: siswa.nis || "-",
        kelas_id: kelas?.kelas_id,
        kelas: kelas?.nama_kelas,
        pengajar: pengajar?.name || "",
        pengajar_id: pengajar?.user_id ?? null,
        tanggal: item.created_at || item.tanggal,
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
        <h1>Detail Siswa</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/siswa">Manajemen Siswa</Link> / Detail Siswa
        </p>
      </header>

      <section>
        <h2>{siswa.nama}</h2>
        <ul>
          <li>NIS: {siswa.nis || "-"}</li>
          <li>
            Jenis kelamin:{" "}
            {siswa.jenis_kelamin === "P" ? "Perempuan" : "Laki-laki"}
          </li>
          <li>
            Tanggal lahir: <FormattedDate date={siswa.tanggal_lahir} />
          </li>

          <li>Alamat: {siswa.alamat || "-"}</li>
          <li>Nomor HP: {siswa.no_hp || "-"}</li>
        </ul>
        <ul>
          <li>
            Kelas:{" "}
            <Link href={`/admin/kelas/${kelas.kelas_id}`}>
              {kelas?.nama_kelas || "-"}
            </Link>
          </li>
          <li>
            Pengajar:{" "}
            <Link href={`/admin/users/${kelas?.pengajar_id}`}>
              {pengajar?.name || "-"}
            </Link>
          </li>
          <li>
            Status: <StatusBadge value={siswa.status} />
          </li>
        </ul>
        <p>
          <Link href={`/admin/siswa/${siswaId}/edit`}>Edit</Link>
        </p>
      </section>

      <section>
        <h2>Rekap Kehadiran</h2>
        <StatistikData
          data={rekapKehadiran}
          showFields={{
            hadir: true,
            sakit: true,
            izin: true,
            alfa: true,
            totalSiswa: false,
            lakiLaki: false,
            perempuan: false,
          }}
        />
        {rekapKehadiran.alfa > 2 ? "Dalam Pemantauan" : null}
      </section>

      <section>
        <h2>Riwayat Absensi</h2>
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
