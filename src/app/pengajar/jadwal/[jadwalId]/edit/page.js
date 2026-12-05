import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import EntitySelect from "@/components/ui/entity-select";
import { ValidationError } from "@/lib/data-errors";
import { HARI } from "@/lib/domain-constants";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import {
  getJadwalById,
  updateJadwal,
} from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import {
  getKelasForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Edit Jadwal",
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

  if (user.role !== "Pengajar") {
    notFound();
  }

  // session.user.id == users.user_id; identitas diambil dari session server.
  const currentUser = await getUserById(user.id);

  if (
    !currentUser ||
    currentUser.user_id !== user.id ||
    currentUser.role !== "Pengajar" ||
    currentUser.account_status !== "active"
  ) {
    redirect("/login");
  }

  return { ...user, id: currentUser.user_id };
}

async function findJadwalOrNull(jadwalId) {
  try {
    return await getJadwalById(jadwalId);
  } catch (error) {
    // ID tidak valid -> tidak ditemukan; error Sheets/API lain tidak ditutupi.
    if (error instanceof ValidationError) {
      return null;
    }

    throw error;
  }
}

async function getOwnedKelasOrNotFound(pengajarId, kelasId) {
  const kelasResult = await getKelasForPengajar(pengajarId, kelasId);

  if (
    kelasResult.status !== "ok" ||
    !kelasResult.data ||
    kelasResult.data.kelas_id !== kelasId ||
    kelasResult.data.pengajar_id !== pengajarId
  ) {
    notFound();
  }

  return kelasResult.data;
}

export default async function EditJadwalPengajarPage({ params }) {
  await connection();
  const sessionUser = await requirePengajar();
  const pengajarId = sessionUser.id;
  const { jadwalId: rawJadwalId } = await params;
  const jadwalId =
    typeof rawJadwalId === "string" ? rawJadwalId.trim() : "";

  // jadwal_id dari URL tidak dipercaya; ambil data actual dari repository.
  const jadwal = await findJadwalOrNull(jadwalId);

  if (!jadwal || jadwal.jadwal_id !== jadwalId) {
    notFound();
  }

  // Kelas jadwal harus milik Pengajar login: kelas.pengajar_id === session.user.id.
  const currentKelas = await getOwnedKelasOrNotFound(
    pengajarId,
    jadwal.kelas_id,
  );

  const [kelasResult, kelasSiswa] = await Promise.all([
    listKelasForPengajar(pengajarId, { includeNonaktif: true }),
    listKelasSiswa(),
  ]);

  if (kelasResult.status !== "ok") {
    notFound();
  }

  // Tidak ada kelas milik Pengajar lain di daftar pilihan kelas.
  const ownedKelas = kelasResult.data.filter(
    (item) => item.pengajar_id === pengajarId,
  );
  const ownedKelasIdSet = new Set(ownedKelas.map((item) => item.kelas_id));

  if (!ownedKelasIdSet.has(currentKelas.kelas_id)) {
    notFound();
  }

  // Jumlah siswa aktif hanya dihitung dari kelas milik Pengajar login.
  const activeCountByKelas = new Map();
  kelasSiswa
    .filter(
      (item) =>
        ownedKelasIdSet.has(item.kelas_id) &&
        item.status_keanggotaan === "aktif",
    )
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  async function simpanJadwal(formData) {
    "use server";

    // Server Action tidak mempercayai session, jadwal_id, kelas_id, atau kelas_id client.
    const actionSessionUser = await requirePengajar();
    const actionUserId = actionSessionUser.id;
    const kelasId = String(formData.get("kelas_id") ?? "").trim();

    // Re-fetch jadwal actual; jadwal_id URL tidak dipercaya dan tidak diambil dari form.
    const before = await findJadwalOrNull(jadwalId);

    if (!before || before.jadwal_id !== jadwalId || !kelasId) {
      notFound();
    }

    // Revalidasi kelas asal jadwal sebelum menulis apa pun.
    await getOwnedKelasOrNotFound(actionUserId, before.kelas_id);

    // Revalidasi kelas tujuan; hanya kelas milik Pengajar yang sama boleh dipakai.
    const kelas = await getOwnedKelasOrNotFound(actionUserId, kelasId);

    // Jadwal tidak boleh dipindahkan ke kelas milik Pengajar lain.
    if (kelas.pengajar_id !== actionUserId || kelas.kelas_id !== kelasId) {
      notFound();
    }

    const after = await updateJadwal(before.jadwal_id, {
      kelas_id: kelas.kelas_id,
      hari: formData.get("hari"),
      jam_mulai: formData.get("jam_mulai"),
      jam_selesai: formData.get("jam_selesai"),
      ruangan: formData.get("ruangan") ?? "",
      status_jadwal: formData.get("status_jadwal"),
    });

    await recordAuditUpdate({
      tableName: "jadwal",
      recordId: before.jadwal_id,
      userId: actionUserId,
      before,
      after,
      note: "Perubahan jadwal dari halaman pengajar",
    });

    redirect("/pengajar/jadwal");
  }

  return (
    <main>
      <header>
        <h1>Edit Jadwal</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/jadwal">Manajemen Jadwal</Link> / Edit Jadwal
        </p>
        <p>
          <Link href="/pengajar/jadwal">Kembali ke Manajemen Jadwal</Link>
        </p>
      </header>

      <form action={simpanJadwal}>
        <section>
          <p>
            <label htmlFor="kelas_id">Kelas (wajib)</label>
            <br />
            <EntitySelect
              id="kelas_id"
              name="kelas_id"
              items={ownedKelas}
              value={jadwal.kelas_id}
              required
              placeholder="Pilih kelas"
              labelKey="nama_kelas"
              valueKey="kelas_id"
              formatLabel={(item) => {
                const active = activeCountByKelas.get(item.kelas_id) || 0;
                const available = Number(item.kapasitas || 0) - active;
                return `${item.nama_kelas} Tersedia ${available} Kursi`;
              }}
            />
          </p>
          <p>
            <label htmlFor="hari">Hari (wajib)</label>
            <br />
            <select id="hari" name="hari" defaultValue={jadwal.hari} required>
              {HARI.map((hari) => (
                <option key={hari} value={hari}>
                  {hari}
                </option>
              ))}
            </select>
          </p>
          <p>
            <label htmlFor="jam_mulai">Jam Mulai (wajib)</label>
            <br />
            <input
              id="jam_mulai"
              name="jam_mulai"
              type="time"
              defaultValue={jadwal.jam_mulai}
              required
            />
          </p>
          <p>
            <label htmlFor="jam_selesai">Jam Selesai (wajib)</label>
            <br />
            <input
              id="jam_selesai"
              name="jam_selesai"
              type="time"
              defaultValue={jadwal.jam_selesai}
              required
            />
          </p>
          <p>
            <label htmlFor="ruangan">Ruangan (opsional)</label>
            <br />
            <input
              id="ruangan"
              name="ruangan"
              type="text"
              defaultValue={jadwal.ruangan}
            />
          </p>
          <p>
            <label htmlFor="status_jadwal">Status</label>
            <br />
            <select
              id="status_jadwal"
              name="status_jadwal"
              defaultValue={jadwal.status_jadwal}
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
