import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import EntitySelect from "@/components/ui/entity-select";
import { HARI } from "@/lib/domain-constants";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { createJadwal, listJadwal } from "@/repositories/jadwal-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import {
  getKelasForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Tambah Jadwal",
};

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (!user || user.bootstrapPending || user.accountStatus !== "active") {
    redirect("/login");
  }

  if (user.role === "Admin") {
    redirect("/admin");
  }

  if (user.role !== "Pengajar" || !user.id) {
    redirect("/login");
  }

  return user;
}

export default async function TambahJadwalPengajarPage({ searchParams }) {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;
  const resolvedSearchParams = await searchParams;

  const [kelasResult, jadwal, kelasSiswa] = await Promise.all([
    listKelasForPengajar(pengajarId),
    listJadwal(),
    listKelasSiswa(),
  ]);

  const kelasPengajar = kelasResult.status === "ok" ? kelasResult.data : [];

  // Hanya kelas aktif milik pengajar login; filter ownership ulang di server.
  const ownedKelas = kelasPengajar.filter(
    (item) =>
      item.pengajar_id === pengajarId && item.status_kelas === "aktif",
  );
  const ownedKelasIdSet = new Set(ownedKelas.map((item) => item.kelas_id));

  // Sama seperti Admin: kelas yang sudah memiliki jadwal tidak dipilih lagi.
  const scheduledKelasIds = new Set(
    jadwal
      .filter((item) => ownedKelasIdSet.has(item.kelas_id))
      .map((item) => item.kelas_id),
  );
  const availableKelas = ownedKelas.filter(
    (item) => !scheduledKelasIds.has(item.kelas_id),
  );

  // Jumlah siswa aktif hanya dihitung dari kelas milik pengajar ini.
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

  const selectedKelasId =
    typeof resolvedSearchParams?.kelas_id === "string"
      ? resolvedSearchParams.kelas_id
      : "";
  const selectedKelas =
    availableKelas.find((item) => item.kelas_id === selectedKelasId) ?? null;

  async function simpanJadwal(formData) {
    "use server";

    // Server Action tidak mempercayai session/kelas dari client.
    const actionSession = await auth();
    const actionUser = actionSession?.user;
    const actionUserId = actionUser?.id || "";

    if (
      !actionUserId ||
      !actionUser ||
      actionUser.bootstrapPending ||
      actionUser.accountStatus !== "active" ||
      actionUser.role !== "Pengajar"
    ) {
      redirect("/login");
    }

    const kelasId = String(formData.get("kelas_id") ?? "").trim();

    // Revalidasi ownership + kelas aktif terhadap database, bukan nilai hidden/client.
    const kelasResult = await getKelasForPengajar(actionUserId, kelasId, {
      requireActive: true,
    });

    if (kelasResult.status !== "ok" || !kelasResult.data) {
      notFound();
    }

    const kelas = kelasResult.data;

    // Verifikasi eksplisit: kelas.pengajar_id === session.user.id.
    if (
      kelas.kelas_id !== kelasId ||
      kelas.pengajar_id !== actionUserId ||
      kelas.status_kelas !== "aktif"
    ) {
      notFound();
    }

    // Validasi field + struktur tetap dilakukan repository jadwal yang sudah ada.
    const created = await createJadwal({
      kelas_id: kelas.kelas_id,
      hari: formData.get("hari"),
      jam_mulai: formData.get("jam_mulai"),
      jam_selesai: formData.get("jam_selesai"),
      ruangan: formData.get("ruangan") ?? "",
      status_jadwal: formData.get("status_jadwal") || "aktif",
    });

    await recordAuditCreate({
      tableName: "jadwal",
      recordId: created.jadwal_id,
      userId: actionUserId,
      after: created,
      note: "Penambahan jadwal dari halaman pengajar",
    });

    redirect("/pengajar/jadwal");
  }

  if (availableKelas.length === 0) {
    return (
      <main>
        <header>
          <h1>Semua kelas sudah memiliki jadwal</h1>
          <p>
            <Link href="/pengajar">Dashboard</Link> /{" "}
            <Link href="/pengajar/jadwal">Manajemen Jadwal</Link> /{" "}
            Tambah Jadwal
          </p>
          <p>
            <Link href="/pengajar/jadwal">Kembali ke Manajemen Jadwal</Link>
          </p>
        </header>
      </main>
    );
  }

  return (
    <main>
      <header>
        <h1>Tambah Jadwal</h1>
        <p>Tambahkan jadwal kegiatan belajar untuk kelas aktif.</p>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/jadwal">Manajemen Jadwal</Link> / Tambah Jadwal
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
              items={availableKelas}
              value={selectedKelas?.kelas_id || selectedKelasId}
              required
              placeholder="Pilih kelas aktif"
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
            <select id="hari" name="hari" required defaultValue="">
              <option value="">Pilih hari</option>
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
            <input id="jam_mulai" name="jam_mulai" type="time" required />
          </p>
          <p>
            <label htmlFor="jam_selesai">Jam Selesai (wajib)</label>
            <br />
            <input id="jam_selesai" name="jam_selesai" type="time" required />
          </p>
          <p>
            <label htmlFor="ruangan">Ruangan (opsional)</label>
            <br />
            <input id="ruangan" name="ruangan" type="text" />
          </p>
          <p>
            <label htmlFor="status_jadwal">Status</label>
            <br />
            <select
              id="status_jadwal"
              name="status_jadwal"
              defaultValue="aktif"
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </p>
        </section>

        <p>
          <button type="submit">Simpan Jadwal</button>
        </p>
      </form>
    </main>
  );
}
