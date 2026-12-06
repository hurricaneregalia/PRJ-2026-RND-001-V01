import Link from "next/link";

import Image from "next/image";

import { redirect } from "next/navigation";

import { connection } from "next/server";

export const instant = false;

import { auth, signOut } from "@/auth";

import { getUserById } from "@/repositories/user-repository";

import { getInformasiSekolah } from "@/services/sekolah-service";

import AvatarImage from "@/components/ui/avatar-image";
import { FaCalendarAlt, FaHome } from "react-icons/fa";
import { IoMdSettings } from "react-icons/io";
import {
  FaChalkboard,
  FaClipboardCheck,
  FaEye,
  FaSchool,
  FaUser,
  FaUsers,
} from "react-icons/fa6";
import { BiMenu } from "react-icons/bi";
import ThemeController from "@/components/ui/theme-controller";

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
    <>
      <div className="drawer lg:drawer-open">
        <input
          id="my-drawer-4"
          type="checkbox"
          className="drawer-toggle inline"
        />
        <div className="drawer-content">
          {/* Navbar */}
          <nav className="navbar w-full bg-base-300">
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
              <div className="dropdown dropdown-end">
                <div
                  tabIndex={0}
                  role="button"
                  className="btn btn-ghost btn-circle avatar"
                >
                  <div className="w-10 rounded-full flex items-center justify-center ">
                    <AvatarImage
                      src={dbUser?.photo_url}
                      alt={dbUser?.name || user.id}
                      size={32}
                      priority={true}
                    />
                  </div>
                </div>
                <ul
                  tabIndex={-1}
                  className="menu dropdown-content bg-base-100 rounded-box z-1 mt-3 w-52 p-2 shadow"
                >
                  <li className="font-bold sm:hidden block px-3 my-5">
                    {dbUser?.name || user.id}
                  </li>
                  {userMenus.map((menu, index) => (
                    <li key={index}>
                      <Link href={menu.href}>
                        <span className="is-drawer-close:hidden">
                          {menu.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                  <li>
                    <form action={logout}>
                      <button type="submit">Logout</button>
                    </form>
                  </li>
                </ul>{" "}
              </div>
            </div>
          </nav>
          {/* Page content here */}
          <div className="p-4 ">
            {" "}
            {children}
            <hr className="my-5" />
            <footer>
              {sekolah?.nama_sekolah || "Informasi sekolah belum tersedia."} |{" "}
              {sekolah?.alamat || "Informasi sekolah belum tersedia."}
            </footer>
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
              <ul className="menu w-full grow grid-cols-1 gap-1">
                {menus.map((menu, index) => (
                  <li key={index}>
                    <Link
                      href={menu.href}
                      className="is-drawer-close:tooltip is-drawer-close:tooltip-right bg-base-100 flex items-center gap-2"
                      data-tip={menu.title}
                    >
                      <span>{menu.icon}</span>

                      <span className="is-drawer-close:hidden">
                        {menu.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>{" "}
              <ul className="menu w-full grow grid-cols-1 gap-1">
                {secondaryMenus.map((menu, index) => (
                  <li key={index}>
                    <Link
                      href={menu.href}
                      className="is-drawer-close:tooltip is-drawer-close:tooltip-right bg-base-100 flex items-center gap-2"
                      data-tip={menu.title}
                    >
                      <span>{menu.icon}</span>

                      <span className="is-drawer-close:hidden">
                        {menu.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div className="lg:hidden block">
        <div className="fab ">
          {/* a focusable div with tabIndex is necessary to work on all browsers. role="button" is necessary for accessibility */}
          <div
            tabIndex={0}
            role="button"
            className="btn btn-lg btn-circle btn-primary"
          >
            <BiMenu />
          </div>

          {/* close button should not be focusable so it can close the FAB when clicked. It's just a visual placeholder */}
          <div className="fab-close">
            Close <span className="btn btn-circle btn-lg btn-error">✕</span>
          </div>

          {menus.map((menu, index) => (
            <div key={index}>
              <Link
                href={menu.href}
                className="btn cursor-pointer"
                data-tip={menu.title}
              >
                <span className="is-drawer-close:hidden">{menu.title}</span>
                <span>{menu.icon}</span>
              </Link>
            </div>
          ))}
          <hr className="my-2.5" />
          {secondaryMenus.map((menu, index) => (
            <div key={index}>
              <Link
                href={menu.href}
                className="btn cursor-pointer"
                data-tip={menu.title}
              >
                <span className="is-drawer-close:hidden">{menu.title}</span>
                <span>{menu.icon}</span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
