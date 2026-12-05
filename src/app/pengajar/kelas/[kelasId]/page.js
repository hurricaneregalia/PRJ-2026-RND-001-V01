import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AbsensiDataKelas from "@/components/ui/absensi-data-kelas";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import LinkDetail from "@/components/ui/link-detail";
import StatistikData from "@/components/ui/statistik-data";
import StatusBadge from "@/components/ui/status-badge";
import { listAbsensiByKelasId } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listJadwalByKelasId } from "@/repositories/jadwal-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import { getKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Detail Kelas",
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

  if (user.role !== "Pengajar" || !user.id) {
    redirect("/login");
  }

  return user;
}

export default async function DetailKelasPengajarPage({ params }) {
  await connection();
  const sessionUser = await requirePengajar();
  const { kelasId } = await params;

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;

  // Ownership diverifikasi server sebelum query data kelas/siswa/jadwal/absensi.
  const kelasResult = await getKelasForPengajar(pengajarId, kelasId);

  if (kelasResult.status !== "ok" || !kelasResult.data) {
    notFound();
  }

  const kelas = kelasResult.data;

  // Verifikasi eksplisit + kelas yang sama dengan kelasId.
  if (kelas.kelas_id !== kelasId || kelas.pengajar_id !== pengajarId) {
    notFound();
  }

  // Semua query lanjutan memakai kelas.kelas_id terverifikasi; Pengajar dari kelas.
  const pengajar = await getUserById(kelas.pengajar_id);
  const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);

  // Membership hanya kelas ini + aktif; dedup siswa tanpa sumber duplikat.
  const activeMembershipBySiswa = new Map();
  for (const item of memberships) {
    if (
      item.kelas_id === kelas.kelas_id &&
      item.status_keanggotaan === "aktif" &&
      !activeMembershipBySiswa.has(item.siswa_id)
    ) {
      activeMembershipBySiswa.set(item.siswa_id, item);
    }
  }
  const activeMemberships = [...activeMembershipBySiswa.values()];

  const jadwal = await listJadwalByKelasId(kelas.kelas_id);
  const jadwalAktif = jadwal
    .filter(
      (item) =>
        item.kelas_id === kelas.kelas_id && item.status_jadwal === "aktif",
    )
    .slice();
  const absensiKelas = await listAbsensiByKelasId(kelas.kelas_id);

  // Satu pemanggilan detail per absensi kelas; dipakai semua statistik/riwayat.
  const detailLists = await Promise.all(
    absensiKelas.map((item) => listAbsensiDetailByAbsensiId(item.absensi_id)),
  );
  const allDetail = detailLists.flat();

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

  const absensiKelasData = absensiKelas.map((item, index) => {
    const details = detailLists[index] || [];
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
      kuotaPengajar: 0,
      catatan: item.topik || "-",
      siswa: details.length,
      hadir: counts.hadir,
      sakit: counts.sakit,
      izin: counts.izin,
      alfa: counts.alfa,
    };
  });

  const riwayatAbsensiTerbaru = absensiKelasData
    .toSorted((a, b) => {
      const timeA = Date.parse(a.tanggal);
      const timeB = Date.parse(b.tanggal);

      return (
        (Number.isFinite(timeB) ? timeB : 0) -
        (Number.isFinite(timeA) ? timeA : 0)
      );
    })
    .slice(0, 10);

  // `listSiswa` hanya dipakai sebagai peta referensi; output hanya active kelas ini.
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
  const finalDetail = absensiKelas.flatMap((item, index) =>
    finalAbsensiIds.has(item.absensi_id) ? detailLists[index] || [] : [],
  );

  const statusTerakhirBySiswa = new Map();
  absensiKelas.forEach((item, index) => {
    if (!finalAbsensiIds.has(item.absensi_id)) {
      return;
    }

    const createdAt = item.created_at || "";

    (detailLists[index] || []).forEach((detail) => {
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
      statusTerakhir: statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
    };
  });

  return (
    <main>
      <header>
        <h1>Detail Kelas</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Manajemen Kelas</Link> / Detail
        </p>
      </header>

      <section>
        <h2>Kelas {kelas.nama_kelas}</h2>
        <ul>
          <li>Kode kelas: {kelas.kode_kelas}</li>
          <li>
            Pengajar:{" "}
            <LinkDetail href="/pengajar/profil">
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
          <Link href={`/pengajar/absensi/tambah?kelas_id=${kelas.kelas_id}`}>
            Isi Absensi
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
          role="pengajar"
          data={rekapSiswaKelas}
          showFields={{ kelas: false, pengajar: false }}
        />
      </section>

      <section>
        <h2>Riwayat Absensi</h2>
        <AbsensiDataKelas
          role="pengajar"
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
