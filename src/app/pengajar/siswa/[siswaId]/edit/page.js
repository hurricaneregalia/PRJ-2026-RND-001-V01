import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";
import { getSiswaById, updateSiswa } from "@/repositories/siswa-repository";
import { findActiveKelasSiswaBySiswaId } from "@/repositories/kelas-siswa-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import { getKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Edit Data Siswa",
};

export default async function EditSiswaPengajarPage({ params }) {
  await connection();
  const user = await (async () => {
    const session = await auth();
    const currentUser = session?.user;

    if (
      !currentUser ||
      currentUser.bootstrapPending ||
      currentUser.accountStatus !== "active" ||
      currentUser.role !== "Pengajar"
    ) {
      redirect("/login");
    }

    return currentUser;
  })();

  const { siswaId } = await params;
  const siswa = await getSiswaById(siswaId);

  if (!siswa) {
    return (
      <main>
        <h1>Siswa tidak ditemukan</h1>
        <p>
          <Link href="/pengajar/siswa">Kembali ke Manajemen Siswa</Link>
        </p>
      </main>
    );
  }

  const membership = await findActiveKelasSiswaBySiswaId(siswaId);
  const kelasResult = membership
    ? await getKelasForPengajar(user.id, membership.kelas_id)
    : { status: "not_found" };

  if (!membership || kelasResult.status !== "ok") {
    redirect("/pengajar");
  }

  const kelas = await getKelasById(membership.kelas_id);

  async function simpanSiswa(formData) {
    "use server";

    const session = await auth();
    const currentUser = session?.user;

    if (
      !currentUser ||
      currentUser.bootstrapPending ||
      currentUser.accountStatus !== "active" ||
      currentUser.role !== "Pengajar"
    ) {
      redirect("/login");
    }

    const membershipCheck = await findActiveKelasSiswaBySiswaId(siswaId);
    const access = membershipCheck
      ? await getKelasForPengajar(currentUser.id, membershipCheck.kelas_id)
      : { status: "not_found" };

    if (!membershipCheck || access.status !== "ok") {
      redirect("/pengajar");
    }

    const before = await getSiswaById(siswaId);
    const after = await updateSiswa(siswaId, {
      nama: formData.get("nama"),
      nis: formData.get("nis"),
      jenis_kelamin: formData.get("jenis_kelamin"),
      tanggal_lahir: formData.get("tanggal_lahir") || "",
      alamat: formData.get("alamat") || "",
      no_hp: formData.get("no_hp") || "",
    });

    await recordAuditUpdate({
      tableName: "siswa",
      recordId: siswaId,
      userId: currentUser.id || "",
      before,
      after,
      note: "Perubahan siswa dari halaman pengajar",
    });

    redirect(`/pengajar/siswa/${siswaId}`);
  }

  return (
    <main>
      <header>
        <h1>Edit Data Siswa</h1>
        <p>Perbarui informasi siswa.</p>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/kelas">Kelas Saya</Link> /{" "}
          <Link href={`/pengajar/siswa/${siswaId}`}>Detail Siswa</Link> / Edit
          Siswa
        </p>
      </header>

      <form action={simpanSiswa}>
        <section>
          <p>
            <label htmlFor="nama">Nama lengkap </label>
            <br />
            <input
              id="nama"
              name="nama"
              type="text"
              defaultValue={siswa.nama}
              required
            />
          </p>
          <p>
            <label htmlFor="nis">NIS </label>
            <br />
            <input
              id="nis"
              name="nis"
              type="text"
              defaultValue={siswa.nis}
              required
            />
          </p>
          <p>
            <label htmlFor="jenis_kelamin">Jenis Kelamin</label>
            <br />
            <select
              id="jenis_kelamin"
              name="jenis_kelamin"
              defaultValue={siswa.jenis_kelamin}
            >
              <option value="">Pilih</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </p>
          <p>
            <label htmlFor="tanggal_lahir">Tanggal Lahir</label>
            <br />
            <input
              id="tanggal_lahir"
              name="tanggal_lahir"
              type="date"
              defaultValue={siswa.tanggal_lahir}
            />
          </p>
          <p>
            <label htmlFor="alamat">Alamat</label>
            <br />
            <textarea id="alamat" name="alamat" defaultValue={siswa.alamat} />
          </p>
          <p>
            <label htmlFor="no_hp">Nomor HP</label>
            <br />
            <input
              id="no_hp"
              name="no_hp"
              type="tel"
              defaultValue={siswa.no_hp}
            />
          </p>
        </section>

        <p>
          <Link href={`/pengajar/siswa/${siswaId}`}>Batal</Link>{" "}
          <button type="submit">Simpan Perubahan</button>
        </p>
      </form>
    </main>
  );
}
