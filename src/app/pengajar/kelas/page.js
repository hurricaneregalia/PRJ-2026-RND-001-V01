import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import DaftarKelas from "@/components/ui/daftar-kelas";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import {
  getKelasIdsForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Data Kelas",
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

export default async function DaftarKelasPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // Identitas pengajar selalu dari session; session.user.id == users.user_id.
  const pengajarId = sessionUser.id;

  const [kelasPengajarResult, ownedKelasIdsResult, membershipsAll, pengajar] =
    await Promise.all([
      listKelasForPengajar(pengajarId, { includeNonaktif: true }),
      getKelasIdsForPengajar(pengajarId),
      listKelasSiswa(),
      getUserById(pengajarId),
    ]);

  const kelasPengajar =
    kelasPengajarResult.status === "ok" ? kelasPengajarResult.data : [];
  // Hanya kelas milik pengajar ini; tidak ada kelas global/pengajar lain.
  const ownedKelasIdSet = new Set(
    ownedKelasIdsResult.status === "ok" ? ownedKelasIdsResult.data : [],
  );

  // Scope kelas + verifikasi ownership berdasarkan kelas.pengajar_id.
  const kelas = kelasPengajar.filter(
    (item) =>
      ownedKelasIdSet.has(item.kelas_id) &&
      String(item.pengajar_id) === String(pengajarId),
  );

  // Membership hanya kelas miliknya + status aktif. Tidak query siswa global.
  const memberships = membershipsAll.filter(
    (item) =>
      ownedKelasIdSet.has(item.kelas_id) && item.status_keanggotaan === "aktif",
  );

  const activeCountByKelas = new Map();
  memberships.forEach((item) => {
    activeCountByKelas.set(
      item.kelas_id,
      (activeCountByKelas.get(item.kelas_id) || 0) + 1,
    );
  });

  // Kelas aktif milik pengajar ini untuk kuota kelas.
  const activeKelasPengajar = kelas.filter(
    (item) => item.status_kelas === "aktif",
  );
  const teacherTerisi = activeKelasPengajar.length;
  const teacherLimit = Number(pengajar?.limit_kelas) || 0;
  const namaPengajar = pengajar?.name || sessionUser.name || "-";

  const kelasData = kelas.map((item) => {
    const terisi = activeCountByKelas.get(item.kelas_id) || 0;
    const kapasitas = Number(item.kapasitas) || 0;

    return {
      kelas_id: item.kelas_id,
      nama_kelas: item.nama_kelas,
      pengajar_id: item.pengajar_id,
      nama_pengajar: namaPengajar,
      kapasitas,
      terisi,
      sisa: kapasitas - terisi,
      status_kelas: item.status_kelas,
      teacherTerisi,
      teacherLimit,
    };
  });

  return (
    <main>
      <header>
        <h1>Data Kelas</h1>
        <p>Kelola kelas bimbingan.</p>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Manajemen Kelas</Link>
        </p>
      </header>

      <section>
        <h2>Daftar Kelas</h2>
        <DaftarKelas
          data={kelasData}
          role="pengajar"
          showFields={{ pengajar: false }}
        />
      </section>
    </main>
  );
}
