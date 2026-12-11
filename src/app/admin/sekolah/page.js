import Link from "next/link";
import Image from "next/image";

import { connection } from "next/server";

import { getInformasiSekolah } from "@/services/sekolah-service";
import SectionWrapper from "@/components/layout/section-wrapper";
import TitleH1 from "@/components/ui/title-h1";
import LinkBtn from "@/components/ui/link-btn";
import DataSekolah from "@/components/ui/data-sekolah";

export const instant = false;

export const metadata = {
  title: "Kelola Informasi Sekolah",
};

const DEFAULT_LOGO = "/images/logo-sekolah.svg";

export default async function KelolaInformasiSekolahPage() {
  await connection();
  const sekolah = await getInformasiSekolah();

  return (
    <main>
      <TitleH1>Data Sekolah</TitleH1>

      {!sekolah ? (
        <SectionWrapper>
          <p>Informasi sekolah belum tersedia.</p>
          <p>
            <Link href="/admin/sekolah/tambah">Lengkapi Informasi Sekolah</Link>
          </p>
        </SectionWrapper>
      ) : (
        <SectionWrapper>
          <DataSekolah sekolah={sekolah} />
          <div className=" flex mx-auto lg:w-7/12 w-full items-center justify-end">
            <LinkBtn hrefLink="/admin/sekolah/edit" textLink="Edit" />
          </div>{" "}
        </SectionWrapper>
      )}
    </main>
  );
}
