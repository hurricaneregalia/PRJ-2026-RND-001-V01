"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import FormattedDate from "./formatted-date";

const SORT_OPTIONS = [
  { value: "tanggal", label: "tanggal" },
  { value: "nama", label: "nama" },
  { value: "kelas", label: "kelas" },
  { value: "pengajar", label: "pengajar" },
  { value: "hadir", label: "hadir" },
  { value: "sakit", label: "sakit" },
  { value: "izin", label: "izin" },
  { value: "alfa", label: "alfa" },
  {
    value: "persentaseKehadiranDesc",
    label: "Kehadiran tertinggi",
    field: "persentaseKehadiran",
  },
  {
    value: "persentaseKehadiranAsc",
    label: "Kehadiran terendah",
    field: "persentaseKehadiran",
  },
];

const DEFAULT_FIELDS = {
  tanggal: false,
  nama: true,
  nis: true,
  kelas: true,
  pengajar: true,
  hadir: true,
  sakit: true,
  izin: true,
  alfa: true,
  persentaseKehadiran: true,
  statusTerakhir: true,
  edit: false,
};

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatTanggal(value) {
  const text = String(value || "");
  return text ? text.slice(0, 10) : "-";
}

function formatPersentaseKehadiran(item) {
  const hadir = toNumber(item?.hadir);
  const sakit = toNumber(item?.sakit);
  const izin = toNumber(item?.izin);
  const alfa = toNumber(item?.alfa);
  const total = hadir + sakit + izin + alfa;

  if (total === 0) {
    return "-";
  }

  return `${((hadir / total) * 100).toFixed(1).replace(".", ",")}%`;
}

function getPersentaseKehadiran(item) {
  const hadir = toNumber(item?.hadir);
  const sakit = toNumber(item?.sakit);
  const izin = toNumber(item?.izin);
  const alfa = toNumber(item?.alfa);
  const total = hadir + sakit + izin + alfa;

  if (total === 0) {
    return null;
  }

  const persentase = (hadir / total) * 100;
  return Number.isFinite(persentase) ? persentase : null;
}

export default function AbsensiDataSiswa({
  status = "Status Terakhir",
  data = [],
  sortBy: initialSortBy = "tanggal",
  role = "admin",
  showFields = {},
  editMode = "absensi",
}) {
  const [sortBy, setSortBy] = useState(initialSortBy);

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  const sortOptions = SORT_OPTIONS.filter((option) =>
    option.field ? fields[option.field] === true : fields[option.value],
  );

  const activeSortBy = useMemo(
    () =>
      sortOptions.some((option) => option.value === sortBy)
        ? sortBy
        : sortOptions[0]?.value || "",
    [sortOptions, sortBy],
  );

  const hasVisibleInfo =
    fields.tanggal ||
    fields.nama ||
    fields.nis ||
    fields.kelas ||
    fields.pengajar ||
    fields.hadir ||
    fields.sakit ||
    fields.izin ||
    fields.alfa ||
    fields.persentaseKehadiran ||
    fields.statusTerakhir;

  const sortedData = useMemo(() => {
    const safeData = Array.isArray(data) ? data : [];
    const items = [...safeData];

    if (!activeSortBy) {
      return items;
    }

    if (activeSortBy === "tanggal") {
      return items.toSorted((a, b) =>
        String(b?.tanggal || "").localeCompare(String(a?.tanggal || "")),
      );
    }

    if (activeSortBy === "nama") {
      return items.toSorted((a, b) =>
        String(a?.nama || "").localeCompare(String(b?.nama || ""), "id", {
          sensitivity: "base",
        }),
      );
    }

    if (activeSortBy === "kelas") {
      return items.toSorted((a, b) =>
        String(a?.kelas || "").localeCompare(String(b?.kelas || ""), "id", {
          sensitivity: "base",
          numeric: true,
        }),
      );
    }

    if (activeSortBy === "pengajar") {
      return items.toSorted((a, b) =>
        String(a?.pengajar || "").localeCompare(
          String(b?.pengajar || ""),
          "id",
          {
            sensitivity: "base",
            numeric: true,
          },
        ),
      );
    }

    if (
      activeSortBy === "persentaseKehadiranDesc" ||
      activeSortBy === "persentaseKehadiranAsc"
    ) {
      const direction = activeSortBy === "persentaseKehadiranDesc" ? -1 : 1;

      return items.toSorted((a, b) => {
        const aValue = getPersentaseKehadiran(a);
        const bValue = getPersentaseKehadiran(b);

        if (aValue === null && bValue === null) {
          return 0;
        }
        if (aValue === null) {
          return 1;
        }
        if (bValue === null) {
          return -1;
        }

        return direction * (aValue - bValue);
      });
    }

    return items.toSorted(
      (a, b) => toNumber(b?.[activeSortBy]) - toNumber(a?.[activeSortBy]),
    );
  }, [data, activeSortBy]);

  return (
    <section>
      {sortOptions.length > 0 && (
        <>
          <label htmlFor="absensi-sort">Urutkan:</label>{" "}
          <select
            id="absensi-sort"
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
        <p>Belum ada data absensi.</p>
      ) : (
        <ol>
          {sortedData.map((item, index) => (
            <li key={`${item?.absensi_id ?? "absensi"}-${item?.siswa_id ?? index}`}>
              {fields.tanggal && item?.tanggal && (
                <>
                  <FormattedDate date={formatTanggal(item.tanggal)} />{" "}
                </>
              )}

              {fields.nama && (
                <Link href={`/${role}/siswa/${item?.siswa_id}`}>
                  {item?.nama || "-"}
                </Link>
              )}

              {fields.nis && <> | {item?.nis || "-"}</>}

              {fields.kelas && (
                <>
                  {" | Kelas: "}
                  <Link href={`/${role}/kelas/${item?.kelas_id}`}>
                    {item?.kelas || "-"}
                  </Link>
                </>
              )}

              {fields.pengajar && (
                <>
                  {" | Pengajar: "}
                  {item?.pengajar_id ? (
                    <Link href={`/${role}/users/${item.pengajar_id}`}>
                      {item?.pengajar || "-"}
                    </Link>
                  ) : (
                    item?.pengajar || "-"
                  )}
                </>
              )}

              {fields.hadir && <> | Hadir: {toNumber(item?.hadir)}</>}

              {fields.sakit && <> | Sakit: {toNumber(item?.sakit)}</>}

              {fields.izin && <> | Izin: {toNumber(item?.izin)}</>}

              {fields.alfa && <> | Alfa: {toNumber(item?.alfa)}</>}

              {fields.statusTerakhir && (
                <>
                  {" | "}
                  {status}:{" "}
                  {STATUS_LABELS[
                    String(item?.statusTerakhir || "").toLowerCase()
                  ] || "-"}
                </>
              )}

              {fields.persentaseKehadiran && (
                <>
                  {" | "}
                  Persentase Kehadiran: {formatPersentaseKehadiran(item)}
                </>
              )}

              {fields.edit &&
                item?.siswa_id &&
                (editMode === "siswa" || item?.absensi_id) && (
                  <>
                    {hasVisibleInfo ? " | " : null}
                    <Link
                      href={
                        editMode === "siswa"
                          ? `/${role}/siswa/${encodeURIComponent(item.siswa_id)}`
                          : `/${role}/absensi/siswa/${item.siswa_id}/edit?absensi_id=${item.absensi_id}`
                      }
                    >
                      Edit
                    </Link>
                  </>
                )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
