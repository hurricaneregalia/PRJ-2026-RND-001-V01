import Image from "next/image";
import { FaSchool } from "react-icons/fa";
import { FiMail, FiMapPin, FiPhone } from "react-icons/fi";

const DEFAULT_LOGO = "/images/logo-sekolah.svg";

export default function DataSekolah({ sekolah = {} }) {
  const detailSekolah = [
    {
      label: "Nama Sekolah",
      value: sekolah.nama_sekolah || "-",
      icon: FaSchool,
    },
    {
      label: "Alamat",
      value: sekolah.alamat || "-",
      icon: FiMapPin,
    },
    {
      label: "Nomor HP",
      value: sekolah.no_hp || "-",
      icon: FiPhone,
    },
    {
      label: "Email",
      value: sekolah.email || "-",
      icon: FiMail,
    },
  ];

  return (
    <section>
      <div className="rounded-2xl bg-base-200 p-4 grid sm:grid-cols-2 grid-cols-1 gap-4 mx-auto lg:w-7/12 w-full">
        {/* HEADER */}
        <div className="flex min-w-0 items-center gap-3 border border-base-300 justify-center py-8 rounded-box">
          <Image
            src={sekolah.logo || DEFAULT_LOGO}
            alt={`Logo ${sekolah.nama_sekolah || "-"}`}
            width={320}
            height={320}
            unoptimized
            className="sm:size-30 size-60 shrink-0 object-contain"
          />
        </div>

        {/* DETAIL */}
        <div className="grid grid-cols-1 gap-6">
          {detailSekolah.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="gap-2 text-sm text-base-content/60 flex items-start"
              >
                <Icon size={18} className="shrink-0 mt-0.5" />
                <div>
                  <p>{item.label}</p>
                  <p className="font-bold">{item.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
