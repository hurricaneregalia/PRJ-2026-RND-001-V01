"use client";

import Link from "next/link";
import { useState } from "react";
import FormattedDate from "./formatted-date";

const SORT_OPTIONS = [
  "tanggal",
  "kelas",
  "guru",
  "siswa",
  "hadir",
  "sakit",
  "izin",
  "alfa",
];

const DEFAULT_FIELDS = {
  tanggal: true,
  kelas: true,
  ruangan: true,
  kuotaKelas: true,
  guru: true,
  kuotaPengajar: true,
  catatan: true,
  siswa: true,
  hadir: true,
  sakit: true,
  izin: true,
  alfa: true,
  edit: true,
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function toDateValue(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

function sortItems(source, sortBy) {
  const items = [...source];

  if (sortBy === "tanggal") {
    return items.sort(
      (a, b) => toDateValue(b?.tanggal) - toDateValue(a?.tanggal),
    );
  }

  if (sortBy === "kelas" || sortBy === "guru" || sortBy === "catatan") {
    return items.sort((a, b) =>
      String(a?.[sortBy === "kelas" ? "kelas" : sortBy] || "").localeCompare(
        String(b?.[sortBy === "kelas" ? "kelas" : sortBy] || ""),
        "id",
        { sensitivity: "base" },
      ),
    );
  }

  if (sortBy === "siswa") {
    return items.sort((a, b) => toNumber(b?.siswa) - toNumber(a?.siswa));
  }

  return items.sort((a, b) => toNumber(b?.[sortBy]) - toNumber(a?.[sortBy]));
}

export default function AbsensiDataKelas({
  data = [],
  sortBy: initialSortBy = "tanggal",
  role = "admin",
  showFields = {},
}) {
  const [sortBy, setSortBy] = useState(initialSortBy);

  const fields = {
    ...DEFAULT_FIELDS,
    ...showFields,
  };

  const activeSortOptions = SORT_OPTIONS.filter(
    (option) => fields[option] !== false,
  );
  const effectiveSortBy = activeSortOptions.includes(sortBy)
    ? sortBy
    : activeSortOptions.includes("tanggal")
      ? "tanggal"
      : activeSortOptions[0];

  const sortedData = sortItems(
    Array.isArray(data) ? data : [],
    effectiveSortBy,
  );

  return (
    <section>
      <label htmlFor="absensi-kelas-sort">Urutkan:</label>{" "}
      <select
        id="absensi-kelas-sort"
        value={effectiveSortBy || ""}
        onChange={(event) => setSortBy(event.target.value)}
      >
        {activeSortOptions.map((option) => (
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
            <li key={item?.absensi_id ?? index}>
              {fields.tanggal && (
                <>
                  <Link href={`/${role}/absensi/${item?.absensi_id}`}>
                    <FormattedDate date={item?.tanggal || "-"} />
                  </Link>
                </>
              )}

              {fields.kelas && (
                <>
                  {" | "}
                  <Link href={`/${role}/kelas/${item?.kelas_id}`}>
                    {item?.kelas || "-"}
                  </Link>
                </>
              )}

              {fields.ruangan && <> | {item?.ruangan || "-"}</>}

              {fields.kuotaKelas && (
                <>
                  {" | "}
                  {Number(item?.kuotaKelas) > 0
                    ? `Kuota siswa ${Number(item?.kuotaKelas)} kursi`
                    : "Kuota siswa habis"}
                </>
              )}

              {fields.guru && (
                <>
                  {" | "}
                  <Link href={`/${role}/users/${item?.guru_id}`}>
                    {item?.guru || "-"}
                  </Link>
                </>
              )}

              {fields.kuotaPengajar && (
                <>
                  {" | "}
                  {Number(item?.kuotaPengajar) > 0
                    ? `Kuota kelas ${Number(item?.kuotaPengajar)} `
                    : "Kuota kelashabis"}
                </>
              )}

              {fields.catatan && <> | {item?.catatan || "-"}</>}

              {fields.siswa && <> | Siswa: {toNumber(item?.siswa)}</>}

              {fields.hadir && <> | Hadir: {toNumber(item?.hadir)}</>}

              {fields.sakit && <> | Sakit: {toNumber(item?.sakit)}</>}

              {fields.izin && <> | Izin: {toNumber(item?.izin)}</>}

              {fields.alfa && <> | Alfa: {toNumber(item?.alfa)}</>}

              {fields.edit && (
                <>
                  {" | "}
                  <Link
                    href={
                      role === "pengajar"
                        ? `/pengajar/kelas/${item?.kelas_id}/absensi/${item?.absensi_id}/edit`
                        : `/${role}/absensi/${item?.absensi_id}/edit`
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
