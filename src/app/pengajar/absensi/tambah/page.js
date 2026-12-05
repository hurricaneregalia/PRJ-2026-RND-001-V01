import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import EntitySelect from "@/components/ui/entity-select";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";

import { todayDate } from "@/lib/date-time";

import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
import { listJadwalByKelasId } from "@/repositories/jadwal-repository";
import { getSiswaById } from "@/repositories/siswa-repository";

import {
  getKelasForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

import { simpanAbsensi } from "./actions";

const STATUS_OPTIONS = ["hadir", "sakit", "izin", "alfa"];

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

export const instant = false;

export const metadata = {
  title: "Input Absensi",
};

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (!user || !user.id || user.bootstrapPending || user.accountStatus !== "active") {
    redirect("/login");
  }

  // Admin/non-pengajar tidak boleh memakai halaman Pengajar.
  if (user.role === "Admin") {
    redirect("/admin");
  }

  if (user.role !== "Pengajar") {
    redirect("/login");
  }

  return user;
}

function compareName(left, right) {
  return String(left || "").localeCompare(String(right || ""), "id", {
    sensitivity: "base",
  });
}

async function findSiswaOrNull(siswaId) {
  try {
    return await getSiswaById(siswaId);
  } catch {
    return null;
  }
}

export default async function TambahAbsensiPengajarPage({ searchParams }) {
  await connection();
  const sessionUser = await requirePengajar();

  // session.user.id == users.user_id; auth_user_id tidak digunakan.
  const pengajarId = sessionUser.id;
  const params = await searchParams;

  const selectedKelasId =
    typeof params?.kelas_id === "string"
      ? params.kelas_id
      : typeof params?.kelasId === "string"
        ? params.kelasId
        : "";

  // kelas_id query tidak dipercaya; ownership + kelas aktif divalidasi server.
  const kelasListResult = await listKelasForPengajar(pengajarId);
  const ownedActiveKelas = (kelasListResult.status === "ok"
    ? kelasListResult.data
    : []
  )
    .filter(
      (item) =>
        item.pengajar_id === pengajarId && item.status_kelas === "aktif",
    )
    .toSorted((a, b) => compareName(a.nama_kelas, b.nama_kelas));

  // kelas_id absent/invalid/foreign => tidak ada kelas terpilih, tanpa data kelas lain.
  let selectedKelas = null;

  if (selectedKelasId) {
    const kelasResult = await getKelasForPengajar(pengajarId, selectedKelasId, {
      requireActive: true,
    });

    if (
      kelasResult.status === "ok" &&
      kelasResult.data &&
      kelasResult.data.kelas_id === selectedKelasId &&
      kelasResult.data.pengajar_id === pengajarId &&
      kelasResult.data.status_kelas === "aktif" &&
      ownedActiveKelas.some((item) => item.kelas_id === kelasResult.data.kelas_id)
    ) {
      selectedKelas = kelasResult.data;
    }
  }

  // Membership hanya kelas terverifikasi; siswa output hanya anggota aktif + tidak duplikasi.
  let studentsTerurut = [];

  if (selectedKelas) {
    const memberships = await listKelasSiswaByKelasId(selectedKelas.kelas_id);
    const activeSiswaIds = [
      ...new Set(
        memberships
          .filter(
            (item) =>
              item.kelas_id === selectedKelas.kelas_id &&
              item.status_keanggotaan === "aktif",
          )
          .map((item) => item.siswa_id),
      ),
    ];

    const siswaList = await Promise.all(activeSiswaIds.map(findSiswaOrNull));
    studentsTerurut = siswaList
      .filter(Boolean)
      .toSorted((a, b) => compareName(a.nama, b.nama));
  }

  const jadwal = selectedKelas
    ? await listJadwalByKelasId(selectedKelas.kelas_id)
    : [];
  const selectedJadwal = selectedKelas
    ? jadwal.find((item) => item.kelas_id === selectedKelas.kelas_id) || null
    : null;

  return (
    <main>
      <header>
        <h1>Input Absensi</h1>
        <p>Pilih kelas, lalu catat kehadiran siswa.</p>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/absensi">Manajemen Absensi</Link> / Input Absensi
        </p>
      </header>

      <section>
        <h2>Pilih Kelas</h2>
        <form method="get">
          <p>
            <label htmlFor="kelas_id">Kelas</label>
            <br />
            <EntitySelect
              id="kelas_id"
              name="kelas_id"
              items={ownedActiveKelas}
              value={selectedKelasId}
              placeholder="Pilih kelas aktif"
              labelKey="nama_kelas"
              valueKey="kelas_id"
            />
          </p>
          <p>
            <button type="submit">Tampilkan Siswa</button>
          </p>
        </form>
      </section>

      {selectedKelas && studentsTerurut.length === 0 ? (
        <section>
          <h2>Tidak Dapat Mengisi Absensi</h2>
          <p>Belum ada siswa yang masuk kelas {selectedKelas.nama_kelas}.</p>
        </section>
      ) : selectedKelas ? (
        <form action={simpanAbsensi}>
          <input type="hidden" name="kelas_id" value={selectedKelas.kelas_id} />
          <section>
            <h2>Informasi Sesi</h2>
            <p>
              Kelas: {selectedKelas.nama_kelas} ({selectedKelas.kode_kelas})
            </p>
            <p>
              <label htmlFor="tanggal">Tanggal (wajib)</label>
              <br />
              <input
                id="tanggal"
                name="tanggal"
                type="date"
                defaultValue={todayDate()}
                required
              />
            </p>
            <p>
              <label htmlFor="jam_mulai">Jam Mulai</label>
              <br />
              <input
                id="jam_mulai"
                name="jam_mulai"
                type="time"
                defaultValue={selectedJadwal?.jam_mulai || ""}
              />
            </p>
            <p>
              <label htmlFor="jam_selesai">Jam Selesai</label>
              <br />
              <input id="jam_selesai" name="jam_selesai" type="time" />
            </p>
            <p>
              <label htmlFor="topik">Topik</label>
              <br />
              <input id="topik" name="topik" type="text" />
            </p>
          </section>

          <section>
            <h2>Kehadiran Siswa</h2>
            {studentsTerurut.length === 0 ? (
              <p>Belum ada siswa aktif di kelas ini.</p>
            ) : (
              <ol>
                {studentsTerurut.map((student) => (
                  <li key={student.siswa_id}>
                    <p>
                      {student.nama || student.siswa_id} |{" "}
                      {student.nis || "-"}
                    </p>
                    {STATUS_OPTIONS.map((status) => (
                      <label key={status}>
                        <input
                          type="radio"
                          name={`status_${student.siswa_id}`}
                          value={status}
                          defaultChecked={status === "hadir"}
                        />{" "}
                        {STATUS_LABELS[status]}{" "}
                      </label>
                    ))}
                    <input
                      type="text"
                      name={`catatan_${student.siswa_id}`}
                      placeholder="Catatan (opsional)"
                    />
                  </li>
                ))}
              </ol>
            )}
          </section>

          <p>
            <button type="submit">Simpan Absensi</button>
          </p>
        </form>
      ) : (
        <p>Pilih kelas terlebih dahulu untuk menampilkan daftar siswa.</p>
      )}
    </main>
  );
}
