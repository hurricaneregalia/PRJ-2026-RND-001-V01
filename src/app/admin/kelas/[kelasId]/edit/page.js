import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import { getKelasById, listKelas, updateKelas } from "@/repositories/kelas-repository";
import { getUserById, listUsers } from "@/repositories/user-repository";
import EntitySelect from "@/components/ui/entity-select";
import { KELAS_STATUSES } from "@/lib/domain-constants";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { requireEnum, requireInteger, requireString } from "@/lib/validation";
import { ConflictError } from "@/lib/data-errors";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { assertCapacity, activeKelasCountForTeacher, readLimitKelas } from "@/lib/capacity";

export const instant = false;

export const metadata = {
  title: "Edit Kelas",
};

export default async function EditKelasPage({ params }) {
  await connection();
  const { kelasId } = await params;
  const kelas = await getKelasById(kelasId);
  const users = await listUsers();
  const allKelas = await listKelas();
  const activeCountByTeacher = new Map();
  allKelas
    .filter((item) => item.status_kelas === "aktif" && item.kelas_id !== kelasId)
    .forEach((item) => {
      activeCountByTeacher.set(
        item.pengajar_id,
        (activeCountByTeacher.get(item.pengajar_id) || 0) + 1,
      );
    });
  const availableTeachers = users.filter((user) => {
    if (user.role !== "Pengajar") {
      return false;
    }

    const limit = Number(user.limit_kelas || 0);
    const active = activeCountByTeacher.get(user.user_id) || 0;
    if (user.user_id === kelas?.pengajar_id) {
      return true;
    }

    return limit > 0 && active < limit;
  });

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

  async function simpanKelas(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["kode_kelas", "nama_kelas", "pengajar_id", "kapasitas", "status_kelas"],
      [],
      "kelas",
    );

    const normalizedKelasId = assertRecordId(kelasId, ID_PREFIXES.kelas, "kelas_id");
    const currentKelas = await getKelasById(normalizedKelasId);

    if (!currentKelas || currentKelas.kelas_id !== normalizedKelasId) {
      notFound();
    }

    const pengajarId = assertRecordId(
      requireString(formData.get("pengajar_id"), "pengajar_id"),
      ID_PREFIXES.users,
      "pengajar_id",
    );
    const pengajar = await getUserById(pengajarId);

    if (
      !pengajar ||
      pengajar.user_id !== pengajarId ||
      pengajar.role !== "Pengajar" ||
      pengajar.account_status !== "active" ||
      pengajar.auth_user_id === pengajar.user_id
    ) {
      notFound();
    }

    const kodeKelas = requireString(formData.get("kode_kelas"), "kode_kelas", {
      maxLength: 50,
    });
    const namaKelas = requireString(formData.get("nama_kelas"), "nama_kelas", {
      maxLength: 200,
    });
    const statusKelas = requireEnum(
      formData.get("status_kelas"),
      "status_kelas",
      KELAS_STATUSES,
    );

    // Kapasitas numeric; tidak ada Number(...||0) silent; tidak boleh di bawah siswa aktif.
    const kapasitas = Number(
      requireInteger(formData.get("kapasitas"), "kapasitas", { min: 0, max: 10000 }),
    );
    const kelasSiswaList = await listKelasSiswaByKelasId(normalizedKelasId);
    const activeMembers = kelasSiswaList.filter(
      (item) => item.status_keanggotaan === "aktif",
    ).length;

    if (kapasitas < activeMembers) {
      throw new ConflictError(
        `kapasitas ${kapasitas} must not be below active members ${activeMembers}`,
        { field: "kapasitas" },
      );
    }

    // teacher quota users.limit_kelas (numeric).
    if (statusKelas === "aktif") {
      const limitKelas = readLimitKelas(pengajar);
      const activeKelasForTeacher = activeKelasCountForTeacher(
        await listKelas(),
        pengajarId,
        normalizedKelasId,
      );
      const willBeActive = currentKelas.status_kelas === "aktif" ? 1 : 0;
      assertCapacity({
        activeCount: activeKelasForTeacher,
        adding: willBeActive ? 0 : 1,
        kapasitas: limitKelas,
        field: "users.limit_kelas",
      });
    }

    await updateKelas(normalizedKelasId, {
      kode_kelas: kodeKelas,
      nama_kelas: namaKelas,
      pengajar_id: pengajarId,
      kapasitas,
      status_kelas: statusKelas,
    });

    await recordAuditUpdate({
      tableName: "kelas",
      recordId: normalizedKelasId,
      userId: adminId,
      before: {
        kode_kelas: currentKelas.kode_kelas,
        nama_kelas: currentKelas.nama_kelas,
        pengajar_id: currentKelas.pengajar_id,
        kapasitas: currentKelas.kapasitas,
        status_kelas: currentKelas.status_kelas,
      },
      after: {
        kode_kelas: kodeKelas,
        nama_kelas: namaKelas,
        pengajar_id: pengajarId,
        kapasitas,
        status_kelas: statusKelas,
      },
      note: "Perubahan kelas dari halaman admin",
    });

    revalidatePath("/admin/kelas");
    revalidatePath(`/admin/kelas/${kelasId}`);
    redirect(`/admin/kelas/${kelasId}`);
  }

  return (
    <main>
      <header>
        <h1>Edit Kelas</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/kelas">Manajemen Kelas</Link> / Edit
        </p>
      </header>

      <form action={simpanKelas}>
        <section>
          <p>
            <label htmlFor="kode_kelas">Kode Kelas (wajib)</label>
            <br />
            <input
              id="kode_kelas"
              name="kode_kelas"
              type="text"
              defaultValue={kelas.kode_kelas}
              required
            />
          </p>
          <p>
            <label htmlFor="nama_kelas">Nama Kelas (wajib)</label>
            <br />
            <input
              id="nama_kelas"
              name="nama_kelas"
              type="text"
              defaultValue={kelas.nama_kelas}
              required
            />
          </p>
          <p>
            <label htmlFor="pengajar_id">Pengajar (wajib)</label>
            <br />
            <EntitySelect
              id="pengajar_id"
              name="pengajar_id"
              items={availableTeachers}
              value={kelas.pengajar_id}
              required
              placeholder="Pilih pengajar"
              valueKey="user_id"
              formatLabel={(teacher) => {
                const active = activeCountByTeacher.get(teacher.user_id) || 0;
                const limit = Number(teacher.limit_kelas || 0);
                const available = limit - active;
                return `${teacher.name} Tersedia ${available} Kelas`;
              }}
            />
          </p>
          <p>
            <label htmlFor="kapasitas">Kapasitas</label>
            <br />
            <input
              id="kapasitas"
              name="kapasitas"
              type="number"
              min="0"
              defaultValue={kelas.kapasitas}
            />
          </p>
          <p>
            <label htmlFor="status_kelas">Status Kelas</label>
            <br />
            <select
              id="status_kelas"
              name="status_kelas"
              defaultValue={kelas.status_kelas}
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </p>
        </section>

        <p>
          <button type="submit">Simpan Perubahan</button>
        </p>
      </form>
    </main>
  );
}
