import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import StatusBadge from "@/components/ui/status-badge";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import LinkDetail from "@/components/ui/link-detail";
import { getKelasForPengajar } from "@/services/teacher-scope-service";
import { getUserById } from "@/repositories/user-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listJadwalByKelasId } from "@/repositories/jadwal-repository";
import { listAbsensiByKelasId } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listSiswa } from "@/repositories/siswa-repository";

export const metadata = {
  title: "Detail Kelas",
};

export const instant = false;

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

export default async function DetailKelasPengajarPage({ params }) {
  await connection();
  const user = await requirePengajar();
  const { kelasId } = await params;
  const kelasResult = await getKelasForPengajar(user.id, kelasId);

  if (kelasResult.status !== "ok") {
    notFound();
  }

  const kelas = kelasResult.data;
  const pengajar = await getUserById(kelas.pengajar_id);
  const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);
  const activeMemberships = memberships.filter(
    (item) => item.status_keanggotaan === "aktif",
  );
  const jadwal = await listJadwalByKelasId(kelas.kelas_id);
  const jadwalAktif = jadwal.filter((item) => item.status_jadwal === "aktif");
  const absensiKelas = await listAbsensiByKelasId(kelas.kelas_id);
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
  const siswa = await listSiswa();
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));

  const riwayatAbsensi = await listAbsensiByKelasId(kelas.kelas_id);
  const riwayatDetailLists = await Promise.all(
    riwayatAbsensi.map((item) => listAbsensiDetailByAbsensiId(item.absensi_id)),
  );
  const riwayatItems = riwayatAbsensi
    .map((item, index) => {
      const details = riwayatDetailLists[index] || [];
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

  const jumlahSiswa = activeMemberships.length;
  const jumlahLakiLaki = activeMemberships.filter(
    (item) => siswaById.get(item.siswa_id)?.jenis_kelamin === "L",
  ).length;
  const jumlahPerempuan = activeMemberships.filter(
    (item) => siswaById.get(item.siswa_id)?.jenis_kelamin === "P",
  ).length;

  return (
    <main>
      <header>
        <h1>Detail Kelas</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Kelas Saya</Link> / Detail
        </p>
      </header>

      <section>
        <h2>Kelas {kelas.nama_kelas}</h2>
        <ul>
          <li>Kode Kelas: {kelas.kode_kelas}</li>
          <li>
            Pengajar:{" "}
            <LinkDetail href={`/pengajar/profil`}>
              {pengajar?.name || kelas.pengajar_id}
            </LinkDetail>{" "}
          </li>
          <li>
            <ClassCapacityLabel
              namaKelas={kelas.nama_kelas}
              terisi={activeMemberships.length}
              kapasitas={kelas.kapasitas}
            />
          </li>
          {jadwalAktif.length === 0 ? (
            <li>Hari: - | Jam: -</li>
          ) : (
            jadwalAktif.map((item) => (
              <li key={item.jadwal_id}>
                Hari: {item.hari} | Jam: {item.jam_mulai} - {item.jam_selesai}
              </li>
            ))
          )}
          <li>
            Status: <StatusBadge value={kelas.status_kelas} />
          </li>
        </ul>
        <p>
          <Link href={`/pengajar/absensi/tambah?kelas_id=${kelas.kelas_id}`}>
            Isi Absensi
          </Link>
        </p>
      </section>

      <section>
        <h2>Daftar Siswa</h2>
        <p>
          Hadir {jumlahHadir} | Sakit {jumlahSakit} | Izin {jumlahIzin} | Alfa{" "}
          {jumlahAlfa}
        </p>{" "}
        <p>
          Siswa {jumlahSiswa} | Laki-laki {jumlahLakiLaki} | Perempuan{" "}
          {jumlahPerempuan}
        </p>
        {activeMemberships.length === 0 ? (
          <p>Belum ada siswa aktif di kelas ini.</p>
        ) : (
          <ol>
            {[...activeMemberships]
              .sort((a, b) => {
                const namaA = siswaById.get(a.siswa_id)?.nama || "";
                const namaB = siswaById.get(b.siswa_id)?.nama || "";

                return namaA.localeCompare(namaB, "id");
              })
              .map((item) => {
                const siswaItem = siswaById.get(item.siswa_id);
                const detailSiswa = allDetail.filter(
                  (detail) => detail.siswa_id === item.siswa_id,
                );
                const hadir = detailSiswa.filter(
                  (detail) => detail.status_kehadiran === "hadir",
                ).length;
                const sakit = detailSiswa.filter(
                  (detail) => detail.status_kehadiran === "sakit",
                ).length;
                const izin = detailSiswa.filter(
                  (detail) => detail.status_kehadiran === "izin",
                ).length;
                const alfa = detailSiswa.filter(
                  (detail) => detail.status_kehadiran === "alfa",
                ).length;

                return (
                  <li key={item.kelas_siswa_id}>
                    <Link href={`/pengajar/siswa/${siswaItem.siswa_id}`}>
                      {siswaItem?.nama || item.siswa_id}
                    </Link>{" "}
                    |{siswaItem?.nis || "-"}| Jenis Kelamin:{" "}
                    {siswaItem?.jenis_kelamin || "-"} | Mulai:{" "}
                    {item.tanggal_mulai} | Hadir {hadir} | Sakit {sakit} | Izin{" "}
                    {izin} | Alfa {alfa}
                  </li>
                );
              })}
          </ol>
        )}
      </section>
      <section>
        <h2>Riwayat Absensi</h2>
        {riwayatItems.length === 0 ? (
          <p>Belum ada riwayat absensi.</p>
        ) : (
          <ol>
            {riwayatItems.map((item) => (
              <li key={item.absensi.absensi_id}>
                {item.absensi.tanggal} | {item.absensi.jam_mulai || "-"}–
                {item.absensi.jam_selesai || "-"} | {item.absensi.topik || "-"}{" "}
                | {item.absensi.status_absensi} | Siswa: {item.jumlahSiswa} |
                Hadir: {item.hadir} | Izin: {item.izin} | Sakit: {item.sakit} |
                Alpa: {item.alfa} |{" "}
                <Link href={`/pengajar/absensi/${item.absensi.absensi_id}`}>
                  Detail
                </Link>{" "}
                |{" "}
                <Link
                  href={`/pengajar/kelas/${kelas.kelas_id}/absensi/${item.absensi.absensi_id}/edit`}
                >
                  Edit
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
