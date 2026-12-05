import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import BackButton from "@/components/ui/back-button";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";
import StatusBadge from "@/components/ui/status-badge";
import { getKelasById } from "@/repositories/kelas-repository";
import {
  createKelasSiswa,
  listKelasSiswa,
} from "@/repositories/kelas-siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { ValidationError, ConflictError } from "@/lib/data-errors";
import { listSiswa } from "@/repositories/siswa-repository";
import { todayDate } from "@/lib/date-time";

export const instant = false;

export const metadata = {
  title: "Tambah Siswa ke Kelas",
};

export default async function TambahSiswaKelasPage({ params }) {
  await connection();
  const { kelasId } = await params;
  const kelas = await getKelasById(kelasId);

  if (!kelas) {
    return (
      <main>
        <h1>Kelas tidak ditemukan</h1>
        <p>
          <Link href="/admin/kelas">Kembali ke Manajemen Kelas</Link>
        </p>
      </main>
    );
  }

  const pengajar = await getUserById(kelas.pengajar_id);
  const siswa = await listSiswa();
  const memberships = await listKelasSiswa();
  const activeSiswaIds = new Set(
    memberships
      .filter((item) => item.status_keanggotaan === "aktif")
      .map((item) => item.siswa_id),
  );
  const jumlahTerisi = memberships.filter(
    (item) => item.kelas_id === kelas.kelas_id && item.status_keanggotaan === "aktif",
  ).length;
  const kapasitas = Number(kelas.kapasitas || 0);
  const kapasitasPenuh = jumlahTerisi >= kapasitas;
  const kelasAktif = kelas.status_kelas === "aktif";
  const bisaMenambah = kelasAktif && !kapasitasPenuh;
  const siswaTersedia = siswa.filter(
    (item) => item.status === "aktif" && !activeSiswaIds.has(item.siswa_id),
  );

  async function simpanSiswa(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(formData, [], ["siswa_"], "kelas_siswa");

    const kelasIdNorm = assertRecordId(kelasId, ID_PREFIXES.kelas, "kelas_id");
    const selectedIds = [...formData.keys()]
      .filter((key) => key.startsWith("siswa_"))
      .map((key) => {
        const value = formData.get(key);

        if (typeof value !== "string" || value.trim() === "") {
          throw new ValidationError("siswa_id is required", { field: key });
        }

        return assertRecordId(value.trim(), ID_PREFIXES.siswa, key);
      });

    if (selectedIds.length === 0) {
      throw new ValidationError("n must be > 0", { field: "n" });
    }

    const uniqueSelectedIds = [...new Set(selectedIds)];

    if (uniqueSelectedIds.length !== selectedIds.length) {
      throw new ConflictError("duplicate siswa_id selected", { field: "siswa_id" });
    }

    // Re-fetch kelas, pengajar, siswa, kelas_siswa; jangan percaya halaman.
    const kelasTujuan = await getKelasById(kelasIdNorm);

    if (!kelasTujuan || kelasTujuan.kelas_id !== kelasIdNorm) {
      notFound();
    }

    if (kelasTujuan.status_kelas !== "aktif") {
      throw new ConflictError("kelas must be active", { field: "kelas_id" });
    }

    const kelasPengajarId = assertRecordId(
      kelasTujuan.pengajar_id,
      ID_PREFIXES.users,
      "kelas.pengajar_id",
    );
    const pengajar = await getUserById(kelasPengajarId);

    if (
      !pengajar ||
      pengajar.user_id !== kelasPengajarId ||
      pengajar.role !== "Pengajar" ||
      pengajar.account_status !== "active" ||
      pengajar.auth_user_id === pengajar.user_id
    ) {
      notFound();
    }

    const semuaMembership = await listKelasSiswa();
    const semuaSiswa = await listSiswa();
    const siswaById = new Map(semuaSiswa.map((item) => [item.siswa_id, item]));
    const activeMemberships = semuaMembership.filter((item) => item.status_keanggotaan === "aktif");
    const terisi = activeMemberships.filter((item) => item.kelas_id === kelasIdNorm).length;
    const kapasitas = kelasTujuan.kapasitas;

    if (!Number.isInteger(kapasitas) || kapasitas < 0) {
      throw new ConflictError("kelas.kapasitas must be an integer >= 0", { field: "kapasitas" });
    }

    const n = uniqueSelectedIds.length;

    if (terisi + n > kapasitas) {
      throw new ConflictError(`terisi + n must be <= kapasitas (${terisi} + ${n} > ${kapasitas})`, {
        field: "kapasitas",
      });
    }

    for (const siswaId of uniqueSelectedIds) {
      const siswa = siswaById.get(siswaId);

      if (!siswa || siswa.siswa_id !== siswaId || siswa.status !== "aktif") {
        notFound();
      }

      const activeForSiswa = activeMemberships.filter((item) => item.siswa_id === siswaId);

      if (activeForSiswa.some((item) => item.kelas_id === kelasIdNorm)) {
        throw new ConflictError("no active same kelas_id", { field: "siswa_id" });
      }

      if (activeForSiswa.length > 0) {
        throw new ConflictError("siswa has conflicting active membership", { field: "siswa_id" });
      }
    }

    for (const siswaId of uniqueSelectedIds) {
      const membership = await createKelasSiswa({
        kelas_id: kelasIdNorm,
        siswa_id: siswaId,
        tanggal_mulai: todayDate(),
        status_keanggotaan: "aktif",
      });

      await recordAuditCreate({
        tableName: "kelas_siswa",
        recordId: membership.kelas_siswa_id,
        userId: adminId,
        after: membership,
        note: "Penambahan siswa ke kelas dari halaman tambah siswa",
      });
    }

    redirect(`/admin/kelas/${kelasIdNorm}`);
  }

  return (
    <main>
      <header>
        <h1>Tambah Siswa ke Kelas {kelas.nama_kelas}</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/kelas">Manajemen Kelas</Link> /{" "}
          <Link href={`/admin/kelas/${kelas.kelas_id}`}>Detail Kelas</Link> / Tambah Siswa
        </p>
        <p>Pengajar: {pengajar?.name || kelas.pengajar_id}</p>
        <p>
          <ClassCapacityLabel
            namaKelas={kelas.nama_kelas}
            terisi={jumlahTerisi}
            kapasitas={kelas.kapasitas}
          />{" "}
          | <StatusBadge value={kelas.status_kelas} />
        </p>
      </header>

      {!kelasAktif ? (
        <p>
          Kelas ini tidak aktif. Penambahan siswa tidak dapat dilakukan. Gunakan{" "}
          <Link href={`/admin/kelas/${kelas.kelas_id}/pindah-kelas`}>Pindah Kelas</Link> untuk
          memindahkan siswa.
        </p>
      ) : kapasitasPenuh ? (
        <p>
          Kapasitas kelas sudah penuh. Penambahan siswa tidak dapat dilakukan. Gunakan{" "}
          <Link href={`/admin/kelas/${kelas.kelas_id}/pindah-kelas`}>Pindah Kelas</Link> untuk
          memindahkan siswa.
        </p>
      ) : null}

      <section>
        <h2>Daftar Siswa Tersedia</h2>
        {siswaTersedia.length === 0 ? (
          <p>Belum ada siswa yang memenuhi syarat untuk ditambahkan.</p>
        ) : (
          <form action={simpanSiswa}>
            <p>Pilih siswa aktif yang akan ditambahkan ke kelas ini.</p>
            <p>{siswaTersedia.length} siswa tersedia</p>
            <ul>
              {siswaTersedia.map((item, index) => (
                <li key={item.siswa_id}>
                  <label>
                    <input
                      type="checkbox"
                      name={`siswa_${item.siswa_id}`}
                      value={item.siswa_id}
                      disabled={!bisaMenambah}
                    />{" "}
                    {index + 1} | {item.nis || "-"} | {item.nama} | {item.jenis_kelamin || "-"}
                  </label>
                </li>
              ))}
            </ul>
            <footer>
              <BackButton btnText="Batal" />
              <button type="submit" disabled={!bisaMenambah}>
                Tambahkan Siswa
              </button>
            </footer>
          </form>
        )}
        {siswaTersedia.length === 0 ? (
          <footer>
            <BackButton btnText="Kembali" />
          </footer>
        ) : null}
      </section>
    </main>
  );
}
