import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import FormattedDate from "@/components/ui/formatted-date";
import StatusBadge from "@/components/ui/status-badge";
import StatistikData from "@/components/ui/statistik-data";
import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";

import { ValidationError } from "@/lib/data-errors";

import { getSiswaById } from "@/repositories/siswa-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { getUserById } from "@/repositories/user-repository";

import { listKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Detail Siswa",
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

async function findSiswaOrNull(siswaId) {
  try {
    return await getSiswaById(siswaId);
  } catch (error) {
    // Hanya ID tidak valid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

export default async function DetailSiswaPengajarPage({ params }) {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;
  const { siswaId } = await params;

  // siswaId dari URL tidak dipercaya; siswa harus ditemukan di server.
  const siswa = await findSiswaOrNull(siswaId);

  if (!siswa || siswa.siswa_id !== siswaId) {
    notFound();
  }

  // Satu pembacaan per worksheet; semua pembatasan di server, tidak client filtering.
  const [kelasPengajarResult, membershipsAll, absensiAll, detailAll, pengajar] =
    await Promise.all([
      listKelasForPengajar(pengajarId, { includeNonaktif: true }),
      listKelasSiswa(),
      listAbsensi(),
      listAbsensiDetail(),
      getUserById(pengajarId),
    ]);

  const kelasPengajar =
    kelasPengajarResult.status === "ok" ? kelasPengajarResult.data : [];

  // Hanya kelas milik Pengajar login; kelas Pengajar lain tidak diperlihatkan.
  const ownedKelas = kelasPengajar.filter(
    (item) => item.pengajar_id === pengajarId,
  );
  const ownedKelasIdSet = new Set(ownedKelas.map((item) => item.kelas_id));
  const kelasById = new Map(ownedKelas.map((item) => [item.kelas_id, item]));

  // Siswa harus terdaftar aktif melalui kelas_siswa di minimal satu kelas milik Pengajar.
  const activeMemberships = membershipsAll.filter(
    (item) =>
      item.siswa_id === siswa.siswa_id &&
      item.status_keanggotaan === "aktif" &&
      ownedKelasIdSet.has(item.kelas_id),
  );

  if (activeMemberships.length === 0) {
    notFound();
  }

  // Siswa yang terdaftar di beberapa kelas milik Pengajar yang sama tidak digandakan.
  const scopedKelasForSiswa = [
    ...new Map(
      activeMemberships
        .map((item) => kelasById.get(item.kelas_id))
        .filter(Boolean)
        .map((item) => [item.kelas_id, item]),
    ).values(),
  ];

  // Riwayat hanya absensi kelas milik Pengajar login; kelas Pengajar lain tidak dicampur.
  const scopedAbsensi = absensiAll.filter((item) =>
    ownedKelasIdSet.has(item.kelas_id),
  );
  const scopedAbsensiIds = new Set(
    scopedAbsensi.map((item) => item.absensi_id),
  );
  const finalAbsensiIds = new Set(
    scopedAbsensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );

  // Detail hanya siswa ini + absensi dalam cakupan Pengajar.
  const absensiDetail = detailAll.filter(
    (item) =>
      item.siswa_id === siswa.siswa_id && scopedAbsensiIds.has(item.absensi_id),
  );

  // Rekap kehadiran sama seperti Admin, tetapi hanya final + kelas milik Pengajar.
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

  const statusByAbsensiId = new Map(
    absensiDetail.map((item) => [item.absensi_id, item]),
  );

  // Riwayat + status terakhir dari data yang dapat diakses Pengajar, bukan riwayat global siswa.
  const riwayatAbsensi = scopedAbsensi
    .filter((item) =>
      absensiDetail.some(
        (detailItem) => detailItem.absensi_id === item.absensi_id,
      ),
    )
    .sort((a, b) =>
      String(b.created_at || b.tanggal || "").localeCompare(
        String(a.created_at || a.tanggal || ""),
      ),
    )
    .map((item) => {
      const status = statusByAbsensiId.get(item.absensi_id)?.status_kehadiran;
      const kelasItem = kelasById.get(item.kelas_id);

      return {
        absensi_id: item.absensi_id,
        siswa_id: siswa.siswa_id,
        nama: siswa.nama,
        nis: siswa.nis || "-",
        kelas_id: item.kelas_id,
        kelas: kelasItem?.nama_kelas || "",
        pengajar: pengajar?.name || sessionUser.name || "",
        tanggal: item.created_at || item.tanggal,
        hadir: status === "hadir" ? 1 : 0,
        sakit: status === "sakit" ? 1 : 0,
        izin: status === "izin" ? 1 : 0,
        alfa: status === "alfa" ? 1 : 0,
        statusTerakhir: status || "",
      };
    });

  const pengajarName = pengajar?.name || sessionUser.name || "-";

  return (
    <main>
      <header>
        <h1>Detail Siswa</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/siswa">Manajemen Siswa</Link> / Detail Siswa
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
            {scopedKelasForSiswa.length === 0
              ? "-"
              : scopedKelasForSiswa.map((kelas, index) => (
                  <span key={kelas.kelas_id}>
                    {index > 0 ? ", " : ""}
                    <Link href={`/pengajar/kelas/${kelas.kelas_id}`}>
                      {kelas.nama_kelas || kelas.kelas_id}
                    </Link>
                  </span>
                ))}
          </li>
          <li>Pengajar: {pengajarName}</li>
          <li>
            Status: <StatusBadge value={siswa.status} />
          </li>
        </ul>
        <p>
          <Link
            href={`/pengajar/siswa/${encodeURIComponent(siswa.siswa_id)}/edit`}
          >
            Edit
          </Link>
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
          role="pengajar"
          data={riwayatAbsensi}
          sortBy="tanggal"
          showFields={{
            tanggal: true,
            nama: false,
            nis: false,
            kelas: false,
            pengajar: false,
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
