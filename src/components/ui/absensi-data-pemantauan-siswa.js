"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import FormattedDate from "./formatted-date";

import {
  FiShuffle,
  FiCalendar,
  FiUser,
  FiBookOpen,
  FiEdit2,
  FiMessageCircle,
} from "react-icons/fi";
import { BsChevronDown, BsThreeDots } from "react-icons/bs";
import { FaArrowRightLong, FaChevronDown, FaWhatsapp } from "react-icons/fa6";
import { IoChevronDownSharp } from "react-icons/io5";
import { LuListChecks } from "react-icons/lu";

// ==========================================
// DEFAULT CONFIGURATION
// ==========================================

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

const SORT_LABELS = {
  tanggal: "Tanggal",
  nama: "Nama Siswa",
  kelas: "Kelas",
  pengajar: "Pengajar",
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

const DEFAULT_FIELDS = {
  pengurutan: true,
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

const STATUS_CONFIG = {
  hadir: {
    label: "Hadir",
    color: "bg-success/15 text-success",
    dot: "bg-success",
  },
  sakit: {
    label: "Sakit",
    color: "bg-info/15 text-info",
    dot: "bg-info",
  },
  izin: {
    label: "Izin",
    color: "bg-warning/15 text-warning",
    dot: "bg-warning",
  },
  alfa: {
    label: "Alfa",
    color: "bg-error/15 text-error",
    dot: "bg-error",
  },
};

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatTanggal(value) {
  const text = String(value || "");
  return text ? text.slice(0, 10) : "-";
}

function getStatusConfig(value) {
  const status = String(value || "").toLowerCase();

  return (
    STATUS_CONFIG[status] || {
      label: value || "-",
      color: "bg-base-300 text-base-content",
      dot: "bg-base-content/40",
    }
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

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
              Pemantauan Absensi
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
      {fields.pengurutan && sortOptions.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex items-center gap-2 text-sm text-base-content/60">
            <FiShuffle size={16} />
            <span>Urutkan</span>
          </div>

          <select
            id="absensi-pemantauan-sort"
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
          {sortedData.map((item, index) => {
            const statusConfig = getStatusConfig(item?.statusTerakhir);

            const siswaHref = `/${role}/siswa/${item?.siswa_id}`;

            const kelasHref = `/${role}/kelas/${item?.kelas_id}`;

            const pengajarHref = `/${role}/users/${item?.pengajar_id}`;

            const hubungiSiswaHref = `/${role === "pengajar" ? "pengajar" : "admin"}/laporan/hubungi-siswa/${encodeURIComponent(
              item?.pengajarId ?? item?.pengajar_id ?? "",
            )}?siswaId=${encodeURIComponent(
              item?.siswa_id ?? "",
            )}&kelasId=${encodeURIComponent(item?.kelas_id ?? "")}`;

            const hubungiPengajarHref = `/admin/laporan/hubungi-pengajar/${item?.pengajar_id}?siswaId=${item?.siswa_id}&kelasId=${item?.kelas_id}`;

            return (
              <div
                key={item?.pemantauan_id ?? item?.siswa_id ?? index}
                className="collapse rounded-2xl border border-base-300 bg-base-100"
              >
                <input
                  type="radio"
                  name="absensi-pemantauan-siswa"
                  defaultChecked={index === 0}
                  aria-label={`Absensi ${item?.nama || "-"}`}
                  className="p-0"
                />

                {/* STUDENT IDENTITY */}
                <div className="collapse-title flex items-start justify-between gap-3 p-2">
                  <div
                    className="flex min-w-0 flex-1 items-start gap-3 p-2"
                    id={`title-${item.siswa_id}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className=" flex justify-between items-center">
                        <div className="text-4xl font-thin opacity-30 tabular-nums">
                          0{index + 1}
                        </div>

                        <button
                          className="btn border-base-300 btn-square btn-xs"
                          id={`accordion-btn-${item.siswa_id}`}
                        >
                          <FaChevronDown />
                        </button>
                      </div>
                      <div className="w-full flex items-center justify-between">
                        <div>
                          {fields.nama && (
                            <div className="truncate text-sm font-bold text-base-content">
                              {item?.siswa_id ? (
                                <Link
                                  href={siswaHref}
                                  className="transition-colors hover:text-info"
                                >
                                  {item?.nama || "-"}
                                </Link>
                              ) : (
                                item?.nama || "-"
                              )}
                            </div>
                          )}

                          {fields.nis && item?.nis && (
                            <p className="mt-0.5 text-xs text-base-content/50">
                              NIS: {item.nis}
                            </p>
                          )}
                        </div>
                        <div id={`fast-view-${item.siswa_id}`}>
                          {fields.hadir && (
                            <div className="rounded-xl bg-success/10 p-2 text-center text-success-content">
                              <span className="text-xs  ">
                                Hadir {toNumber(item?.hadir)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {fields.tanggal && item?.tanggal && (
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-base-content/50">
                          <FiCalendar size={12} />
                          <FormattedDate date={formatTanggal(item.tanggal)} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className=" grid grid-cols-1 gap-4 collapse-content p-2"
                  id={`content-${item.siswa_id}`}
                >
                  {/* ATTENDANCE SUMMARY */}
                  {(fields.hadir ||
                    fields.sakit ||
                    fields.izin ||
                    fields.alfa) && (
                    <div className="grid grid-cols-4 gap-2">
                      {fields.hadir && (
                        <div className="rounded-xl bg-success/10 p-2 text-center text-success-content">
                          <p className="text-[10px] font-medium ">Hadir</p>
                          <p className="mt-1 text-lg font-bold tabular-nums">
                            {toNumber(item?.hadir)}
                          </p>
                        </div>
                      )}

                      {fields.sakit && (
                        <div className="rounded-xl bg-info/10 p-2 text-center text-info-content">
                          <p className="text-[10px] font-medium ">Sakit</p>
                          <p className="mt-1 text-lg font-bold tabular-nums ">
                            {toNumber(item?.sakit)}
                          </p>
                        </div>
                      )}

                      {fields.izin && (
                        <div className="rounded-xl bg-warning/10 p-2 text-center text-warning-content">
                          <p className="text-[10px] font-medium">Izin</p>
                          <p className="mt-1 text-lg font-bold tabular-nums">
                            {toNumber(item?.izin)}
                          </p>
                        </div>
                      )}

                      {fields.alfa && (
                        <div className="rounded-xl bg-error/10 p-2 text-center text-error-content">
                          <p className="text-[10px] font-medium ">Alfa</p>
                          <p className="mt-1 text-lg font-bold tabular-nums">
                            {toNumber(item?.alfa)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  {/* CLASS & TEACHER INFORMATION */}
                  {(fields.kelas || fields.pengajar) && (
                    <div className="grid grid-cols-1 gap-1">
                      {fields.statusTerakhir && item?.statusTerakhir && (
                        <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                          <div className="flex items-center gap-2">
                            <LuListChecks size={14} className="shrink-0" />{" "}
                            Absensi Terakhir:{" "}
                          </div>
                          <span className="truncate">{item.label}</span>
                        </div>
                      )}

                      {fields.kelas && item?.kelas && (
                        <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                          <div className="flex items-center gap-2">
                            <FiBookOpen size={14} className="shrink-0" />{" "}
                            Kelas:{" "}
                          </div>
                          <span className="truncate">
                            {item?.kelas_id ? (
                              <Link
                                href={kelasHref}
                                className="font-medium btn btn-outline border border-base-300 btn-xs"
                              >
                                {item.kelas}
                              </Link>
                            ) : (
                              item.kelas
                            )}
                          </span>
                        </div>
                      )}
                      {fields.pengajar && item?.pengajar && (
                        <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                          <div className="flex items-center gap-2">
                            <FiUser size={14} className="shrink-0" />
                            Guru:{" "}
                          </div>
                          <span className="truncate">
                            {item?.pengajar_id ? (
                              <Link
                                href={pengajarHref}
                                className="font-medium btn btn-outline border border-base-300 btn-xs"
                              >
                                {item.pengajar}
                              </Link>
                            ) : (
                              item.pengajar
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                  {/* ACTIONS */}
                  {(fields.edit ||
                    fields.hubungiPengajar ||
                    fields.hubungiSiswa) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {fields.edit && item?.pemantauan_id && (
                        <Link
                          href={`/admin/pemantauan/${item.pemantauan_id}`}
                          className="btn btn-sm btn-outline btn-info gap-1.5"
                        >
                          <FiEdit2 size={13} />
                          Edit
                        </Link>
                      )}

                      {fields.hubungiPengajar && (
                        <div className=" flex items-center justify-between w-full">
                          <div className=" flex gap-2 items-center">
                            Hubungi Pengajar <FaArrowRightLong />
                          </div>
                          <Link
                            href={hubungiPengajarHref}
                            className="btn btn-success gap-2 w-fit rounded-full flex items-center"
                          >
                            <FaWhatsapp className=" text-2xl" /> WA
                          </Link>
                        </div>
                      )}

                      {fields.hubungiSiswa && (
                        <div className=" flex items-center justify-between w-full">
                          <div className=" flex gap-2 items-center">
                            Hubungi Siswa <FaArrowRightLong />
                          </div>
                          <Link
                            href={hubungiSiswaHref}
                            className="btn btn-success gap-2 w-fit rounded-full flex items-center"
                          >
                            <FaWhatsapp className=" text-2xl" /> WA
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
