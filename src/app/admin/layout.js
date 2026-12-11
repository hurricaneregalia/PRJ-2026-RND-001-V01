import Link from "next/link";

import Image from "next/image";

import { redirect } from "next/navigation";

import { connection } from "next/server";

export const instant = false;

import { auth, signOut } from "@/auth";

import { getUserById } from "@/repositories/user-repository";

import { getInformasiSekolah } from "@/services/sekolah-service";

import { FaCalendarAlt, FaHome } from "react-icons/fa";
import {
  FaChalkboard,
  FaClipboardCheck,
  FaEye,
  FaSchool,
  FaUser,
  FaUsers,
} from "react-icons/fa6";
import ThemeController from "@/components/ui/theme-controller";
import SidebarMenu from "@/components/ui/sidebar-menu";
import SpeedDials from "@/components/ui/speed-dials";
import ProfilDropdown from "@/components/ui/profil-dropdown";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import ModalGlobals from "@/components/ui/modal-globals";
import FooterSection from "@/components/layout/footer-section";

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
  const menus = [
    {
      title: "Dashboard",
      href: "/admin/",
      icon: <FaHome />,
    },
    {
      title: "Absensi",
      href: "/admin/absensi",
      icon: <FaClipboardCheck />,
    },
    {
      title: "Siswa",
      href: "/admin/siswa",
      icon: <FaUsers />,
    },
    {
      title: "Pemantauan",
      href: "/admin/pemantauan",
      icon: <FaEye />,
    },
    {
      title: "Kelas",
      href: "/admin/kelas",
      icon: <FaChalkboard />,
    },
    {
      title: "Jadwal",
      href: "/admin/jadwal",
      icon: <FaCalendarAlt />,
    },
  ];
  const secondaryMenus = [
    {
      title: "Sekolah",
      href: "/admin/sekolah",
      icon: <FaSchool />,
    },
    {
      title: "Profil",
      href: "/admin/profil",
      icon: <FaUser />,
    },
  ];
  const userMenus = [
    {
      title: "Profil",
      href: "/admin/profil",
      icon: <FaUser />,
    },
  ];
  return (
    <div className="bg-primary min-h-screen">
      <div className="drawer lg:drawer-open">
        <input
          id="my-drawer-4"
          type="checkbox"
          className="drawer-toggle inline"
        />
        <div className="drawer-content flex min-h-screen flex-col">
          {/* Navbar */}
          <nav className="navbar w-full text-primary-content bg-primary">
            <div className="flex-1 flex items-center gap-2">
              <label
                htmlFor="my-drawer-4"
                aria-label="open sidebar"
                className="btn btn-square btn-ghost drawer-button"
              >
                {/* Sidebar toggle icon */}
                <Image
                  src={sekolah?.logo || DEFAULT_LOGO}
                  alt={sekolah?.nama_sekolah || "Logo sekolah"}
                  width={32}
                  height={32}
                  priority
                />{" "}
              </label>
              <Link href="/admin" className="font-bold">
                {sekolah?.nama_sekolah || "Informasi sekolah belum tersedia."}
              </Link>
            </div>

            <div className="flex gap-2 items-center">
              <ThemeController />
              <span className="sm:block hidden">{dbUser?.name || user.id}</span>
              <ProfilDropdown
                logoutBtn={
                  <ModalGlobals
                    title="Konfirmasi Logout"
                    contentText="Apakah Anda yakin ingin keluar dari akun ini?"
                    btnText="Logout"
                    modalType="warning"
                    cancelLabel="Batal"
                    triggerClassName=""
                    actions={
                      <form action={logout}>
                        <button type="submit" className="btn btn-error">
                          Logout
                        </button>
                      </form>
                    }
                  />
                }
                dbUser={dbUser}
                user={user}
                userMenus={userMenus}
              />
            </div>
          </nav>
          {/* Page content here */}
          <div className="flex flex-1 flex-col">
            <Breadcrumbs />
            {children}
            <FooterSection
              namaSekolah={sekolah.nama_sekolah}
              alamatSekolah={sekolah.alamat}
            />
          </div>
        </div>

        <div className="drawer-side is-drawer-close:overflow-visible">
          <label
            htmlFor="my-drawer-4"
            aria-label="close sidebar"
            className="drawer-overlay"
          ></label>
          <div className="flex min-h-full flex-col items-start bg-base-200 is-drawer-close:w-14 is-drawer-open:w-64">
            {/* Sidebar content here */}
            <div className="w-full grid-cols-1 grid gap-2">
              <SidebarMenu menus={menus} />
              <SidebarMenu menus={secondaryMenus} />
            </div>
          </div>
        </div>
      </div>{" "}
      <SpeedDials menus={menus} secondaryMenus={secondaryMenus} />
    </div>
  );
}
