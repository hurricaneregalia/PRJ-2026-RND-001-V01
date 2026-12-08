"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BsThreeDots } from "react-icons/bs";

import {
  FiShuffle,
  FiCalendar,
  FiMapPin,
  FiUser,
  FiEdit2,
  FiPlus,
} from "react-icons/fi";

// ==========================================
// DEFAULT CONFIGURATION
// ==========================================

const DEFAULT_FIELDS = {
  sorting: true,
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
  { value: "ruangan", label: "Ruangan" },
  { value: "pengajar", label: "Pengajar" },
  { value: "status", label: "Status" },
];

const STATUS_LABELS = {
  aktif: "Aktif",
  nonaktif: "Tidak Aktif",
};

// ==========================================
// HELPER FUNCTIONS
// ==========================================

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

  if (status === "aktif") return 0;
  if (status === "nonaktif") return 1;

  return 2;
}

// ==========================================
// MAIN COMPONENT
// ==========================================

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

  const sortOptions = SORT_OPTIONS;

  const activeSortBy = useMemo(
    () =>
      sortOptions.some((option) => option.value === sortBy) ? sortBy : "kelas",
    [sortBy],
  );
  // ==========================================
  // SORT DATA
  // ==========================================

  const sortedData = useMemo(() => {
    const items = Array.isArray(data) ? [...data] : [];

    if (!activeSortBy) return items;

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
        return (
          statusRank(a?.status_jadwal) - statusRank(b?.status_jadwal) ||
          compareKelas(a, b)
        );
      }

      return compareKelas(a, b);
    });
  }, [data, activeSortBy]);

  // ==========================================
  // SUMMARY
  // ==========================================

  const totalJadwal = sortedData.filter((item) => item?.jadwal_id).length;

  const totalBelumJadwal = sortedData.length - totalJadwal;

  const getPengajarHref = (id) =>
    role === "pengajar" ? "/pengajar/profil" : `/${role}/users/${id}`;

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="space-y-4">
      {/* SORTING */}
      {fields.sorting && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex items-center gap-2 text-sm text-base-content/60">
            <FiShuffle size={16} />
            <span>Urutkan</span>
          </div>

          <select
            id={secId}
            value={activeSortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className="select select-bordered select-sm w-auto max-w-40 bg-base-100"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* LIST */}
      {sortedData.length === 0 ? (
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 px-5 py-12 text-center">
          <FiCalendar size={32} className="mx-auto mb-3 text-base-content/30" />

          <h3 className="font-semibold text-base-content">Belum Ada Jadwal</h3>

          <p className="mt-1 text-sm text-base-content/50">
            Data jadwal kelas belum tersedia.
          </p>
        </div>
      ) : (
        <ul className="list bg-base-200 rounded-box">
          {sortedData.map((item, index) => {
            const hasSchedule = Boolean(item?.jadwal_id);

            const status = String(item?.status_jadwal || "").toLowerCase();

            return (
              <li
                key={item?.jadwal_id ?? `kelas-${item?.kelas_id ?? index}`}
                className="list-row items-start gap-2"
              >
                {/* NUMBER */}
                <div className="flex flex-col  items-center justify-center space-y-2">
                  <div className="font-thin tabular-nums ">
                    {String(index + 1).padStart(2, "0")}.
                  </div>
                  <div>
                    {fields.status && (
                      <span>
                        {hasSchedule ? (
                          <span
                            className={`inline-block size-2.5 rounded-full ${
                              status === "aktif"
                                ? "bg-success"
                                : status === "nonaktif"
                                  ? "bg-error"
                                  : "bg-base-300"
                            }`}
                            title={status === "aktif" ? "Online" : "Offline"}
                            aria-label={
                              status === "aktif" ? "Online" : "Offline"
                            }
                          />
                        ) : (
                          <span className="inline-block size-2.5 rounded-full bg-error"></span>
                        )}
                      </span>
                    )}
                  </div>
                </div>

                {/* MAIN CONTENT */}
                <div className="list-col-grow min-w-0 space-y-2">
                  {/* CLASS NAME */}
                  {fields.kelas && (
                    <div className="min-w-0">
                      {item?.kelas_id ? (
                        <div className=" flex gap-2 items-center">
                          <Link
                            href={`/${role}/kelas/${item.kelas_id}`}
                            className="block truncate font-semibold w-fit text-base-content hover:text-primary"
                          >
                            {item?.nama_kelas || "-"}
                          </Link>
                        </div>
                      ) : (
                        <p className="font-semibold text-base-content">
                          {item?.nama_kelas || "-"}
                        </p>
                      )}
                    </div>
                  )}

                  {/* SCHEDULE INFORMATION */}
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    {fields.hari &&
                      hasSchedule &&
                      item?.hari &&
                      item?.jam_mulai &&
                      item?.jam_selesai && (
                        <div className="flex items-center gap-2 text-xs text-base-content/60">
                          <FiCalendar size={14} className="shrink-0" />

                          <span>
                            {item.hari}, {item.jam_mulai} - {item.jam_selesai}
                          </span>
                        </div>
                      )}
                    {fields.ruangan && hasSchedule && item?.ruangan && (
                      <div className="flex items-center gap-2 text-xs text-base-content/60">
                        <FiMapPin size={14} className="shrink-0" />

                        <span>{item.ruangan}</span>
                      </div>
                    )}

                    {fields.pengajar && (
                      <div className="flex items-center gap-2 text-xs text-base-content/60">
                        <FiUser size={14} className="shrink-0" />

                        {item?.pengajar_id ? (
                          <Link
                            href={getPengajarHref(item.pengajar_id)}
                            className="truncate hover:text-primary"
                          >
                            {item?.nama_pengajar || "-"}
                          </Link>
                        ) : (
                          <span>-</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* ACTION */}
                {fields.edit && (hasSchedule || item?.kelas_id) && (
                  <div className="flex shrink-0 items-start">
                    <div className="dropdown dropdown-top dropdown-end">
                      <div
                        tabIndex={0}
                        role="button"
                        className="btn border-base-300 btn-square btn-sm"
                        aria-label="Menu aksi jadwal"
                        aria-haspopup="menu"
                        title="Menu aksi jadwal"
                      >
                        <BsThreeDots size={17} />
                      </div>

                      <ul
                        tabIndex={-1}
                        className="menu dropdown-content bg-base-100 rounded-box z-1 w-52 p-2 shadow-sm"
                      >
                        {hasSchedule ? (
                          <>
                            {role === "admin" && (
                              <li>
                                <Link
                                  href={`/${role}/jadwal/${item.jadwal_id}`}
                                >
                                  Detail Jadwal
                                </Link>
                              </li>
                            )}

                            <li>
                              <Link
                                href={`/${role}/jadwal/${item.jadwal_id}/edit`}
                              >
                                Edit
                              </Link>
                            </li>
                          </>
                        ) : (
                          <>
                            <li>
                              <Link
                                href={`/${role}/jadwal/tambah?kelas_id=${item.kelas_id}`}
                              >
                                Buat Jadwal
                              </Link>
                            </li>
                          </>
                        )}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
