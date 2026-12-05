import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { getUserById } from "@/repositories/user-repository";

export const instant = false;

export const metadata = {
  title: "Sistem Informasi Bimbingan Belajar",
  description:
    "Platform pengelolaan kegiatan belajar, jadwal, dan kehadiran.",
};

const APP_NAME = "Sistem Informasi Bimbingan Belajar";
const DEFAULT_LOGO = "/images/logo-sekolah.svg";
const KNOWN_ROLES = new Set(["Admin", "Pengajar"]);

export default async function Home() {
  await connection();

  const session = await auth();
  const user = session?.user;
  const sessionUserId = user?.id;

  if (
    session &&
    user &&
    sessionUserId &&
    user.bootstrapPending === false &&
    user.accountStatus === "active" &&
    KNOWN_ROLES.has(user.role)
  ) {
    let dbUser = null;

    try {
      // session.user.id is users.user_id; never use session.user.authUserId.
      dbUser = await getUserById(sessionUserId);
    } catch {
      // Fail closed to the public landing page when account verification fails.
      dbUser = null;
    }

    if (
      dbUser?.account_status === "active" &&
      KNOWN_ROLES.has(dbUser.role) &&
      dbUser.role === user.role
    ) {
      redirect("/dashboard");
    }
  }

  return (
    <main>
      <header>
        <p>
          <Image
            src={DEFAULT_LOGO}
            alt="Logo sekolah"
            width={72}
            height={72}
            unoptimized
          />
        </p>
        <p>{APP_NAME}</p>
        <h1>Kelola pembelajaran dan kehadiran dengan rapi</h1>
        <p>
          Platform pengelolaan kegiatan belajar, jadwal, dan kehadiran untuk
          Admin dan Pengajar.
        </p>
        <p>
          <Link href="/login">Login</Link>
        </p>
        <p>
          <Link href="/sekolah">Informasi Sekolah</Link>
        </p>
      </header>

      <section aria-labelledby="layanan">
        <h2 id="layanan">Layanan dan kegiatan lembaga</h2>
        <ul>
          <li>Manajemen kelas, siswa, Pengajar, dan jadwal belajar.</li>
          <li>Pencatatan kehadiran siswa dan koreksi data absensi.</li>
          <li>Monitoring ketidakhadiran siswa.</li>
          <li>Laporan kehadiran dan aktivitas pembelajaran.</li>
          <li>Informasi sekolah untuk pengguna publik.</li>
        </ul>
      </section>

      <section aria-labelledby="akses">
        <h2 id="akses">Akses aplikasi</h2>
        <p>
          Pengguna aktif dengan role Admin atau Pengajar diarahkan ke dashboard
          setelah login. Informasi sekolah tersedia tanpa login melalui halaman
          informasi sekolah.
        </p>
        <ul>
          <li>
            <Link href="/login">Masuk dengan akun yang diizinkan</Link>
          </li>
          <li>
            <Link href="/sekolah">Lihat informasi sekolah</Link>
          </li>
        </ul>
      </section>

      <footer>
        <p>© 2026 {APP_NAME}</p>
      </footer>
    </main>
  );
}
