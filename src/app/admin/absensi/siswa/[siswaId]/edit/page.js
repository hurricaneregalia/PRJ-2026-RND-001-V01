import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";
import { getSiswaById } from "@/repositories/siswa-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { getAbsensiById } from "@/repositories/absensi-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { updateAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import FormattedDate from "@/components/ui/formatted-date";

const STATUS_OPTIONS = ["hadir", "sakit", "izin", "alfa"];

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

export const instant = false;

export const metadata = { title: "Edit Absensi Siswa" };

export default async function EditAbsensiSiswaAdminPage({
  params,
  searchParams,
}) {
  await connection();
  const session = await auth();
  const user = session?.user;
  if (
    !user ||
    user.bootstrapPending ||
    user.role !== "Admin" ||
    user.accountStatus !== "active"
  ) {
    redirect("/login");
  }

  const { siswaId } = await params;
  const sp = await searchParams;
  const absensiId = typeof sp?.absensi_id === "string" ? sp.absensi_id : "";
  const siswa = await getSiswaById(siswaId);
  const absensi = absensiId ? await getAbsensiById(absensiId) : null;
  const detailList = absensiId
    ? await listAbsensiDetailByAbsensiId(absensiId)
    : [];
  const detail = detailList.find((item) => item.siswa_id === siswaId);
  const kelas = absensi ? await getKelasById(absensi.kelas_id) : null;

  if (!siswa || !absensi || !detail) {
    return (
      <main>
        <h1>Data tidak ditemukan</h1>
        <p>
          <Link href={`/admin/siswa/${siswaId}`}>Kembali</Link>
        </p>
      </main>
    );
  }

  async function simpan(formData) {
    "use server";
    const before = await (async () => detail)();
    const after = await updateAbsensiDetail(detail.absensi_detail_id, {
      status_kehadiran: formData.get("status_kehadiran"),
      catatan: formData.get("catatan") || "",
    });
    await recordAuditUpdate({
      tableName: "absensi_detail",
      recordId: detail.absensi_detail_id,
      userId: user.id || "",
      before,
      after,
      note: "Edit individual absensi siswa admin",
    });
    redirect(`/admin/siswa/${siswaId}`);
  }

  return (
    <main>
      <header>
        <h1>Edit Absensi {siswa.nama}</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/siswa">Manajemen Siswa</Link> / Edit Absensi Siswa
        </p>
      </header>
      <form action={simpan}>
        <section>
          <ul>
            <li>
              Waktu: <FormattedDate date={absensi.tanggal} />
            </li>
            <li>NIS: {siswa.nis || "-"}</li>
            <li>
              Kelas:{" "}
              <Link href={`/admin/kelas/${kelas?.kelas_id}`}>
                {kelas?.nama_kelas || "-"}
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
              defaultValue={detail.catatan || ""}
            />
          </p>
        </section>
        <p>
          <Link href={`/admin/siswa/${siswaId}`}>Batal</Link>{" "}
          <button type="submit">Simpan</button>
        </p>
      </form>
    </main>
  );
}
