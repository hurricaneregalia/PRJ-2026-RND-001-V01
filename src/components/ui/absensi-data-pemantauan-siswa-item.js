import Link from "next/link";

import FormattedDate from "./formatted-date";

import {
  FiCalendar,
  FiUser,
  FiBookOpen,
  FiEdit2,
  FiPercent,
} from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa6";
import { LuListChecks } from "react-icons/lu";
import { MdOutlineEdit } from "react-icons/md";

import {
  FAST_VIEW_COLORS,
  SORT_LABELS,
  formatTanggal,
  getStatusConfig,
  toNumber,
} from "./absensi-data-pemantauan-siswa-config";

// ==========================================
// ATTENDANCE ITEM
// ==========================================

export default function AbsensiDataPemantauanSiswaItem({
  item,
  index,
  fields,
  role,
  fastViewKey,
}) {
  const fastViewValue = item?.[fastViewKey];
  const fastViewAvailable =
    fastViewValue !== null && fastViewValue !== undefined;
  const fastViewColor = FAST_VIEW_COLORS[fastViewKey] || FAST_VIEW_COLORS.hadir;
  const itemKey = item?.absensi_id ?? item?.siswa_id ?? index;

  const siswaHref = `/${role}/siswa/${item?.siswa_id}`;

  const kelasHref = `/${role}/kelas/${item?.kelas_id}`;

  const pengajarHref = `/${role}/users/${item?.pengajar_id}`;

  const hubungiSiswaHref = `/${role === "pengajar" ? "pengajar" : "admin"}/laporan/hubungi-siswa/${encodeURIComponent(
    item?.pengajarId ?? item?.pengajar_id ?? "",
  )}?siswaId=${encodeURIComponent(
    item?.siswa_id ?? "",
  )}&kelasId=${encodeURIComponent(item?.kelas_id ?? "")}`;

  const hubungiPengajarHref = `/admin/laporan/hubungi-pengajar/${item?.pengajar_id}?siswaId=${item?.siswa_id}&kelasId=${item?.kelas_id}`;

  const editAbsensiHref = item?.absensi_id
    ? `/admin/absensi/${item.absensi_id}/edit`
    : null;

  const totalKehadiran =
    toNumber(item?.hadir) +
    toNumber(item?.izin) +
    toNumber(item?.sakit) +
    toNumber(item?.alfa);
  const persentaseKehadiran =
    totalKehadiran > 0
      ? Math.round((toNumber(item?.hadir) / totalKehadiran) * 100)
      : null;

  return (
    <div className="collapse collapse-arrow accordion-pemantauan rounded-2xl overflow-hidden bg-base-200 [&.accordion-pemantauan>.collapse-title:after]:top-6">
      <input
        type="radio"
        name="absensi-pemantauan-siswa"
        defaultChecked={index === 0}
        aria-label={`Absensi ${item?.nama || "-"}`}
        className="p-0"
      />

      {/* STUDENT IDENTITY */}
      <div className="collapse-title flex items-start justify-between gap-3 p-2 [.accordion-pemantauan:has(>input:checked)_&]:after:hidden">
        <div
          className="flex min-w-0 flex-1 items-start gap-3 p-2"
          id={`title-${item.siswa_id}`}
        >
          <div className="min-w-0 flex-1">
            <div className=" flex justify-between items-center">
              <div className="text-4xl font-thin opacity-30 tabular-nums">
                0{index + 1}
              </div>
            </div>
            <div className="w-full flex items-center justify-between">
              <div>
                {fields.nama && (
                  <div className="truncate text-sm font-bold text-base-content">
                    {item?.siswa_id ? (
                      <Link href={siswaHref} className="transition-colors ">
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
              <div
                id={`fast-view-${itemKey}`}
                className={`flex items-center justify-center bg-base-100 ${fastViewColor} rounded-xl py-2 w-20 gap-2`}
              >
                {fastViewAvailable && (
                  <div className="aspect-square tabular-nums text-center">
                    <p>{SORT_LABELS[fastViewKey]}</p>
                    <p className="text-2xl font-bold opacity-80">
                      {toNumber(fastViewValue)}
                    </p>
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

      <div className=" collapse-content " id={`content-${item.siswa_id}`}>
        <div className="grid grid-cols-1 gap-4 mt-4">
          {/* ATTENDANCE SUMMARY */}
          {(fields.hadir || fields.sakit || fields.izin || fields.alfa) && (
            <div className="grid grid-cols-4 gap-2">
              {fields.hadir && (
                <div className="rounded-xl bg-base-100 p-2 text-center text-success-content">
                  <p className="text-[10px] font-medium ">Hadir</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {toNumber(item?.hadir)}
                  </p>
                </div>
              )}

              {fields.sakit && (
                <div className="rounded-xl bg-base-100 p-2 text-center text-info-content">
                  <p className="text-[10px] font-medium ">Sakit</p>
                  <p className="mt-1 text-lg font-bold tabular-nums ">
                    {toNumber(item?.sakit)}
                  </p>
                </div>
              )}

              {fields.izin && (
                <div className="rounded-xl bg-base-100 p-2 text-center text-warning-content">
                  <p className="text-[10px] font-medium">Izin</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {toNumber(item?.izin)}
                  </p>
                </div>
              )}

              {fields.alfa && (
                <div className="rounded-xl bg-base-100 p-2 text-center text-error-content">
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
                    <LuListChecks size={14} className="shrink-0" /> Absen
                    Terakhir:
                  </div>
                  <span className="truncate">
                    <Link
                      href={siswaHref}
                      className="font-bold btn px-2 py-0 bg-base-300/50 btn-xs"
                    >
                      {getStatusConfig(item?.statusTerakhir).label}
                    </Link>
                  </span>
                </div>
              )}

              {persentaseKehadiran !== null && (
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                  <div className="flex items-center gap-2">
                    <FiPercent size={14} className="shrink-0" /> Persentase
                    Kehadiran:{" "}
                  </div>
                  <span className="truncate">
                    <span className="font-bold btn px-2 py-0 bg-base-300/50 btn-xs">
                      {persentaseKehadiran}%
                    </span>
                  </span>
                </div>
              )}

              {fields.kelas && item?.kelas && (
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                  <div className="flex items-center gap-2">
                    <FiBookOpen size={14} className="shrink-0" /> Kelas:{" "}
                  </div>
                  <span className="truncate">
                    {item?.kelas_id ? (
                      <Link
                        href={kelasHref}
                        className="font-bold btn px-2 py-0 bg-base-300/50 btn-xs"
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
                    Pengajar:{" "}
                  </div>
                  <span className="truncate">
                    {item?.pengajar_id ? (
                      <Link
                        href={pengajarHref}
                        className="font-bold btn px-2 py-0 bg-base-300/50 btn-xs"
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
          {(fields.edit || fields.hubungiPengajar || fields.hubungiSiswa) && (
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
                <div className=" flex items-center justify-end w-full text-xs gap-2 mt-4">
                  <Link
                    href={hubungiPengajarHref}
                    className="btn gap-2 sm:w-fit w-full flex items-center btn-primary sm:flex-none flex-1"
                  >
                    <FaWhatsapp /> Hubungi Pengajar
                  </Link>
                </div>
              )}

              {fields.hubungiSiswa && (
                <div className=" flex items-center justify-end w-full text-xs gap-2">
                  <Link
                    href={hubungiPengajarHref}
                    className="btn gap-2 w-fit flex items-center"
                  >
                    <MdOutlineEdit /> Edit Data
                  </Link>
                  <Link
                    href={hubungiSiswaHref}
                    className="btn btn-success gap-2 w-fit rounded-full flex items-center"
                  >
                    <FaWhatsapp className=" text-2xl" /> Hubungi Siswa
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
