import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { randomUUID } from "node:crypto";

import { auth } from "@/auth";

import { simpanEditAbsensiPengajar } from "@/app/pengajar/kelas/[kelasId]/absensi/[absensiId]/edit/actions";

import FormatDate from "@/components/ui/format-date";

import { ABSENSI_STATUSES, KEHADIRAN_STATUSES } from "@/lib/domain-constants";
import { nowTimestamp } from "@/lib/date-time";

import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";

import {
  getAbsensiForPengajar,
  getKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Edit Absensi",
};

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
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

export default async function EditAbsensiPengajarPage({ params }) {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;
  const { kelasId, absensiId } = await params;

  // kelas_id dari URL tidak dipercaya; validasi kelas + kepemilikan di server.
  const kelasResult = await getKelasForPengajar(pengajarId, kelasId, {
    requireActive: true,
  });

  if (kelasResult.status !== "ok" || !kelasResult.data) {
    notFound();
  }

  const kelas = kelasResult.data;

  if (kelas.kelas_id !== kelasId || kelas.pengajar_id !== pengajarId) {
    notFound();
  }

  // absensi_id dari URL tidak dipercaya; absensi harus cocok dengan kelas yang divalidasi.
  const absensiResult = await getAbsensiForPengajar(
    pengajarId,
    kelas.kelas_id,
    absensiId,
  );

  if (absensiResult.status !== "ok" || !absensiResult.data) {
    notFound();
  }

  const absensi = absensiResult.data;

  if (
    absensi.absensi_id !== absensiId ||
    absensi.kelas_id !== kelasId ||
    absensi.kelas_id !== kelas.kelas_id ||
    absensi.status_absensi !== ABSENSI_STATUSES[0]
  ) {
    notFound();
  }

  // Semua query lanjutan memakai kelas.kelas_id terverifikasi; tidak ada data kelas lain.
  const [detailRaw, memberships, siswa] = await Promise.all([
    listAbsensiDetailByAbsensiId(absensi.absensi_id),
    listKelasSiswaByKelasId(kelas.kelas_id),
    listSiswa(),
  ]);

  // Hanya anggota aktif kelas ini melalui kelas_siswa + siswa actual; no trusted client list.
  const activeSiswaIds = new Set(
    memberships
      .filter(
        (item) =>
          item.kelas_id === kelas.kelas_id &&
          item.status_keanggotaan === "aktif",
      )
      .map((item) => item.siswa_id),
  );

  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));

  // Detail absensi difilter server-side: hanya siswa terdaftar aktif kelas Pengajar.
  const siswaList = detailRaw
    .filter((item) => item.absensi_id === absensi.absensi_id)
    .filter((item) => activeSiswaIds.has(item.siswa_id))
    .map((item) => ({
      detail: item,
      siswa: siswaById.get(item.siswa_id),
    }))
    .filter(
      (item) => item.siswa && item.siswa.status === "aktif",
    );

  // Urutkan siswa berdasarkan nama alfabetis A-Z (sama seperti komponen Admin).
  const sortedSiswa = [...siswaList].sort((a, b) => {
    const namaA = a.siswa?.nama || "";
    const namaB = b.siswa?.nama || "";

    return namaA.localeCompare(namaB, "id", { sensitivity: "base" });
  });

  // Idempotensi batch existing: operationId UUID + operationTimestamp server.
  const operationId = randomUUID();
  const operationTimestamp = nowTimestamp();

  return (
    <main>
      <header>
        <h1>Edit Absensi</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Manajemen Kelas</Link> /{" "}
          <Link href={`/pengajar/kelas/${kelas.kelas_id}`}>
            Kelas {kelas.nama_kelas}
          </Link>{" "}
          / Edit Absensi
        </p>
      </header>

      <section>
        <h2>Absensi Kelas: {kelas.nama_kelas || absensi.kelas_id}</h2>
        <p>
          Tanggal Absensi: <FormatDate tanggal={absensi.tanggal} />
        </p>
        <p>
          Waktu: {absensi.jam_mulai} - {absensi.jam_selesai}
        </p>

        <form
          action={simpanEditAbsensiPengajar.bind(
            null,
            kelas.kelas_id,
            absensi.absensi_id,
          )}
        >
          <input type="hidden" name="operationId" value={operationId} />
          <input
            type="hidden"
            name="operationTimestamp"
            value={operationTimestamp}
          />
          <input type="hidden" name="auditIds" value="{}" />

          <p>
            <label htmlFor="topik">Topik</label>
            <br />
            <input
              id="topik"
              name="topik"
              type="text"
              maxLength={500}
              defaultValue={absensi.topik || ""}
            />
          </p>

          <section>
            <h2>Kehadiran Siswa</h2>
            {sortedSiswa.length === 0 ? (
              <p>Belum ada data kehadiran siswa.</p>
            ) : (
              <ol>
                {sortedSiswa.map(({ detail: item, siswa }) => {
                  const detailId = item.absensi_detail_id;

                  return (
                    <li key={detailId}>
                      <input
                        type="hidden"
                        name="absensiDetailId"
                        value={detailId}
                      />
                      <p>
                        {" "}
                        {siswa?.nama || item.siswa_id} | {siswa?.nis || "-"}
                      </p>
                      {KEHADIRAN_STATUSES.map((status) => (
                        <label key={status}>
                          <input
                            type="radio"
                            name={`status_${detailId}`}
                            value={status}
                            required
                            defaultChecked={item.status_kehadiran === status}
                          />{" "}
                          {STATUS_LABELS[status] || status}{" "}
                        </label>
                      ))}
                      <input
                        type="text"
                        name={`catatan_${detailId}`}
                        placeholder="Catatan (opsional)"
                        maxLength={500}
                        defaultValue={item.catatan || ""}
                      />
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <p>
            <button type="submit">Simpan</button>
          </p>
        </form>
      </section>
    </main>
  );
}
