import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import {
  getPemantauanById,
  updatePemantauan,
} from "@/repositories/pemantauan-ketidakhadiran-repository";
import { getSiswaById } from "@/repositories/siswa-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { ValidationError } from "@/lib/data-errors";
import { listRiwayatKontakByPemantauanId } from "@/repositories/riwayat-kontak-repository";
import ContactHistoryList from "@/components/ui/contact-history-list";
import { todayDate } from "@/lib/date-time";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import { revalidatePath } from "next/cache";
import FormattedDate from "@/components/ui/formatted-date";

export const instant = false;

export const metadata = {
  title: "Detail Pemantauan",
};

export default async function DetailPemantauanPage({ params }) {
  await connection();
  const { pemantauanId } = await params;
  const pemantauan = await getPemantauanById(pemantauanId);

  if (!pemantauan) {
    return (
      <main>
        <h1>Pemantauan tidak ditemukan</h1>
        <p>
          <Link href="/admin/pemantauan">Kembali ke Pemantauan</Link>
        </p>
      </main>
    );
  }

  const siswa = await getSiswaById(pemantauan.siswa_id);
  const kelas = await getKelasById(pemantauan.kelas_id);
  const riwayat = await listRiwayatKontakByPemantauanId(
    pemantauan.pemantauan_id,
  );
  const riwayatTerurut = [...riwayat].sort((left, right) =>
    String(right.tanggal_kontak).localeCompare(String(left.tanggal_kontak)),
  );

  async function selesaikanPemantauan(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(formData, [], [], "pemantauan");

    const normalizedPemantauanId = assertRecordId(
      pemantauanId,
      ID_PREFIXES.pemantauan_ketidakhadiran,
      "pemantauan_id",
    );
    const before = await getPemantauanById(normalizedPemantauanId);

    if (!before || before.pemantauan_id !== normalizedPemantauanId) {
      notFound();
    }

    if (before.status_pemantauan !== "aktif") {
      notFound();
    }

    const siswaId = assertRecordId(before.siswa_id, ID_PREFIXES.siswa, "siswa_id");
    const kelasId = assertRecordId(before.kelas_id, ID_PREFIXES.kelas, "kelas_id");
    const [siswa, kelas] = await Promise.all([
      getSiswaById(siswaId),
      getKelasById(kelasId),
    ]);

    if (!siswa || siswa.siswa_id !== siswaId || siswa.status !== "aktif") {
      notFound();
    }

    if (!kelas || kelas.kelas_id !== kelasId || kelas.status_kelas !== "aktif") {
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

    const memberships = await listKelasSiswaByKelasId(kelasId);
    const membership = memberships.find(
      (item) =>
        item.kelas_id === kelasId &&
        item.siswa_id === siswaId &&
        item.status_keanggotaan === "aktif",
    );

    if (!membership) {
      notFound();
    }

    assertRecordId(membership.kelas_siswa_id, ID_PREFIXES.kelas_siswa, "kelas_siswa_id");

    const tanggalSelesai = todayDate();

    if (
      before.tanggal_mulai &&
      tanggalSelesai < before.tanggal_mulai
    ) {
      throw new ValidationError("tanggal_selesai must not be before tanggal_mulai", {
        field: "tanggal_selesai",
      });
    }

    const after = await updatePemantauan(normalizedPemantauanId, {
      status_pemantauan: "selesai",
      tanggal_selesai: tanggalSelesai,
    });

    await recordAuditUpdate({
      tableName: "pemantauan_ketidakhadiran",
      recordId: normalizedPemantauanId,
      userId: adminId,
      before,
      after,
      note: "Penyelesaian pemantauan ketidakhadiran",
    });

    revalidatePath("/admin/pemantauan");
    revalidatePath(`/admin/pemantauan/${normalizedPemantauanId}`);
    redirect(`/admin/pemantauan/${normalizedPemantauanId}`);
  }

  return (
    <main>
      <header>
        <h1>Detail Pemantauan</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/pemantauan">Pemantauan Ketidakhadiran</Link> /
          Detail
        </p>
      </header>

      <section>
        <h2>{siswa?.nama || pemantauan.siswa_id}</h2>
        <ul>
          <li>ID: {pemantauan.pemantauan_id}</li>
          <li>NIS: {siswa?.nis || "-"}</li>
          <li>
            Kelas:{" "}
            <Link href={`/admin/kelas/${pemantauan.kelas_id}`}>
              {kelas?.nama_kelas || pemantauan.kelas_id}
            </Link>
          </li>
          <li>
            Tanggal Mulai: <FormattedDate date={pemantauan.tanggal_mulai} />
          </li>
          <li>
            Tanggal Selesai: <FormattedDate date={pemantauan.tanggal_selesai} />
          </li>
        </ul>
        <ul>
          <li>Jumlah Alpa: {pemantauan.jumlah_alpa_terakhir}</li>
          <li>Status: {pemantauan.status_pemantauan}</li>
        </ul>
      </section>

      {pemantauan.status_pemantauan === "aktif" ? (
        <form action={selesaikanPemantauan}>
          <p>
            <button type="submit">Selesaikan Pemantauan</button>
          </p>
        </form>
      ) : null}

      <section>
        <h2>Riwayat Kontak</h2>
        <ContactHistoryList riwayat={riwayatTerurut} />
      </section>
    </main>
  );
}
