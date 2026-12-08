"use client";

import { useMemo, useState } from "react";
import { FiCalendar, FiShuffle } from "react-icons/fi";

import AbsensiDataSiswaItem from "./absensi-data-siswa-item";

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

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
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

  const isPersentaseSort =
    activeSortBy === "persentaseKehadiranDesc" ||
    activeSortBy === "persentaseKehadiranAsc";

  const fastViewKey = ["hadir", "sakit", "izin", "alfa"].includes(activeSortBy)
    ? activeSortBy
    : isPersentaseSort
      ? "persentase"
      : "hadir";

  return (
    <section className="space-y-4">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-info/15 text-info">
            <FiCalendar size={20} />
          </div>

          <div>
            <h2 className="text-base font-bold text-base-content">
              Absensi Siswa
            </h2>

            <p className="text-xs text-base-content/50">
              Riwayat kehadiran siswa
            </p>
          </div>
        </div>

        <span className="badge badge-info badge-outline">
          {sortedData.length} Data
        </span>
      </div>

      {/* SORTING */}
      {sortOptions.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex items-center gap-2 text-sm text-base-content/60">
            <FiShuffle size={16} />
            <label htmlFor="absensi-sort">Urutkan</label>
          </div>

          <select
            id="absensi-sort"
            value={activeSortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className="select select-bordered select-sm w-auto max-w-44 bg-base-100"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* EMPTY STATE */}
      {sortedData.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-base-300 bg-base-100 px-4 py-10 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-base-200 text-base-content/40">
            <FiCalendar size={22} />
          </div>

          <p className="mt-3 text-sm font-semibold text-base-content">
            Belum Ada Data
          </p>

          <p className="mt-1 text-xs text-base-content/50">
            Data absensi belum tersedia.
          </p>
        </div>
      ) : (
        /* ATTENDANCE LIST */
        <div className="rounded-2xl grid grid-cols-1 gap-2">
          {sortedData.map((item, index) => (
            <AbsensiDataSiswaItem
              key={`${item?.absensi_id ?? "absensi"}-${
                item?.siswa_id ?? index
              }`}
              item={item}
              index={index}
              fields={fields}
              role={role}
              status={status}
              editMode={editMode}
              fastViewKey={fastViewKey}
              hasVisibleInfo={hasVisibleInfo}
            />
          ))}
        </div>
      )}
    </section>
  );
}
