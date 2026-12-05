import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import StatusBadge from "@/components/ui/status-badge";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import StatistikData from "@/components/ui/statistik-data";
import FormattedDate from "@/components/ui/formatted-date";

import { ValidationError } from "@/lib/data-errors";

import { getAbsensiById } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";

import { getKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Detail Absensi",
};

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (
    !user ||
    !user.id ||
    user.bootstrapPending ||
    user.accountStatus !== "active"
  ) {
    redirect("/login");
  }

  // Admin/non-pengajar tidak boleh memakai halaman Pengajar.
  if (user.role === "Admin") {
    redirect("/admin");
  }

  if (user.role !== "Pengajar") {
    redirect("/login");
  }

  return user;
}

async function findAbsensiOrNull(absensiId) {
  try {
    return await getAbsensiById(absensiId);
  } catch (error) {
    // Hanya ID tidak valid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

export default async function DetailAbsensiPengajarPage({ params }) {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;
  const { absensiId } = await params;

  // absensiId dari URL tidak dipercaya; absensi hanya boleh milik kelas Pengajar login.
  const absensi = await findAbsensiOrNull(absensiId);

  if (!absensi || absensi.absensi_id !== absensiId) {
    notFound();
  }

  // Kelas harus ditemukan dan dimiliki Pengajar login (bukan hanya disaring client).
  const kelasResult = await getKelasForPengajar(pengajarId, absensi.kelas_id);

  if (kelasResult.status !== "ok" || !kelasResult.data) {
    notFound();
  }

  const kelas = kelasResult.data;

  if (kelas.kelas_id !== absensi.kelas_id || kelas.pengajar_id !== pengajarId) {
    notFound();
  }

  // Semua query lanjutan memakai kelas.kelas_id terverifikasi; tidak ada data kelas lain.
  const [detailRaw, memberships, siswa, pencatat, pengajar] = await Promise.all(
    [
      listAbsensiDetailByAbsensiId(absensi.absensi_id),
      listKelasSiswaByKelasId(kelas.kelas_id),
      listSiswa(),
      absensi.created_by
        ? getUserById(absensi.created_by)
        : Promise.resolve(null),
      getUserById(kelas.pengajar_id),
    ],
  );

  // Hanya anggota aktif kelas ini + kelas_id sama; dedup siswa.
  const activeSiswaIds = new Set(
    memberships
      .filter(
        (item) =>
          item.kelas_id === kelas.kelas_id &&
          item.status_keanggotaan === "aktif",
      )
      .map((item) => item.siswa_id),
  );

  // detail absensi disaring server-side ke siswa aktif kelas milik Pengajar.
  const detail = detailRaw.filter((item) => activeSiswaIds.has(item.siswa_id));

  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));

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
      kelas_id: kelas.kelas_id,
      kelas: kelas?.nama_kelas || kelas.kelas_id,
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
        <h1>Absensi {kelas?.nama_kelas || kelas.kelas_id}</h1>
        <p>
          {" "}
          <FormattedDate date={absensi.tanggal} />
        </p>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/absensi">Manajemen Absensi</Link> / Detail
          Absensi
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
        <AbsensiDataSiswa
          data={rekapSiswaAbsensi}
          role="pengajar"
          showFields={{ pengajar: false }}
        />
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
