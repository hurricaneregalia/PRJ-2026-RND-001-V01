import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { getKelasById, listKelas } from "@/repositories/kelas-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import EntitySelect from "@/components/ui/entity-select";
import { getJadwalById, updateJadwal, listJadwal } from "@/repositories/jadwal-repository";
import { HARI, JADWAL_STATUSES } from "@/lib/domain-constants";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import { revalidatePath } from "next/cache";
import { getUserById } from "@/repositories/user-repository";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, requireEnum, requireString, requireTime } from "@/lib/validation";
import { ValidationError, ConflictError } from "@/lib/data-errors";

export const instant = false;

export const metadata = {
  title: "Edit Jadwal",
};

export default async function EditJadwalPage({ params }) {
  await connection();
  const { jadwalId } = await params;
  const jadwal = await getJadwalById(jadwalId);
  const kelas = await listKelas();
  const activeCountByKelas = new Map();
  (await listKelasSiswa())
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(item.kelas_id, (activeCountByKelas.get(item.kelas_id) || 0) + 1);
    });

  if (!jadwal) {
    return (
      <main>
        <h1>Jadwal tidak ditemukan</h1>
        <p>
          <Link href="/admin/jadwal">Kembali ke Manajemen Jadwal</Link>
        </p>
      </main>
    );
  }

  async function simpanJadwal(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["kelas_id", "hari", "jam_mulai", "jam_selesai", "ruangan", "status_jadwal"],
      [],
      "jadwal",
    );

    const normalizedJadwalId = assertRecordId(jadwalId, ID_PREFIXES.jadwal, "jadwal_id");
    const kelasId = assertRecordId(
      requireString(formData.get("kelas_id"), "kelas_id"),
      ID_PREFIXES.kelas,
      "kelas_id",
    );
    const before = await getJadwalById(normalizedJadwalId);

    if (!before || before.jadwal_id !== normalizedJadwalId) {
      notFound();
    }

    const kelas = await getKelasById(kelasId);

    if (!kelas || kelas.kelas_id !== kelasId || kelas.status_kelas !== "aktif") {
      notFound();
    }

    // Aturan aplikasi: satu kelas satu jadwal. Jangan anggap jadwal ini sendiri duplikasi.
    // Ambil ulang data jadwal terbaru; jangan percaya render halaman.
    const currentJadwal = await listJadwal();
    const kelasSudahPunyaJadwal = currentJadwal.some(
      (item) => item.kelas_id === kelasId && item.jadwal_id !== normalizedJadwalId,
    );

    if (kelasSudahPunyaJadwal) {
      throw new ConflictError("kelas sudah mempunyai jadwal", {
        field: "kelas_id",
      });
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

    const hari = requireEnum(formData.get("hari"), "hari", HARI);
    const jamMulai = requireTime(formData.get("jam_mulai"), "jam_mulai");
    const jamSelesai = requireTime(formData.get("jam_selesai"), "jam_selesai");

    if (jamMulai >= jamSelesai) {
      throw new ValidationError("jam_selesai must be after jam_mulai", {
        field: "jam_selesai",
      });
    }

    const ruangan = optionalString(formData.get("ruangan"), "ruangan", { maxLength: 100 });
    const statusJadwal = requireEnum(
      formData.get("status_jadwal"),
      "status_jadwal",
      JADWAL_STATUSES,
    );

    const after = await updateJadwal(normalizedJadwalId, {
      kelas_id: kelasId,
      hari,
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      ruangan,
      status_jadwal: statusJadwal,
    });

    await recordAuditUpdate({
      tableName: "jadwal",
      recordId: jadwalId,
      userId: adminId,
      before,
      after,
      note: "Perubahan jadwal dari halaman admin",
    });

    revalidatePath("/admin/jadwal");
    revalidatePath(`/admin/jadwal/${jadwalId}`);
    redirect("/admin/jadwal");
  }

  return (
    <main>
      <header>
        <h1>Edit Jadwal</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/jadwal">Manajemen Jadwal</Link> / Edit Jadwal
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
              items={kelas}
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
