"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import {
  FiShuffle,
  FiUser,
  FiUsers,
  FiBookOpen,
  FiLayers,
  FiCalendar,
  FiEdit2,
} from "react-icons/fi";
import AvatarImage from "./avatar-image";

// ==========================================
// DEFAULT CONFIGURATION
// ==========================================

const DEFAULT_FIELDS = {
  sorting: true,
  nama: true,
  jenisKelamin: true,
  limitKelas: true,
  jumlahKelas: true,
  sisaKuota: true,
  statusKelas: true,
};

const SORT_OPTIONS = [
  { value: "namaAz", label: "Nama A - Z", field: "nama" },
  { value: "namaZa", label: "Nama Z - A", field: "nama" },
  {
    value: "sisaKuotaDesc",
    label: "Kuota terbesar",
    field: "sisaKuota",
  },
  {
    value: "sisaKuotaAsc",
    label: "Kuota terkecil",
    field: "sisaKuota",
  },
  {
    value: "statusKelasDesc",
    label: "Kelas terbanyak",
    field: "statusKelas",
  },
  {
    value: "statusKelasAsc",
    label: "Kelas tersedikit",
    field: "statusKelas",
  },
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function compareNama(a, b) {
  return String(a?.nama_pengajar || "").localeCompare(
    String(b?.nama_pengajar || ""),
    "id",
    {
      sensitivity: "base",
    },
  );
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function DaftarPengajar({
  data = [],
  showFields = {},
  secId = "daftar-pengajar-sort",
}) {
  const [sortBy, setSortBy] = useState("namaAz");

  // ==========================================
  // VISIBILITY CONFIGURATION
  // ==========================================

  const fields = {
    ...DEFAULT_FIELDS,
    ...(showFields || {}),
  };

  // Sorting options tetap tersedia berdasarkan
  // visibilitas informasi yang relevan.

  const sortOptions = SORT_OPTIONS.filter((option) => fields[option.field]);

  // Default sorting selalu nama A-Z.
  // Menyembunyikan area sorting tidak mengubah sorting data.

  const activeSortBy = useMemo(
    () =>
      sortOptions.some((option) => option.value === sortBy) ? sortBy : "namaAz",
    [sortOptions, sortBy],
  );

  // ==========================================
  // SORT DATA
  // ==========================================

  const sortedData = useMemo(() => {
    const items = Array.isArray(data) ? [...data] : [];

    return items.toSorted((a, b) => {
      if (activeSortBy === "namaZa") {
        return -compareNama(a, b);
      }

      if (activeSortBy === "sisaKuotaDesc") {
        return (
          toNumber(b?.sisa_kuota_kelas) - toNumber(a?.sisa_kuota_kelas) ||
          compareNama(a, b)
        );
      }

      if (activeSortBy === "sisaKuotaAsc") {
        return (
          toNumber(a?.sisa_kuota_kelas) - toNumber(b?.sisa_kuota_kelas) ||
          compareNama(a, b)
        );
      }

      if (activeSortBy === "statusKelasDesc") {
        return (
          toNumber(b?.jumlah_kelas) - toNumber(a?.jumlah_kelas) ||
          compareNama(a, b)
        );
      }

      if (activeSortBy === "statusKelasAsc") {
        return (
          toNumber(a?.jumlah_kelas) - toNumber(b?.jumlah_kelas) ||
          compareNama(a, b)
        );
      }

      return compareNama(a, b);
    });
  }, [data, activeSortBy]);

  // ==========================================
  // SUMMARY
  // ==========================================

  const totalPengajar = sortedData.length;

  const totalKelas = sortedData.reduce(
    (total, item) => total + toNumber(item?.jumlah_kelas),
    0,
  );

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <section className="space-y-4">
      {/* SUMMARY */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FiUsers size={19} />
          </div>

          <div className="min-w-0">
            <p className="text-xs text-base-content/50">Total Pengajar</p>

            <p className="text-lg font-bold text-base-content">
              {totalPengajar}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
            <FiBookOpen size={19} />
          </div>

          <div className="min-w-0">
            <p className="text-xs text-base-content/50">Total Kelas</p>

            <p className="text-lg font-bold text-base-content">{totalKelas}</p>
          </div>
        </div>
      </div>

      {/* SORTING */}
      {fields.sorting && sortOptions.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-base-300 bg-base-100 p-3">
          <div className="flex items-center gap-2 text-sm text-base-content/60">
            <FiShuffle size={16} />
            <span>Urutkan</span>
          </div>

          <select
            id={secId}
            value={activeSortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className="select select-bordered select-sm w-auto max-w-48 bg-base-100"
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
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 px-5 py-12 text-center">
          <FiUsers size={32} className="mx-auto mb-3 text-base-content/30" />

          <h3 className="font-semibold text-base-content">
            Belum Ada Pengajar
          </h3>

          <p className="mt-1 text-sm text-base-content/50">
            Data pengajar belum tersedia.
          </p>
        </div>
      ) : (
        /* ======================================
           LIST PENGAJAR
        ====================================== */

        <ul className="list bg-base-100 rounded-box shadow-md">
          {/* LIST HEADER */}
          <li className="p-4 pb-2 text-xs font-semibold uppercase tracking-wide text-base-content/50">
            Daftar Pengajar ({totalPengajar})
          </li>

          {sortedData.map((item, index) => {
            const jumlahKelas = toNumber(item?.jumlah_kelas);
            const limitKelas = toNumber(item?.limit_kelas);
            const sisaKuota = toNumber(item?.sisa_kuota_kelas);

            return (
              <li
                key={item?.user_id ?? index}
                className="list-row items-start gap-3"
              >
                {/* NUMBER */}
                <div className="flex items-center justify-center pt-1">
                  <span className="text-3xl font-thin tabular-nums text-base-content/30">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>

                {/* AVATAR ICON */}
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  {item?.photo_url ? (
                    <AvatarImage
                      src={item.photo_url}
                      alt={
                        item?.nama_pengajar || item?.user_id || "Foto pengajar"
                      }
                      size={10}
                      priority={true}
                    />
                  ) : (
                    <FiUser size={21} />
                  )}
                </div>

                {/* MAIN CONTENT */}
                <div className="list-col-grow min-w-0 space-y-2">
                  {/* NAME */}
                  {fields.nama && (
                    <div className="min-w-0">
                      {item?.user_id ? (
                        <Link
                          href={`/admin/users/${item.user_id}`}
                          className="block truncate font-semibold text-base-content transition-colors hover:text-primary"
                        >
                          {item?.nama_pengajar || "-"}
                        </Link>
                      ) : (
                        <p className="font-semibold text-base-content">
                          {item?.nama_pengajar || "-"}
                        </p>
                      )}

                      {fields.jenisKelamin && item?.jenis_kelamin && (
                        <p className="mt-0.5 text-xs text-base-content/50">
                          {item.jenis_kelamin}
                        </p>
                      )}
                    </div>
                  )}

                  {/* GENDER WHEN NAME IS HIDDEN */}
                  {!fields.nama &&
                    fields.jenisKelamin &&
                    item?.jenis_kelamin && (
                      <div className="text-xs text-base-content/60">
                        {item.jenis_kelamin}
                      </div>
                    )}

                  {/* INFORMATION */}
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    {/* LIMIT KELAS */}
                    {fields.limitKelas && (
                      <div className="flex items-center gap-2 text-xs text-base-content/60">
                        <FiLayers size={14} className="shrink-0" />

                        <span>Limit Kelas: {limitKelas}</span>
                      </div>
                    )}

                    {/* JUMLAH KELAS */}
                    {fields.jumlahKelas && (
                      <div className="flex items-center gap-2 text-xs text-base-content/60">
                        <FiBookOpen size={14} className="shrink-0" />

                        <span>Jumlah Kelas: {jumlahKelas}</span>
                      </div>
                    )}

                    {/* SISA KUOTA */}
                    {fields.sisaKuota && (
                      <div className="flex items-center gap-2 text-xs text-base-content/60">
                        <FiCalendar size={14} className="shrink-0" />

                        <span>Sisa Kuota: {sisaKuota} Kelas</span>
                      </div>
                    )}

                    {/* STATUS KELAS */}
                    {fields.statusKelas && (
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`size-2 shrink-0 rounded-full ${
                            sisaKuota > 0 ? "bg-success" : "bg-error"
                          }`}
                        />

                        <span
                          className={
                            sisaKuota > 0 ? "text-success" : "text-error"
                          }
                        >
                          {sisaKuota === 0 ? "Kuota Penuh" : "Kuota Tersedia"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* ACTION */}
                {item?.user_id && (
                  <div className="flex shrink-0 items-start">
                    <Link
                      href={`/admin/users/${item.user_id}`}
                      className="btn btn-ghost btn-square btn-sm text-primary"
                      aria-label={`Lihat profil ${item?.nama_pengajar || "pengajar"}`}
                      title="Lihat profil"
                    >
                      <FiEdit2 size={17} />
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* FOOTER */}
      {sortedData.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs text-base-content/50">
            Menampilkan {totalPengajar} pengajar
          </span>

          <span className="text-xs text-base-content/50">
            {totalKelas} kelas terdaftar
          </span>
        </div>
      )}
    </section>
  );
}
