"use client";

import { useMemo, useState } from "react";

import { FiShuffle, FiCalendar } from "react-icons/fi";

import AbsensiDataPemantauanSiswaItem from "./absensi-data-pemantauan-siswa-item";
import {
  DEFAULT_FIELDS,
  SORT_LABELS,
  SORT_OPTIONS,
  toNumber,
} from "./absensi-data-pemantauan-siswa-config";

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function AbsensiDataPemantauanSiswa({
  status = "Status Terakhir",
  data = [],
  sortBy: initialSortBy = "tanggal",
  sortByAlfa = false,
  role = "admin",
  showFields = {},
  sortId = "sort-1",
}) {
  const [sortBy, setSortBy] = useState(
    sortByAlfa === true ? "alfa" : initialSortBy,
  );

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  // ==========================================
  // SORT CONFIGURATION
  // ==========================================

  const sortOptions = SORT_OPTIONS.filter((option) => fields[option]);

  const activeSortBy = useMemo(
    () => (sortOptions.includes(sortBy) ? sortBy : sortOptions[0] || ""),
    [sortOptions, sortBy],
  );

  // ==========================================
  // SORT DATA
  // ==========================================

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
          { sensitivity: "base", numeric: true },
        ),
      );
    }

    return items.toSorted(
      (a, b) => toNumber(b?.[activeSortBy]) - toNumber(a?.[activeSortBy]),
    );
  }, [data, activeSortBy]);

  // ==========================================
  // RENDER
  // ==========================================

  const fastViewKey = ["sakit", "izin", "alfa"].includes(activeSortBy)
    ? activeSortBy
    : "hadir";

  return (
    <section className="space-y-4">
      {/* SORTING */}
      {fields.pengurutan && sortOptions.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex items-center gap-2 text-sm text-base-content/60">
            <FiShuffle size={16} />
            <span>Urutkan</span>
          </div>

          <select
            id={sortId}
            value={activeSortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className="select select-bordered select-sm w-auto max-w-44 bg-base-100"
          >
            {sortOptions.map((option) => (
              <option key={option} value={option}>
                {SORT_LABELS[option]}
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
            Data pemantauan absensi belum tersedia.
          </p>
        </div>
      ) : (
        /* ATTENDANCE LIST */
        <div className="rounded-2xl grid grid-cols-1 gap-2">
          {sortedData.map((item, index) => (
            <AbsensiDataPemantauanSiswaItem
              key={item?.pemantauan_id ?? item?.siswa_id ?? index}
              item={item}
              index={index}
              fields={fields}
              role={role}
              fastViewKey={fastViewKey}
            />
          ))}
        </div>
      )}
    </section>
  );
}
