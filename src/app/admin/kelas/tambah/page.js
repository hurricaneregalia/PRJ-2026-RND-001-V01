import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import { createKelas } from "@/repositories/kelas-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { getUserById, listUsers } from "@/repositories/user-repository";
import { KELAS_STATUSES } from "@/lib/domain-constants";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { requireEnum, requireInteger, requireString } from "@/lib/validation";
import { ConflictError } from "@/lib/data-errors";
import { assertCapacity, activeKelasCountForTeacher, readLimitKelas } from "@/lib/capacity";
import EntitySelect from "@/components/ui/entity-select";

export const instant = false;

export const metadata = {
  title: "Tambah Kelas",
};

export default async function TambahKelasPage({ searchParams }) {
  await connection();
  const resolvedSearchParams = await searchParams;
  const users = await listUsers();
  const kelas = await listKelas();
  const activeCountByTeacher = new Map();
  kelas
    .filter((item) => item.status_kelas === "aktif")
    .forEach((item) => {
      activeCountByTeacher.set(item.pengajar_id, (activeCountByTeacher.get(item.pengajar_id) || 0) + 1);
    });
  const availableTeachers = users.filter((user) => {
    if (user.role !== "Pengajar") {
      return false;
    }

    const limit = Number(user.limit_kelas || 0);
    const active = activeCountByTeacher.get(user.user_id) || 0;
    return limit > 0 && active < limit;
  });
  const selectedPengajarId =
    typeof resolvedSearchParams?.user_id === "string" && availableTeachers.some((teacher) => teacher.user_id === resolvedSearchParams.user_id) ? resolvedSearchParams.user_id : "";

  async function simpanKelas(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["kode_kelas", "nama_kelas", "pengajar_id", "kapasitas", "status_kelas"],
      [],
      "kelas",
    );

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
    const statusKelas = formData.has("status_kelas")
      ? requireEnum(formData.get("status_kelas"), "status_kelas", KELAS_STATUSES)
      : "aktif";

    // Kapasitas numeric; tidak ada Number(...||0) silent.
    const kapasitas = Number(
      requireInteger(formData.get("kapasitas"), "kapasitas", { min: 0, max: 10000 }),
    );

    // teacher quota users.limit_kelas (numeric); kelas baru belum dihitung active.
    if (statusKelas === "aktif") {
      const limitKelas = readLimitKelas(pengajar);
      const activeKelasForTeacher = activeKelasCountForTeacher(
        await listKelas(),
        pengajarId,
        undefined,
      );
      assertCapacity({
        activeCount: activeKelasForTeacher,
        adding: 1,
        kapasitas: limitKelas,
        field: "users.limit_kelas",
      });
    }

    await createKelas({
      kode_kelas: kodeKelas,
      nama_kelas: namaKelas,
      pengajar_id: pengajarId,
      kapasitas,
      status_kelas: statusKelas,
    });

    await recordAuditCreate({
      tableName: "kelas",
      recordId: created.kelas_id,
      userId: adminId,
      after: {
        kode_kelas: kodeKelas,
        nama_kelas: namaKelas,
        pengajar_id: pengajarId,
        kapasitas,
        status_kelas: statusKelas,
      },
      note: "Penambahan kelas dari halaman admin",
    });

    revalidatePath("/admin/kelas");
    revalidatePath(`/admin/kelas/${created.kelas_id}`);
    redirect("/admin/kelas");
  }

  return (
    <main>
      <header>
        <h1>Tambah Kelas</h1>
        <p>Masukkan informasi kelas baru.</p>
        <p>
          <Link href="/admin">Dashboard</Link> / <Link href="/admin/kelas">Manajemen Kelas</Link> / Tambah Kelas
        </p>
      </header>

      <form action={simpanKelas}>
        <section>
          <p>
            <label htmlFor="kode_kelas">Kode Kelas (wajib)</label>
            <br />
            <input id="kode_kelas" name="kode_kelas" type="text" required />
          </p>
          <p>
            <label htmlFor="nama_kelas">Nama Kelas (wajib)</label>
            <br />
            <input id="nama_kelas" name="nama_kelas" type="text" required />
          </p>
          <p>
            <label htmlFor="pengajar_id">Pengajar (wajib)</label>
            <br />
            <EntitySelect
              id="pengajar_id"
              name="pengajar_id"
              items={availableTeachers}
              value={selectedPengajarId}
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
            <label htmlFor="kapasitas">Jumlah Siswa Efektif</label>
            <br />
            <input id="kapasitas" name="kapasitas" type="number" min="0" />
          </p>
          <p>
            <label htmlFor="status_kelas">Status Kelas</label>
            <br />
            <select id="status_kelas" name="status_kelas" defaultValue="aktif">
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </p>
        </section>

        <p>
          <button type="submit">Simpan Kelas</button>
        </p>
      </form>
    </main>
  );
}
