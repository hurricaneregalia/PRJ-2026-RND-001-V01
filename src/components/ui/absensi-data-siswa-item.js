import Link from "next/link";

import FormattedDate from "./formatted-date";

import {
  FiBookOpen,
  FiCalendar,
  FiEdit2,
  FiPercent,
  FiUser,
} from "react-icons/fi";
import { LuListChecks } from "react-icons/lu";
import { GoDotFill, GoListOrdered } from "react-icons/go";
import { HiOutlineIdentification } from "react-icons/hi";

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

const FAST_VIEW_COLORS = {
  hadir: "bg-success/10 text-success-content",
  sakit: "bg-info/10 text-info-content",
  izin: "bg-warning/10 text-warning-content",
  alfa: "bg-error/10 text-error-content",
  persentase: "bg-success/10 text-success-content",
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function formatTanggal(value) {
  const text = String(value || "").slice(0, 10);
  const match = text.match(DATE_PATTERN);

  if (!match) {
    return null;
  }

  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return text;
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

function getStatusLabel(value) {
  return STATUS_LABELS[String(value || "").toLowerCase()] || "-";
}

function getStatusColor(value) {
  const key = String(value || "").toLowerCase();
  return FAST_VIEW_COLORS[key] || "bg-base-300 text-base-content";
}

export default function AbsensiDataSiswaItem({
  item,
  index,
  fields,
  role,
  status,
  editMode,
  fastViewKey,
  hasVisibleInfo,
}) {
  const itemKey = item?.absensi_id ?? item?.siswa_id ?? index;
  const siswaHref = `/${role}/siswa/${item?.siswa_id}`;
  const kelasHref = `/${role}/kelas/${item?.kelas_id}`;
  const pengajarHref = `/${role}/users/${item?.pengajar_id}`;

  const isPersentaseView = fastViewKey === "persentase";
  const fastViewColor = FAST_VIEW_COLORS[fastViewKey] || FAST_VIEW_COLORS.hadir;
  const fastViewLabel = isPersentaseView
    ? "Kehadiran"
    : STATUS_LABELS[fastViewKey];
  const fastViewValue = isPersentaseView
    ? formatPersentaseKehadiran(item)
    : toNumber(item?.[fastViewKey]);

  const tanggalAbsensi = formatTanggal(item?.tanggal);

  return (
    <div className="collapse collapse-arrow accordion-data-siswa rounded-2xl border border-base-300 bg-base-100 [&.accordion-data-siswa>.collapse-title:after]:top-6">
      <input
        type="radio"
        name="absensi-data-siswa"
        defaultChecked={index === 0}
        aria-label={`Absensi ${item?.nama || "-"}`}
        className="p-0"
      />

      {/* STUDENT IDENTITY */}
      <div className="collapse-title flex items-start justify-between gap-3 p-2 [.accordion-data-siswa:has(>input:checked)_&]:after:hidden">
        <div
          className="flex min-w-0 flex-1 items-start gap-3 p-2"
          id={`title-${itemKey}`}
        >
          <div className="min-w-0 flex-1">
            <div className="text-4xl font-thin opacity-30 tabular-nums">
              {index < 9 ? <span>0{index + 1}</span> : index + 1}
            </div>

            <div className="w-full flex items-center justify-between">
              <div className="min-w-0">
                {fields.nama && (
                  <div className="truncate text-md mb-2 font-bold text-base-content flex gap-2 items-center">
                    {item?.siswa_id ? (
                      <Link href={siswaHref} className="transition-colors">
                        {item?.nama || "-"}
                      </Link>
                    ) : (
                      item?.nama || "-"
                    )}
                    <div
                      className={`badge badge-soft badge-primary badge-sm flex gap-1 items-center ${getStatusColor(
                        item?.statusKehadiran,
                      )}`}
                    >
                      <GoDotFill
                        className={`text-${getStatusColor(
                          item?.statusKehadiran,
                        )}-content`}
                      />{" "}
                      {getStatusLabel(item?.statusKehadiran)}
                    </div>
                  </div>
                )}

                <div className=" grid grid-cols-1 gap-1">
                  {fields.nis && (
                    <p className="text-xs text-base-content/50 flex gap-2 items-center">
                      <HiOutlineIdentification className="shrink-0" />{" "}
                      {item?.nis || "-"}
                    </p>
                  )}
                  <p className="text-xs text-base-content/50 flex gap-2 items-center">
                    <FiBookOpen className="shrink-0" />

                    {item?.kelas_id ? (
                      <Link
                        href={kelasHref}
                        className="font-medium text-base-content/70"
                      >
                        {item?.kelas || "-"}
                      </Link>
                    ) : (
                      item?.kelas || "-"
                    )}
                  </p>
                  <p className="text-xs text-base-content/50 flex gap-2 items-center">
                    <FiCalendar className="shrink-0" />
                    {tanggalAbsensi ? (
                      <FormattedDate date={tanggalAbsensi} />
                    ) : (
                      "-"
                    )}
                  </p>
                </div>
              </div>

              <div
                id={`fast-view-${itemKey}`}
                className={`flex items-center justify-center ${fastViewColor} rounded-xl py-2 w-20 gap-2`}
              >
                <div className={`aspect-square tabular-nums text-center `}>
                  <p>{fastViewLabel}</p>
                  <p className=" text-2xl font-bold opacity-80">
                    {fastViewValue}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="collapse-content" id={`content-${itemKey}`}>
        <div className="grid grid-cols-1 gap-4 mt-4">
          {/* ATTENDANCE SUMMARY */}
          {(fields.hadir || fields.sakit || fields.izin || fields.alfa) && (
            <div className="grid grid-cols-4 gap-2">
              {fields.hadir && (
                <div className="rounded-xl bg-success/10 p-2 text-center text-success-content">
                  <p className="text-[10px] font-medium">Hadir</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {toNumber(item?.hadir)}
                  </p>
                </div>
              )}

              {fields.sakit && (
                <div className="rounded-xl bg-info/10 p-2 text-center text-info-content">
                  <p className="text-[10px] font-medium">Sakit</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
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
                  <p className="text-[10px] font-medium">Alfa</p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {toNumber(item?.alfa)}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ADDITIONAL INFORMATION */}
          {(fields.persentaseKehadiran || fields.pengajar) && (
            <div className="grid grid-cols-1 gap-1">
              {fields.persentaseKehadiran && (
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                  <div className="flex items-center gap-2">
                    <FiPercent size={14} className="shrink-0" /> Persentase
                    Kehadiran:
                  </div>
                  <span className="truncate">
                    <span className="font-bold btn px-2 py-0 bg-base-300/50 btn-xs tabular-nums">
                      {formatPersentaseKehadiran(item)}
                    </span>
                  </span>
                </div>
              )}

              {fields.pengajar && (
                <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-base-content/60">
                  <div className="flex items-center gap-2">
                    <FiUser size={14} className="shrink-0" /> Pengajar:
                  </div>
                  <span className="truncate">
                    {item?.pengajar_id ? (
                      <Link
                        href={pengajarHref}
                        className="font-bold btn px-2 py-0 bg-base-300/50 btn-xs"
                      >
                        {item?.pengajar || "-"}
                      </Link>
                    ) : (
                      item?.pengajar || "-"
                    )}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ACTIONS */}
          {fields.edit &&
            item?.siswa_id &&
            (editMode === "siswa" || item?.absensi_id) && (
              <div
                className={`flex flex-wrap items-center gap-2 ${
                  hasVisibleInfo ? "border-t border-base-300 pt-2" : ""
                }`}
              >
                <Link
                  href={
                    editMode === "siswa"
                      ? `/${role}/siswa/${encodeURIComponent(item.siswa_id)}`
                      : `/${role}/absensi/siswa/${item.siswa_id}/edit?absensi_id=${item.absensi_id}`
                  }
                  className="btn btn-sm btn-outline btn-info gap-1.5"
                >
                  <FiEdit2 size={13} />
                  Edit
                </Link>
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
