import Link from "next/link";
import React from "react";

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatJam(jadwal) {
  const jamMulai = String(jadwal?.jam_mulai || "").trim();
  const jamSelesai = String(jadwal?.jam_selesai || "").trim();

  if (jamMulai && jamSelesai) {
    return `${jamMulai}–${jamSelesai}`;
  }

  return "-";
}

function getJadwalList(item) {
  const jadwal = Array.isArray(item?.jadwal) ? item.jadwal : [];

  return jadwal.filter(
    (entry) =>
      !entry?.kelas_id ||
      !item?.kelas_id ||
      String(entry.kelas_id) === String(item.kelas_id),
  );
}

export default function KelasData1({ data = [], role = "admin" }) {
  const items = Array.isArray(data) ? data : [];

  if (items.length === 0) {
    return <p>Belum ada kelas.</p>;
  }

  return items.map((item, index) => {
    const jadwalList = getJadwalList(item);

    return (
      <div key={item?.kelas_id ?? index}>
        <Link href={`/${role}/kelas/${item?.kelas_id}`}>
          {item?.nama_kelas || "-"}
        </Link>{" "}
        | Kapasitas ({toNumber(item?.terisi)}/{toNumber(item?.kapasitas)}) | Sisa{" "}
        {toNumber(item?.tersedia)} |{" "}
        {jadwalList.length === 0 ? (
          <span>Jam: - | Ruangan: -</span>
        ) : (
          jadwalList.map((jadwal, jadwalIndex) => (
            <React.Fragment key={jadwal?.jadwal_id ?? jadwalIndex}>
              {jadwalIndex > 0 ? " | " : null}
              Jam: {formatJam(jadwal)} | Ruangan: {jadwal?.ruangan || "-"}
            </React.Fragment>
          ))
        )}{" "}
        |{" "}
        <Link href={`/${role}/absensi/tambah?kelas_id=${item?.kelas_id}`}>
          Isi Absensi
        </Link>
      </div>
    );
  });
}
