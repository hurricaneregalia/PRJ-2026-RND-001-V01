import Link from "next/link";
import React from "react";

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export default function KelasData1({ data = [], role = "admin" }) {
  const items = Array.isArray(data) ? data : [];

  if (items.length === 0) {
    return <p>Belum ada kelas.</p>;
  }

  return items.map((item, index) => (
    <div key={item?.kelas_id ?? index}>
      <Link href={`/${role}/kelas/${item?.kelas_id}`}>
        {item?.nama_kelas || "-"}
      </Link>{" "}
      | Kapasitas ({toNumber(item?.terisi)}/{toNumber(item?.kapasitas)}) | Sisa{" "}
      {toNumber(item?.tersedia)} |{" "}
      <Link href={`/${role}/absensi/tambah?kelas_id=${item?.kelas_id}`}>
        Isi Absensi
      </Link>
    </div>
  ));
}
