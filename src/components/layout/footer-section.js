import React from "react";

import FooterTesting from "./footer-testing";

export default function FooterSection({
  namaSekolah = "Nama Sekolah Negera Indonesia",
  alamatSekolah = "Alamat sekolah Jl. Lorem ipsum dolores no 123",
}) {
  return (
    <footer className="mt-auto p-4 lg:text-start text-center">
      {namaSekolah} | {alamatSekolah}
      <FooterTesting />
    </footer>
  );
}
