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
import { getKelasForPengajar } from "@/services/teacher-scope-service";
import { KEHADIRAN_STATUSES } from "@/lib/domain-constants";

export const instant = false;

export const metadata = { title: "Edit Absensi Siswa" };

export default async function EditAbsensiSiswaPengajarPage({ params, searchParams }) {
  await connection();
  const session = await auth();
  const user = session?.user;
  if (!user || user.bootstrapPending || user.accountStatus !== "active" || user.role !== "Pengajar") {
    redirect("/login");
  }

  const { siswaId } = await params;
  const sp = await searchParams;
  const absensiId = typeof sp?.absensi_id === "string" ? sp.absensi_id : "";
  const siswa = await getSiswaById(siswaId);
  const absensi = absensiId ? await getAbsensiById(absensiId) : null;
  const kelasResult = absensi ? await getKelasForPengajar(user.id, absensi.kelas_id) : { status: "not_found" };
  const detailList = absensiId ? await listAbsensiDetailByAbsensiId(absensiId) : [];
  const detail = detailList.find((item) => item.siswa_id === siswaId);
  const kelas = absensi ? await getKelasById(absensi.kelas_id) : null;

  if (!siswa || !absensi || !detail || kelasResult.status !== "ok") {
    redirect("/pengajar");
  }

  async function simpan(formData) {
    "use server";
    const session2 = await auth();
    const user2 = session2?.user;
    if (!user2 || user2.accountStatus !== "active" || user2.role !== "Pengajar") {
      redirect("/login");
    }
    const access = await getKelasForPengajar(user2.id, absensi.kelas_id);
    if (access.status !== "ok") {
      redirect("/pengajar");
    }
    const before = detail;
    const after = await updateAbsensiDetail(detail.absensi_detail_id, {
      status_kehadiran: formData.get("status_kehadiran"),
      catatan: formData.get("catatan") || "",
    });
    await recordAuditUpdate({
      tableName: "absensi_detail",
      recordId: detail.absensi_detail_id,
      userId: user2.id || "",
      before,
      after,
      note: "Edit individual absensi siswa pengajar",
    });
    redirect(`/pengajar/siswa/${siswaId}`);
  }

  return (
    <main>
      <header>
        <h1>Edit Absensi Siswa</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Kelas Saya</Link> /{" "}
          <Link href={`/pengajar/siswa/${siswaId}`}>Detail Siswa</Link> / Edit Absensi Siswa
        </p>
      </header>
      <form action={simpan}>
        <section>
          <p>Nama: {siswa.nama}</p>
          <p>NIS: {siswa.nis || "-"}</p>
          <p>Kelas: {kelas?.nama_kelas || "-"}</p>
          <p>Tanggal: {absensi.tanggal}</p>
          <p>Topik: {absensi.topik || "-"}</p>
          <p>
            <label htmlFor="status_kehadiran">Status Kehadiran</label>
            <br />
            <select id="status_kehadiran" name="status_kehadiran" defaultValue={detail.status_kehadiran}>
              {KEHADIRAN_STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </p>
          <p>
            <label htmlFor="catatan">Catatan</label>
            <br />
            <input id="catatan" name="catatan" type="text" defaultValue={detail.catatan || ""} />
          </p>
        </section>
        <p>
          <Link href={`/pengajar/siswa/${siswaId}`}>Batal</Link>{" "}
          <button type="submit">Simpan</button>
        </p>
      </form>
    </main>
  );
}
