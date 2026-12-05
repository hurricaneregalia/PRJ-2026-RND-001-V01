"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";

const DEFAULT_FIELDS = {
  kelas: true,
  hari: true,
  jam: true,
  ruangan: true,
  pengajar: true,
  status: true,
  edit: true,
};

const SORT_OPTIONS = [
  { value: "kelas", label: "Kelas" },
  { value: "hari", label: "Hari" },
  { value: "ruangan", label: "Ruangan)" },
  { value: "pengajar", label: "Pengajar" },
  { value: "status", label: "Status" },
];

const STATUS_LABELS = {
  aktif: "Aktif",
  nonaktif: "Tidak Aktif",
};

function compareText(a, b, numeric = false) {
  return String(a || "").localeCompare(String(b || ""), "id", {
    sensitivity: "base",
    numeric,
  });
}

function compareKelas(a, b) {
  return compareText(a?.nama_kelas, b?.nama_kelas);
}

function statusRank(value) {
  const status = String(value || "").toLowerCase();

  if (status === "aktif") {
    return 0;
  }

  if (status === "nonaktif") {
    return 1;
  }

  return 2;
}

export default function JadwalKelas({
  data = [],
  showFields = {},
  secId = "jadwal-short",
  role = "admin",
}) {
  const [sortBy, setSortBy] = useState("kelas");

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  const sortOptions = SORT_OPTIONS.filter((option) => fields[option.value]);
  const activeSortBy = useMemo(
    () =>
      sortOptions.some((option) => option.value === sortBy)
        ? sortBy
        : sortOptions[0]?.value || "",
    [sortOptions, sortBy],
  );

  const sortedData = useMemo(() => {
    const items = Array.isArray(data) ? [...data] : [];

    if (!activeSortBy) {
      return items;
    }

    return items.toSorted((a, b) => {
      if (activeSortBy === "hari") {
        return compareText(a?.hari, b?.hari) || compareKelas(a, b);
      }

      if (activeSortBy === "ruangan") {
        return compareText(a?.ruangan, b?.ruangan, true) || compareKelas(a, b);
      }

      if (activeSortBy === "pengajar") {
        return (
          compareText(a?.nama_pengajar, b?.nama_pengajar) || compareKelas(a, b)
        );
      }

      if (activeSortBy === "status") {
        const compare =
          statusRank(a?.status_jadwal) - statusRank(b?.status_jadwal);
        return compare || compareKelas(a, b);
      }

      return compareKelas(a, b);
    });
  }, [data, activeSortBy]);

  return (
    <section>
      {sortOptions.length > 0 && (
        <>
          <label htmlFor={secId}>Urutkan:</label>{" "}
          <select
            id={secId}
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
        <p>Belum ada jadwal.</p>
      ) : (
        <ol>
          {sortedData.map((item, index) => {
            const parts = [];

            // Kelas tanpa jadwal: jangan render kolom jadwal kosong; tampilkan Buat Jadwal.
            if (!item?.jadwal_id) {
              const noScheduleParts = [];

              if (fields.kelas) {
                noScheduleParts.push(
                  item?.kelas_id ? (
                    <Link key="kelas" href={`/${role}/kelas/${item.kelas_id}`}>
                      {item?.nama_kelas || "-"}
                    </Link>
                  ) : (
                    <span key="kelas">-</span>
                  ),
                );
              }

              if (fields.pengajar) {
                noScheduleParts.push(
                  item?.pengajar_id ? (
                    <Link
                      key="pengajar"
                      href={
                        role === "pengajar"
                          ? "/pengajar/profil"
                          : `/admin/users/${item.pengajar_id}`
                      }
                    >
                      {item?.nama_pengajar || "-"}
                    </Link>
                  ) : (
                    <span key="pengajar">-</span>
                  ),
                );
              }

              if (item?.kelas_id) {
                noScheduleParts.push(
                  <Link
                    key="buat-jadwal"
                    href={`/${role}/jadwal/tambah?kelas_id=${item.kelas_id}`}
                  >
                    Buat Jadwal
                  </Link>,
                );
              }

              return (
                <li key={`kelas-${item?.kelas_id ?? index}`}>
                  {noScheduleParts.map((part, partIndex) => (
                    <Fragment key={part.key ?? partIndex}>
                      {partIndex > 0 ? " | " : null}
                      {part}
                    </Fragment>
                  ))}
                </li>
              );
            }

            if (fields.kelas) {
              parts.push(
                item?.kelas_id ? (
                  <Link key="kelas" href={`/${role}/kelas/${item.kelas_id}`}>
                    {item?.nama_kelas || "-"}
                  </Link>
                ) : (
                  <span key="kelas">-</span>
                ),
              );
            }

            if (fields.hari) {
              parts.push(<span key="hari">{item?.hari || "-"}</span>);
            }

            if (fields.jam) {
              const jam =
                item?.jam_mulai && item?.jam_selesai
                  ? `${item.jam_mulai} - ${item.jam_selesai}`
                  : "-";
              parts.push(<span key="jam">{jam}</span>);
            }

            if (fields.ruangan) {
              parts.push(<span key="ruangan">{item?.ruangan || "-"}</span>);
            }

            if (fields.pengajar) {
              parts.push(
                item?.pengajar_id ? (
                  <Link
                    key="pengajar"
                    href={
                      role === "pengajar"
                        ? "/pengajar/profil"
                        : `/admin/users/${item.pengajar_id}`
                    }
                  >
                    {item?.nama_pengajar || "-"}
                  </Link>
                ) : (
                  <span key="pengajar">-</span>
                ),
              );
            }

            if (fields.status) {
              const status = String(item?.status_jadwal || "").toLowerCase();
              parts.push(
                <span key="status">
                  {STATUS_LABELS[status] || item?.status_jadwal || "-"}
                </span>,
              );
            }

            if (fields.edit) {
              parts.push(
                item?.jadwal_id ? (
                  <Link
                    key="edit"
                    href={`/${role}/jadwal/${item.jadwal_id}/edit`}
                  >
                    Edit
                  </Link>
                ) : (
                  <span key="edit">-</span>
                ),
              );
            }

            return (
              <li key={item?.jadwal_id ?? index}>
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
