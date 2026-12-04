// src/components/ui/daftar-pengajar.js
"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";

const DEFAULT_FIELDS = {
  nama: true,
  jenisKelamin: true,
  limitKelas: true,
  jumlahKelas: true,
  sisaKuota: true,
  statusKelas: true,
};

const SORT_OPTIONS = [
  { value: "namaAz", label: "Pengajar A", field: "nama" },
  { value: "namaZa", label: "Pengajar Z", field: "nama" },
  {
    value: "sisaKuotaDesc",
    label: "Kuota terkecil",
    field: "sisaKuota",
  },
  {
    value: "sisaKuotaAsc",
    label: "Kuota terbesar",
    field: "sisaKuota",
  },
  {
    value: "statusKelasDesc",
    label: "Kelas sedikit",
    field: "statusKelas",
  },
  {
    value: "statusKelasAsc",
    label: "Kelasterbanyak",
    field: "statusKelas",
  },
];

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function compareNama(a, b) {
  return String(a?.nama_pengajar || "").localeCompare(
    String(b?.nama_pengajar || ""),
    "id",
    { sensitivity: "base" },
  );
}

export default function DaftarPengajar({ data = [], showFields = {} }) {
  const [sortBy, setSortBy] = useState("namaAz");

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  const sortOptions = SORT_OPTIONS.filter((option) => fields[option.field]);

  const activeSortBy = useMemo(
    () =>
      sortOptions.some((option) => option.value === sortBy)
        ? sortBy
        : sortOptions[0]?.value || "",
    [sortOptions, sortBy],
  );

  const sortedData = useMemo(() => {
    const items = Array.isArray(data) ? [...data] : [];

    return items.toSorted((a, b) => {
      if (activeSortBy === "namaZa") {
        return -compareNama(a, b);
      }

      if (activeSortBy === "sisaKuotaDesc") {
        return (
          toNumber(b?.sisa_kuota_kelas) - toNumber(a?.sisa_kuota_kelas) ||
          compareNama(a, b)
        );
      }

      if (activeSortBy === "sisaKuotaAsc") {
        return (
          toNumber(a?.sisa_kuota_kelas) - toNumber(b?.sisa_kuota_kelas) ||
          compareNama(a, b)
        );
      }

      if (activeSortBy === "statusKelasDesc") {
        return (
          toNumber(b?.jumlah_kelas) - toNumber(a?.jumlah_kelas) ||
          compareNama(a, b)
        );
      }

      if (activeSortBy === "statusKelasAsc") {
        return (
          toNumber(a?.jumlah_kelas) - toNumber(b?.jumlah_kelas) ||
          compareNama(a, b)
        );
      }

      return compareNama(a, b);
    });
  }, [data, activeSortBy]);

  return (
    <section>
      {sortOptions.length > 0 && (
        <>
          <label htmlFor="daftar-pengajar-sort">Urutkan:</label>{" "}
          <select
            id="daftar-pengajar-sort"
            value={activeSortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      )}

      {sortedData.length === 0 ? (
        <p>Belum ada pengajar.</p>
      ) : (
        <ol>
          {sortedData.map((item, index) => {
            const parts = [];
            const sisa = toNumber(item?.sisa_kuota_kelas);

            if (fields.nama) {
              parts.push(
                item?.user_id ? (
                  <Link key="nama" href={`/admin/users/${item.user_id}`}>
                    {item?.nama_pengajar || "-"}
                  </Link>
                ) : (
                  <span key="nama">{item?.nama_pengajar || "-"}</span>
                ),
              );
            }

            if (fields.jenisKelamin) {
              parts.push(
                <span key="jenisKelamin">
                  Jenis Kelamin: {item?.jenis_kelamin || "-"}
                </span>,
              );
            }

            if (fields.limitKelas) {
              parts.push(
                <span key="limitKelas">
                  Limit Kelas: {toNumber(item?.limit_kelas)}
                </span>,
              );
            }

            if (fields.jumlahKelas) {
              parts.push(
                <span key="jumlahKelas">
                  Jumlah Kelas: {toNumber(item?.jumlah_kelas)}
                </span>,
              );
            }

            if (fields.statusKelas) {
              parts.push(
                <span key="statusKelas">Sisa Kuota Kelas: {sisa} Kelas</span>,
              );
            }
            if (fields.sisaKuota) {
              const sisa = toNumber(item?.sisa_kuota_kelas);
              parts.push(
                <span key="sisaKuota">
                  Status Kelas: {sisa === 0 ? "Penuh" : "Tersedia " + sisa}
                </span>,
              );
            }

            return (
              <li key={item?.user_id ?? index}>
                {parts.map((part, partIndex) => (
                  <Fragment key={part.key ?? partIndex}>
                    {partIndex > 0 ? " | " : null}
                    {part}
                  </Fragment>
                ))}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
