import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";
import { requireActiveAdmin } from "@/lib/admin-auth";
import { getSiswaById } from "@/repositories/siswa-repository";
import { listAbsensiDetailByAbsensiId } from "@/repositories/absensi-detail-repository";
import { getAbsensiById } from "@/repositories/absensi-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { updateAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import { revalidatePath } from "next/cache";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import { KEHADIRAN_STATUSES } from "@/lib/domain-constants";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, requireEnum } from "@/lib/validation";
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

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["status_kehadiran", "catatan"],
      [],
      "absensi_detail",
    );

    const normalizedSiswaId = assertRecordId(siswaId, ID_PREFIXES.siswa, "siswa_id");
    const normalizedAbsensiId = assertRecordId(absensiId, ID_PREFIXES.absensi, "absensi_id");

    const [siswa, absensi, currentDetailList] = await Promise.all([
      getSiswaById(normalizedSiswaId),
      getAbsensiById(normalizedAbsensiId),
      listAbsensiDetailByAbsensiId(normalizedAbsensiId),
    ]);

    if (
      !siswa ||
      siswa.siswa_id !== normalizedSiswaId ||
      siswa.status !== "aktif" ||
      !absensi ||
      absensi.absensi_id !== normalizedAbsensiId ||
      absensi.status_absensi !== "final"
    ) {
      notFound();
    }

    const kelas = await getKelasById(absensi.kelas_id);

    if (!kelas || kelas.status_kelas !== "aktif") {
      notFound();
    }

    assertRecordId(kelas.pengajar_id, ID_PREFIXES.users, "kelas.pengajar_id");
    const pengajar = await getUserById(kelas.pengajar_id);

    if (
      !pengajar ||
      pengajar.user_id !== kelas.pengajar_id ||
      pengajar.role !== "Pengajar" ||
      pengajar.account_status !== "active" ||
      pengajar.auth_user_id === pengajar.user_id
    ) {
      notFound();
    }

    const memberships = await listKelasSiswaByKelasId(kelas.kelas_id);
    const membership = memberships.find(
      (item) =>
        item.kelas_id === kelas.kelas_id &&
        item.siswa_id === normalizedSiswaId &&
        item.status_keanggotaan === "aktif",
    );

    if (!membership) {
      notFound();
    }

    const currentDetail = currentDetailList.find(
      (item) =>
        item.absensi_id === normalizedAbsensiId &&
        item.siswa_id === normalizedSiswaId,
    );

    if (!currentDetail) {
      notFound();
    }

    const absensiDetailId = assertRecordId(
      currentDetail.absensi_detail_id,
      ID_PREFIXES.absensi_detail,
      "absensi_detail_id",
    );
    const before = currentDetail;
    const statusKehadiran = requireEnum(
      formData.get("status_kehadiran"),
      "status_kehadiran",
      KEHADIRAN_STATUSES,
    );
    const catatan = optionalString(formData.get("catatan"), "catatan", {
      maxLength: 500,
    });

    const after = await updateAbsensiDetail(absensiDetailId, {
      status_kehadiran: statusKehadiran,
      catatan,
      updated_by: adminId,
    });
    await recordAuditUpdate({
      tableName: "absensi_detail",
      recordId: absensiDetailId,
      userId: adminId,
      before,
      after,
      note: "Edit individual absensi siswa admin",
    });

    revalidatePath("/admin/absensi");
    revalidatePath(`/admin/siswa/${normalizedSiswaId}`);
    redirect(`/admin/siswa/${normalizedSiswaId}`);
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
