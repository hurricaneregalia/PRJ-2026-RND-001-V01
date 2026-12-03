"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

const SORT_OPTIONS = ["nama", "hadir", "sakit", "izin", "alfa"];

const DEFAULT_FIELDS = {
  nama: true,
  nis: true,
  kelas: true,
  hadir: true,
  sakit: true,
  izin: true,
  alfa: true,
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export default function AbsensiData({
  data = [],
  sortBy: initialSortBy = "nama",
  role = "admin",
  showFields = {},
}) {
  const [sortBy, setSortBy] = useState(initialSortBy);

  const fields = {
    ...DEFAULT_FIELDS,
    ...showFields,
  };

  const sortedData = useMemo(() => {
    const safeData = Array.isArray(data) ? data : [];
    const items = [...safeData];

    if (sortBy === "nama") {
      return items.sort((a, b) =>
        String(a?.nama || "").localeCompare(String(b?.nama || ""), "id", {
          sensitivity: "base",
        }),
      );
    }

    return items.sort((a, b) => toNumber(b?.[sortBy]) - toNumber(a?.[sortBy]));
  }, [data, sortBy]);

  return (
    <section>
      <label htmlFor="absensi-sort">Urutkan:</label>{" "}
      <select
        id="absensi-sort"
        value={sortBy}
        onChange={(event) => setSortBy(event.target.value)}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {sortedData.length === 0 ? (
        <p>Belum ada data absensi.</p>
      ) : (
        <ol>
          {sortedData.map((item, index) => (
            <li key={item?.siswa_id ?? index}>
              {fields.nama && (
                <>
                  <Link href={`/${role}/siswa/${item?.siswa_id}`}>
                    {item?.nama || "-"}
                  </Link>
                </>
              )}

              {fields.nis && <> | {item?.nis || "-"}</>}

              {fields.kelas && (
                <>
                  {" | "}
                  <Link href={`/${role}/kelas/${item?.kelas_id}`}>
                    {item?.kelas || "-"}
                  </Link>
                </>
              )}

              {fields.hadir && <> | Hadir: {toNumber(item?.hadir)}</>}

              {fields.sakit && <> | Sakit: {toNumber(item?.sakit)}</>}

              {fields.izin && <> | Izin: {toNumber(item?.izin)}</>}

              {fields.alfa && <> | Alfa: {toNumber(item?.alfa)}</>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
