import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AbsensiDataSiswa from "@/components/ui/absensi-data-siswa";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Seluruh Rekap Kehadiran Siswa",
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

  if (user.role === "Admin") {
    redirect("/admin");
  }

  if (user.role !== "Pengajar") {
    redirect("/login");
  }

  return user;
}

export default async function SeluruhAbsensiSiswaPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;

  const [kelasResult, membershipsAll, absensiAll, detailAll, siswaAll] =
    await Promise.all([
      listKelasForPengajar(pengajarId, { includeNonaktif: true }),
      listKelasSiswa(),
      listAbsensi(),
      listAbsensiDetail(),
      listSiswa(),
    ]);

  const kelasPengajar = kelasResult.status === "ok" ? kelasResult.data : [];

  // Kelas hanya milik Pengajar login.
  const kelas = kelasPengajar.filter((item) => item.pengajar_id === pengajarId);
  const ownedKelasIdSet = new Set(kelas.map((item) => item.kelas_id));
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));

  // Siswa hanya anggota aktif kelas milik Pengajar login; tidak ada siswa Pengajar lain.
  const activeMemberships = membershipsAll.filter(
    (item) =>
      ownedKelasIdSet.has(item.kelas_id) && item.status_keanggotaan === "aktif",
  );
  const activeMembershipBySiswa = new Map(
    activeMemberships.map((item) => [item.siswa_id, item]),
  );
  const siswaScopedIds = new Set(activeMembershipBySiswa.keys());

  // Siswa di beberapa kelas milik Pengajar sama hanya satu record (siswa_id unik).
  const siswa = siswaAll.filter((item) => siswaScopedIds.has(item.siswa_id));

  // Absensi + detail hanya dari kelas milik Pengajar login + siswa dalam scope.
  const absensi = absensiAll.filter((item) =>
    ownedKelasIdSet.has(item.kelas_id),
  );
  const scopedAbsensiIdSet = new Set(absensi.map((item) => item.absensi_id));
  const absensiById = new Map(absensi.map((item) => [item.absensi_id, item]));
  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );

  const scopedDetail = detailAll.filter(
    (item) =>
      scopedAbsensiIdSet.has(item.absensi_id) &&
      siswaScopedIds.has(item.siswa_id),
  );
  const rekapBySiswa = new Map();
  const statusTerakhirBySiswa = new Map();

  scopedDetail
    .filter((item) => finalAbsensiIds.has(item.absensi_id))
    .forEach((item) => {
      const current = rekapBySiswa.get(item.siswa_id) || {
        hadir: 0,
        sakit: 0,
        izin: 0,
        alfa: 0,
        tanggal: "",
      };

      if (current[item.status_kehadiran] !== undefined) {
        current[item.status_kehadiran] += 1;
      }

      const tanggalAbsensi = absensiById.get(item.absensi_id)?.tanggal || "";
      if (tanggalAbsensi > current.tanggal) {
        current.tanggal = tanggalAbsensi;
      }
      rekapBySiswa.set(item.siswa_id, current);

      const createdAt = absensiById.get(item.absensi_id)?.created_at || "";
      const latest = statusTerakhirBySiswa.get(item.siswa_id);
      if (!latest || createdAt > latest.createdAt) {
        statusTerakhirBySiswa.set(item.siswa_id, {
          createdAt,
          status: item.status_kehadiran,
          absensi_id: item.absensi_id,
        });
      }
    });

  return (
    <main>
      <header>
        <h1>Seluruh Rekap Kehadiran Siswa</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/absensi">Manajemen Absensi</Link> / Rekap
          Kehadiran Siswa
        </p>
        <p>
          <Link href="/pengajar/absensi">Kembali ke Ringkasan Absensi</Link>
        </p>
      </header>

      <section>
        <AbsensiDataSiswa
          role="pengajar"
          data={siswa.map((item) => {
            const kelasId =
              activeMembershipBySiswa.get(item.siswa_id)?.kelas_id || null;
            const rekap = rekapBySiswa.get(item.siswa_id);

            return {
              siswa_id: item.siswa_id,
              // absensi_id actual dari absensi_detail terakhir siswa ini.
              absensi_id:
                statusTerakhirBySiswa.get(item.siswa_id)?.absensi_id || null,
              nis: item.nis || "-",
              kelas: kelasById.get(kelasId)?.nama_kelas || "-",
              kelas_id: kelasId,
              pengajar: sessionUser.name || "",
              nama: item.nama,
              tanggal: rekap?.tanggal || "",
              hadir: rekap?.hadir || 0,
              sakit: rekap?.sakit || 0,
              izin: rekap?.izin || 0,
              alfa: rekap?.alfa || 0,
              statusTerakhir:
                statusTerakhirBySiswa.get(item.siswa_id)?.status || "",
            };
          })}
          showFields={{ tanggal: true, pengajar: false, edit: true }}
          sortBy="tanggal"
        />
      </section>
    </main>
  );
}
