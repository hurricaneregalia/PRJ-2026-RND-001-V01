import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";

import { connection } from "next/server";

export const instant = false;

import { auth, signOut } from "@/auth";

import { getUserById } from "@/repositories/user-repository";
import { getInformasiSekolah } from "@/services/sekolah-service";
import AvatarImage from "@/components/ui/avatar-image";

const DEFAULT_LOGO = "/images/logo-sekolah.svg";

export default async function AdminLayout({ children }) {
  await connection();
  const session = await auth();
  const user = session?.user;

  if (
    !user ||
    user.bootstrapPending ||
    user.role !== "Admin" ||
    user.accountStatus !== "active"
  ) {
    redirect("/login");
  }

  const dbUser = user.id ? await getUserById(user.id) : null;
  const sekolah = await getInformasiSekolah();

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <>
      <header>
        <p>
          <Link href="/admin/">
            <Image
              src={sekolah?.logo || DEFAULT_LOGO}
              alt={sekolah?.nama_sekolah || "Logo sekolah"}
              width={40}
              height={40}
              unoptimized
            />{" "}
            {sekolah?.nama_sekolah || "Informasi sekolah belum tersedia."}
          </Link>
        </p>
        <p>{dbUser?.name || user.id}</p>
        <AvatarImage src={dbUser?.photo_url} alt={dbUser?.name || user.id} />
      </header>
      <form action={logout}>
        <button type="submit">Logout</button>
      </form>
      <ul>
        <li>
          <Link href="/admin/">Dashboard</Link>
        </li>{" "}
        <li>
          <Link href="/admin/absensi">Absensi</Link>
        </li>
        <li>
          <Link href="/admin/siswa">Siswa</Link>
        </li>{" "}
        <li>
          <Link href="/admin/pemantauan">Pemantauan</Link>
        </li>
        <li>
          <Link href="/admin/kelas">Kelas</Link>
        </li>
        <li>
          <Link href="/admin/jadwal">Jadwal</Link>
        </li>{" "}
        <li>
          <Link href="/admin/sekolah">Sekolah</Link>
        </li>
        <li>
          <Link href="/admin/profil">Profil</Link>
        </li>
      </ul>
      {children}
      <footer>
        {sekolah?.nama_sekolah || "Informasi sekolah belum tersedia."} |{" "}
        {sekolah?.alamat || "Informasi sekolah belum tersedia."}
      </footer>
    </>
  );
}
