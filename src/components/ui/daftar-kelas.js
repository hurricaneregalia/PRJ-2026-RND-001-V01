"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import TeacherCapacityLabel from "./teacher-capacity-label";

const DEFAULT_FIELDS = {
  nama: true,
  pengajar: true,
  kapasitas: true,
  terisi: true,
  sisa: true,
  status: true,
  detail: true,
  edit: true,
  sort: true,
};

const SORT_OPTIONS = [
  { value: "nama", label: "Kelas" },
  { value: "pengajar", label: "Pengajar" },
  { value: "sisa", label: "Kapasitas" },
  { value: "status", label: "Status" },
];

const STATUS_LABELS = {
  aktif: "Aktif",
  nonaktif: "Tidak Aktif",
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function compareNamaKelas(a, b) {
  return String(a?.nama_kelas || "").localeCompare(
    String(b?.nama_kelas || ""),
    "id",
    { sensitivity: "base" },
  );
}

export default function DaftarKelas({
  data = [],
  showFields = {},
  role = "admin",
}) {
  const [sortBy, setSortBy] = useState("nama");

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  const sortedData = useMemo(() => {
    const items = Array.isArray(data) ? [...data] : [];

    return items.sort((a, b) => {
      if (sortBy === "pengajar") {
        const compare = String(a?.nama_pengajar || "").localeCompare(
          String(b?.nama_pengajar || ""),
          "id",
          { sensitivity: "base" },
        );
        return compare || compareNamaKelas(a, b);
      }

      if (sortBy === "status") {
        const compare = String(a?.status_kelas || "").localeCompare(
          String(b?.status_kelas || ""),
          "id",
          { sensitivity: "base" },
        );
        return compare || compareNamaKelas(a, b);
      }

      if (sortBy === "sisa") {
        const compare = toNumber(b?.sisa) - toNumber(a?.sisa);
        return compare || compareNamaKelas(a, b);
      }

      return compareNamaKelas(a, b);
    });
  }, [data, sortBy]);

  return (
    <section>
      {fields.sort && (
        <>
          <label htmlFor="daftar-kelas-sort">Urutkan:</label>{" "}
          <select
            id="daftar-kelas-sort"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </>
      )}

      {sortedData.length === 0 ? (
        <p>Belum ada kelas.</p>
      ) : (
        <ol>
          {sortedData.map((item) => {
            const sisa = toNumber(item?.sisa);
            const statusLabel =
              STATUS_LABELS[String(item?.status_kelas || "").toLowerCase()] ||
              item?.status_kelas ||
              "-";
            const parts = [];

            if (fields.nama) {
              parts.push(
                <Link key="nama" href={`/${role}/kelas/${item?.kelas_id}`}>
                  {item?.nama_kelas || "-"}
                </Link>,
              );
            }

            if (fields.pengajar) {
              parts.push(
                <span key="pengajar">
                  {item?.pengajar_id ? (
                    <Link href={role === "pengajar" ? "/pengajar/profil" : `/${role}/users/${item.pengajar_id}`}>
                      {item?.nama_pengajar || item.pengajar_id}
                    </Link>
                  ) : (
                    "-"
                  )}{" "}
                </span>,
              );
            }

            if (fields.kapasitas) {
              parts.push(
                <span key="kapasitas">
                  Kapasitas: {toNumber(item?.kapasitas)}
                </span>,
              );
            }

            if (fields.terisi) {
              parts.push(
                <span key="terisi">Terisi: {toNumber(item?.terisi)}</span>,
              );
            }

            if (fields.sisa) {
              parts.push(
                <span key="sisa">Sisa: {sisa > 0 ? sisa : "Penuh"}</span>,
              );
            }

            if (fields.status) {
              parts.push(<span key="status">Status: {statusLabel}</span>);
            }

            return (
              <li key={item?.kelas_id}>
                {parts.map((part, index) => (
                  <Fragment key={index}>
                    {index > 0 ? " | " : null}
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
