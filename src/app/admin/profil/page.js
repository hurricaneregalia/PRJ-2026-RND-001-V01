import Link from "next/link";

import { connection } from "next/server";

import { auth } from "@/auth";
import AvatarImage from "@/components/ui/avatar-image";
import { formatJenisKelamin } from "@/lib/domain-labels";
import { getUserById } from "@/repositories/user-repository";

import { FiMail, FiPhone, FiShield, FiUser, FiUsers } from "react-icons/fi";
import TitleH1 from "@/components/ui/title-h1";
import SectionWrapper from "@/components/layout/section-wrapper";
import LinkBtn from "@/components/ui/link-btn";

export const instant = false;

export const metadata = {
  title: "Profil Saya",
};

export default async function ProfilAdminPage() {
  await connection();
  const session = await auth();
  const user = session?.user?.id ? await getUserById(session.user.id) : null;

  if (!user) {
    return (
      <main>
        <h1>Profil Saya</h1>
        <p>Profil tidak ditemukan.</p>
        <p>
          <Link href="/admin">Dashboard</Link>
        </p>
      </main>
    );
  }

  const detailProfil = [
    {
      label: "Nama",
      value: user.name || "-",
      icon: FiUser,
    },
    {
      label: "Email",
      value: user.email || "-",
      icon: FiMail,
    },
    {
      label: "Jenis Kelamin",
      value: formatJenisKelamin(user.jenis_kelamin) || "-",
      icon: FiUsers,
    },
    {
      label: "Nomor HP",
      value: user.no_hp || "-",
      icon: FiPhone,
    },
    {
      label: "Role",
      value: user.role || "-",
      icon: FiShield,
    },
  ];

  return (
    <main>
      <TitleH1>Profil Saya</TitleH1>

      <SectionWrapper>
        <div className="rounded-2xl bg-base-200 p-4 grid sm:grid-cols-2 grid-cols-1 gap-4 mx-auto lg:w-7/12 w-full">
          {/* AVATAR */}
          <div className="flex min-w-0 items-center gap-3 border border-base-300 justify-center py-8 rounded-box">
            <AvatarImage src={user.photo_url} alt={user.name} size={360} />
          </div>

          {/* DETAIL */}
          <div className="grid grid-cols-1 gap-6">
            {detailProfil.map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.label}
                  className="gap-2 text-sm text-base-content/60 flex items-start"
                >
                  <Icon size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <p> {item.label}</p>
                    <p className="font-bold">{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className=" mx-auto lg:w-7/12 w-full flex items-center justify-end">
          <LinkBtn hrefLink="/admin/profil/edit" textLink="Edit" />
        </div>
      </SectionWrapper>
    </main>
  );
}
