import Link from "next/link";

import { connection } from "next/server";

import { getKelasById, listKelas } from "@/repositories/kelas-repository";
import StatusBadge from "@/components/ui/status-badge";
import { getUserById } from "@/repositories/user-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listJadwalByKelasId } from "@/repositories/jadwal-repository";
import { listAbsensiByKelasId } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import LinkDetail from "@/components/ui/link-detail";
import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import StatistikData from "@/components/ui/statistik-data";

export const instant = false;

export const metadata = {
  title: "Detail Kelas",
};

export default async function DetailKelasPage({ params }) {
  await connection();
  const { kelasId } = await params;
  const kelas = await getKelasById(kelasId);

  if (!kelas) {
    return (
      <main>
        <h1>Kelas tidak ditemukan</h1>
        <p>
          <Link href="/admin/kelas">Kembali ke Manajemen Kelas</Link>
        </p>
      </main>
    );
  }

  const pengajar = await getUserById(kelas.pengajar_id);
  const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);
  const activeMemberships = memberships.filter(
    (item) => item.status_keanggotaan === "aktif",
  );
  const jadwal = await listJadwalByKelasId(kelas.kelas_id);
  const jadwalAktif = jadwal.filter((item) => item.status_jadwal === "aktif");
  const absensiKelas = await listAbsensiByKelasId(kelas.kelas_id);
  const absensiKelasIds = new Set(
    absensiKelas.map((item) => item.absensi_id),
  );

  // Satu kali baca seluruh absensi_detail, lalu kelompokkan per absensi_id.
  const semuaDetailAbsensi = await listAbsensiDetail();
  const detailByAbsensiId = new Map();
  semuaDetailAbsensi.forEach((detail) => {
    if (!absensiKelasIds.has(detail.absensi_id)) {
      return;
    }

    const daftar = detailByAbsensiId.get(detail.absensi_id);

    if (daftar) {
      daftar.push(detail);
    } else {
      detailByAbsensiId.set(detail.absensi_id, [detail]);
    }
  });
  const detailAbsensiDari = (item) =>
    detailByAbsensiId.get(item.absensi_id) || [];

  const allDetail = absensiKelas.flatMap((item) =>
    detailAbsensiDari(item),
  );
  const jumlahHadir = allDetail.filter(
    (item) => item.status_kehadiran === "hadir",
  ).length;
  const jumlahSakit = allDetail.filter(
    (item) => item.status_kehadiran === "sakit",
  ).length;
  const jumlahIzin = allDetail.filter(
    (item) => item.status_kehadiran === "izin",
  ).length;
  const jumlahAlfa = allDetail.filter(
    (item) => item.status_kehadiran === "alfa",
  ).length;
  const riwayatAbsensi = absensiKelas;
  const riwayatItems = riwayatAbsensi
    .map((item) => {
      const details = detailAbsensiDari(item);
      const counts = details.reduce(
        (result, detail) => {
          if (result[detail.status_kehadiran] !== undefined) {
            result[detail.status_kehadiran] += 1;
          }
          return result;
        },
        { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
      );
      return {
        absensi: item,
        jumlahSiswa: details.length,
        hadir: counts.hadir,
        izin: counts.izin,
        sakit: counts.sakit,
        alfa: counts.alfa,
      };
    })
    .sort((a, b) => {
      const tanggalCompare = String(b.absensi.tanggal).localeCompare(
        String(a.absensi.tanggal),
      );
      if (tanggalCompare !== 0) {
        return tanggalCompare;
      }
      return String(b.absensi.jam_mulai || "").localeCompare(
        String(a.absensi.jam_mulai || ""),
      );
    });

  const semuaKelas = await listKelas();
  const jumlahKelasPengajar = semuaKelas.filter(
    (item) => item.pengajar_id === kelas.pengajar_id,
  ).length;

  const absensiKelasData = absensiKelas.map((item) => {
    const details = detailAbsensiDari(item);
    const counts = details.reduce(
      (result, detail) => {
        if (result[detail.status_kehadiran] !== undefined) {
          result[detail.status_kehadiran] += 1;
        }
        return result;
      },
      { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
    );

    return {
      absensi_id: item.absensi_id,
      tanggal: item.tanggal,
      kelas_id: kelas.kelas_id,
      kelas: kelas.nama_kelas,
      guru_id: kelas.pengajar_id,
      guru: pengajar?.name || kelas.pengajar_id,
      ruangan: jadwalAktif[0]?.ruangan || "-",
      kuotaKelas: Math.max(
        0,
        Number(kelas.kapasitas || 0) - activeMemberships.length,
      ),
      kuotaPengajar: Math.max(
        0,
        Number(pengajar?.limit_kelas || 0) - jumlahKelasPengajar,
      ),
      catatan: item.topik || "-",
      siswa: details.length,
      hadir: counts.hadir,
      sakit: counts.sakit,
      izin: counts.izin,
      alfa: counts.alfa,
    };
  });

  const riwayatAbsensiTerbaru = [...absensiKelasData]
    .sort((a, b) => {
      const timeA = Date.parse(a.tanggal);
      const timeB = Date.parse(b.tanggal);

      return (
        (Number.isFinite(timeB) ? timeB : 0) -
        (Number.isFinite(timeA) ? timeA : 0)
      );
    })
    .slice(0, 10);

  const siswa = await listSiswa();
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));

  const jumlahSiswa = activeMemberships.length;
  const jumlahLakiLaki = activeMemberships.filter(
    (item) => siswaById.get(item.siswa_id)?.jenis_kelamin === "L",
  ).length;
  const jumlahPerempuan = activeMemberships.filter(
    (item) => siswaById.get(item.siswa_id)?.jenis_kelamin === "P",
  ).length;

  const finalAbsensiIds = new Set(
    absensiKelas
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const finalDetail = absensiKelas.flatMap((item) =>
    finalAbsensiIds.has(item.absensi_id) ? detailAbsensiDari(item) : [],
  );
  const statusTerakhirBySiswa = new Map();
  absensiKelas.forEach((item) => {
    if (!finalAbsensiIds.has(item.absensi_id)) {
      return;
    }

    const createdAt = item.created_at || "";

    detailAbsensiDari(item).forEach((detail) => {
      const current = statusTerakhirBySiswa.get(detail.siswa_id);

      if (!current || createdAt > current.createdAt) {
        statusTerakhirBySiswa.set(detail.siswa_id, {
          createdAt,
          status: detail.status_kehadiran,
        });
      }
    });
  });
  const statistikCounts = finalDetail.reduce(
    (result, detail) => {
      if (result[detail.status_kehadiran] !== undefined) {
        result[detail.status_kehadiran] += 1;
      }
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );
  const rekapKelasBySiswa = new Map();
  finalDetail.forEach((detail) => {
    const current = rekapKelasBySiswa.get(detail.siswa_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };
    if (current[detail.status_kehadiran] !== undefined) {
      current[detail.status_kehadiran] += 1;
    }
    rekapKelasBySiswa.set(detail.siswa_id, current);
  });
  const rekapSiswaKelas = activeMemberships.map((item) => {
    const siswaItem = siswaById.get(item.siswa_id);

    return {
      siswa_id: item.siswa_id,
      nis: siswaItem?.nis || "-",
      nama: siswaItem?.nama || item.siswa_id,
      kelas_id: kelas.kelas_id,
      kelas: kelas.nama_kelas,
      pengajar: pengajar?.name || "",
      hadir: rekapKelasBySiswa.get(item.siswa_id)?.hadir || 0,
      sakit: rekapKelasBySiswa.get(item.siswa_id)?.sakit || 0,
      izin: rekapKelasBySiswa.get(item.siswa_id)?.izin || 0,
      alfa: rekapKelasBySiswa.get(item.siswa_id)?.alfa || 0,
      statusTerakhir:
        statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
    };
  });

  return (
    <main>
      <header>
        <h1>Detail Kelas</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/kelas">Manajemen Kelas</Link> / Detail
        </p>
      </header>

      <section>
        <h2>Kelas {kelas.nama_kelas}</h2>
        <ul>
          <li>Kode kelas: {kelas.kode_kelas}</li>
          <li>
            Pengajar:{" "}
            <LinkDetail href={`/admin/users/${kelas.pengajar_id}`}>
              {pengajar?.name || kelas.pengajar_id}
            </LinkDetail>{" "}
          </li>
          {jadwalAktif.length === 0 ? (
            <li>Hari: - | Jam: -</li>
          ) : (
            jadwalAktif.map((item) => (
              <li key={item.jadwal_id}>
                Jadwal: {item.hari} | Jam: {item.jam_mulai} - {item.jam_selesai}
              </li>
            ))
          )}
          <li>
            Status: <StatusBadge value={kelas.status_kelas} />
          </li>
        </ul>
        <ul>
          <li>Kapasitas: {kelas.kapasitas} siswa</li>
          <li>Terisi: {activeMemberships.length} siswa</li>
          <li>Sisa: {kelas.kapasitas - activeMemberships.length} siswa</li>
        </ul>
        <p>
          <Link href={`/admin/absensi/tambah?kelas_id=${kelas.kelas_id}`}>
            Isi Absensi
          </Link>{" "}
          | <Link href={`/admin/kelas/${kelas.kelas_id}/edit`}>Edit</Link> |{" "}
          <Link href={`/admin/kelas/${kelas.kelas_id}/pindah-kelas`}>
            Pindah Kelas
          </Link>{" "}
          |{" "}
          <Link href={`/admin/kelas/${kelas.kelas_id}/tambah-siswa`}>
            Tambah Siswa
          </Link>
        </p>
      </section>

      <section>
        <h2>Statistik</h2>
        <StatistikData
          data={{
            hadir: statistikCounts.hadir,
            sakit: statistikCounts.sakit,
            izin: statistikCounts.izin,
            alfa: statistikCounts.alfa,
            totalSiswa: activeMemberships.length,
            lakiLaki: jumlahLakiLaki,
            perempuan: jumlahPerempuan,
          }}
        />
      </section>

      <section>
        <h2>Daftar Siswa</h2>
        <AbsensiDataSiswa
          data={rekapSiswaKelas}
          showFields={{ kelas: false }}
        />
      </section>

      <section>
        <h2>Riwayat Absensi</h2>
        <AbsensiDataKelas
          data={riwayatAbsensiTerbaru}
          showFields={{
            catatan: false,
            kuotaPengajar: false,
            kelas: false,
            kuotaKelas: false,
            guru: false,
            kuotapengajar: false,
          }}
        />
      </section>
    </main>
  );
}
