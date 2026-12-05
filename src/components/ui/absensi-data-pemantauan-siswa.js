"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import FormattedDate from "./formatted-date";

const SORT_OPTIONS = [
  "tanggal",
  "nama",
  "kelas",
  "pengajar",
  "hadir",
  "sakit",
  "izin",
  "alfa",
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
  statusTerakhir: true,
  edit: true,
  hubungiPengajar: true,
  hubungiSiswa: false,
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

export default function AbsensiDataPemantauanSiswa({
  status = "Status Terakhir",
  data = [],
  sortBy: initialSortBy = "tanggal",
  role = "admin",
  showFields = {},
}) {
  const [sortBy, setSortBy] = useState(initialSortBy);

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  const sortOptions = SORT_OPTIONS.filter((option) => fields[option]);

  const activeSortBy = useMemo(
    () => (sortOptions.includes(sortBy) ? sortBy : sortOptions[0] || ""),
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

    return items.toSorted(
      (a, b) => toNumber(b?.[activeSortBy]) - toNumber(a?.[activeSortBy]),
    );
  }, [data, activeSortBy]);

  return (
    <section>
      {sortOptions.length > 0 && (
        <>
          <label htmlFor="absensi-pemantauan-sort">Urutkan:</label>{" "}
          <select
            id="absensi-pemantauan-sort"
            value={activeSortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            {sortOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </>
      )}

      {sortedData.length === 0 ? (
        <p>Belum ada data pemantauan.</p>
      ) : (
        <ol>
          {sortedData.map((item, index) => (
            <li key={item?.pemantauan_id ?? item?.siswa_id ?? index}>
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

              {fields.hubungiSiswa === true && (
                <>
                  {" | "}
                  <Link
                    href={`/${role === "pengajar" ? "pengajar" : "admin"}/laporan/hubungi-siswa/${encodeURIComponent(
                      item?.pengajarId ?? item?.pengajar_id ?? "",
                    )}?siswaId=${encodeURIComponent(
                      item?.siswa_id ?? "",
                    )}&kelasId=${encodeURIComponent(item?.kelas_id ?? "")}`}
                  >
                    Hubungi Siswa
                  </Link>
                </>
              )}

              {fields.statusTerakhir && (
                <>
                  {" | "}
                  {status}:{" "}
                  {STATUS_LABELS[
                    String(item?.statusTerakhir || "").toLowerCase()
                  ] || "-"}
                </>
              )}

              {fields.edit && item?.pemantauan_id && (
                <>
                  {hasVisibleInfo ? " | " : null}
                  <Link href={`/admin/pemantauan/${item.pemantauan_id}`}>
                    Edit
                  </Link>
                </>
              )}

              {fields.hubungiPengajar === true && (
                <>
                  {" | "}
                  <Link
                    href={`/admin/laporan/hubungi-pengajar/${item?.pengajar_id}?siswaId=${item?.siswa_id}&kelasId=${item?.kelas_id}`}
                  >
                    Hubungi Pengajar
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
