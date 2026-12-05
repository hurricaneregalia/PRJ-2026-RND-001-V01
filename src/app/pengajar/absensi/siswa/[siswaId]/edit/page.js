import Link from "next/link";
import { notFound } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import FormattedDate from "@/components/ui/formatted-date";

import { ABSENSI_STATUSES } from "@/lib/domain-constants";
import { ValidationError } from "@/lib/data-errors";

import { simpanAbsensiSiswaPengajar } from "@/app/pengajar/absensi/siswa/[siswaId]/edit/actions";
import { getAbsensiById } from "@/repositories/absensi-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { getSiswaById } from "@/repositories/siswa-repository";

import { getKelasForPengajar } from "@/services/teacher-scope-service";

const STATUS_OPTIONS = ["hadir", "sakit", "izin", "alfa"];

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

export const instant = false;

export const metadata = { title: "Edit Absensi Siswa" };

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (
    !user ||
    typeof user.id !== "string" ||
    user.id.trim() === "" ||
    user.bootstrapPending ||
    user.accountStatus !== "active"
  ) {
    notFound();
  }

  // Hanya role Pengajar aktif boleh memakai halaman Pengajar.
  if (user.role !== "Pengajar") {
    notFound();
  }

  return user;
}

async function findSiswaOrNull(siswaId) {
  try {
    return await getSiswaById(siswaId);
  } catch (error) {
    // ID invalid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

async function findAbsensiOrNull(absensiId) {
  try {
    return await getAbsensiById(absensiId);
  } catch (error) {
    // ID invalid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

export default async function EditAbsensiSiswaPengajarPage({
  params,
  searchParams,
}) {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id.trim();
  const { siswaId: rawSiswaId } = await params;
  const sp = await searchParams;

  const siswaId = typeof rawSiswaId === "string" ? rawSiswaId.trim() : "";
  const absensiId =
    typeof sp?.absensi_id === "string" ? sp.absensi_id.trim() : "";

  // siswaId + absensi_id dari URL tidak dipercaya.
  if (!siswaId || !absensiId) {
    notFound();
  }

  const [siswa, absensi] = await Promise.all([
    findSiswaOrNull(siswaId),
    findAbsensiOrNull(absensiId),
  ]);

  if (
    !siswa ||
    siswa.siswa_id !== siswaId ||
    !absensi ||
    absensi.absensi_id !== absensiId ||
    absensi.status_absensi !== ABSENSI_STATUSES[0]
  ) {
    notFound();
  }

  // Kelas ditemukan dari absensi di server, bukan kelas_id client.
  const kelasResult = await getKelasForPengajar(
    pengajarId,
    absensi.kelas_id,
  );

  if (kelasResult.status !== "ok" || !kelasResult.data) {
    notFound();
  }

  const kelas = kelasResult.data;

  if (
    kelas.kelas_id !== absensi.kelas_id ||
    kelas.pengajar_id !== pengajarId ||
    absensi.kelas_id !== kelas.kelas_id
  ) {
    notFound();
  }

  // Semua query lanjutan memakai kelas.kelas_id terverifikasi.
  const [memberships, detailList] = await Promise.all([
    listKelasSiswaByKelasId(kelas.kelas_id),
    listAbsensiDetailByAbsensiId(absensi.absensi_id),
  ]);

  // Siswa URL harus anggota aktif kelas milik Pengajar login.
  const isActiveMember = memberships.some(
    (item) =>
      item.kelas_id === kelas.kelas_id &&
      item.siswa_id === siswa.siswa_id &&
      item.status_keanggotaan === "aktif",
  );

  if (!isActiveMember) {
    notFound();
  }

  // Hanya satu detail yang cocok absensi + siswa + kelas boleh ditampilkan.
  const detail = detailList.find(
    (item) =>
      item.absensi_id === absensi.absensi_id &&
      item.siswa_id === siswa.siswa_id &&
      kelas.kelas_id === absensi.kelas_id,
  );

  if (!detail) {
    notFound();
  }

  const backHref = `/pengajar/siswa/${encodeURIComponent(siswa.siswa_id)}`;

  return (
    <main>
      <header>
        <h1>Edit Absensi {siswa.nama}</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/siswa">Manajemen Siswa</Link> / Edit Absensi Siswa
        </p>
      </header>
      <form
        action={simpanAbsensiSiswaPengajar.bind(
          null,
          siswa.siswa_id,
          absensi.absensi_id,
        )}
      >
        <section>
          <ul>
            <li>
              Waktu: <FormattedDate date={absensi.tanggal} />
            </li>
            <li>NIS: {siswa.nis || "-"}</li>
            <li>
              Kelas:{" "}
              <Link href={`/pengajar/kelas/${kelas.kelas_id}`}>
                {kelas.nama_kelas || "-"}
              </Link>
            </li>
            <li>Topik: {absensi.topik || "-"}</li>
          </ul>
          <p>
            {STATUS_OPTIONS.map((status) => (
              <label key={status}>
                <input
                  type="radio"
                  name="status_kehadiran"
                  value={status}
                  defaultChecked={status === detail.status_kehadiran}
                  required
                />{" "}
                {STATUS_LABELS[status]}{" "}
              </label>
            ))}
          </p>
          <p>
            <label htmlFor="catatan">Catatan</label>
            <br />
            <input
              id="catatan"
              name="catatan"
              type="text"
              maxLength={500}
              defaultValue={detail.catatan || ""}
            />
          </p>
        </section>
        <p>
          <Link href={backHref}>Batal</Link>{" "}
          <button type="submit">Simpan</button>
        </p>
      </form>
    </main>
  );
}
