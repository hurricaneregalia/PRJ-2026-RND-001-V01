"use client";

import {
  FiAlertTriangle,
  FiBookOpen,
  FiBriefcase,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiHash,
  FiPercent,
  FiThermometer,
  FiUser,
  FiXCircle,
} from "react-icons/fi";

import FormattedDate from "./formatted-date";
import {
  formatTanggal,
  toNumber,
} from "./absensi-data-pemantauan-siswa-config";

// ==========================================
// STATUS SISWA
// Ambang: alfa lebih dari 2 kali dalam 30 hari berjalan.
// Nilai item.alfa berasal dari rekap 30 hari di halaman admin.
// ==========================================

const BATAS_ALFA = 2;

const STATUS_SISWA = {
  normal: {
    label: "Normal",
    className: "badge-success",
    icon: FiCheckCircle,
  },
  dipantau: {
    label: "Dipantau",
    className: "badge-error",
    icon: FiXCircle,
  },
};

function statusSiswa(item) {
  return toNumber(item?.alfa) > BATAS_ALFA ? "dipantau" : "normal";
}

const STATUS_KEHADIRAN = {
  hadir: {
    label: "Hadir",
    className: "bg-success/10 text-success",
  },
  sakit: {
    label: "Sakit",
    className: "bg-info/10 text-info",
  },
  izin: {
    label: "Izin",
    className: "bg-warning/10 text-warning",
  },
  alfa: {
    label: "Alfa",
    className: "bg-error/10 text-error",
  },
};

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function AbsensiDataStatusSiswa({
  data = [],
  statusResolver = null,
  className = "",
}) {
  const items = Array.isArray(data) ? data : [];

  if (items.length === 0) {
    return (
      <div
        className={`rounded-3xl bg-base-100 px-4 py-10 text-center ${className}`}
      >
        <p className="text-base font-medium text-base-content">
          Belum Ada Data
        </p>

        <p className="mt-1 text-xs text-base-content/50">
          Ringkasan status kehadiran siswa belum tersedia.
        </p>
      </div>
    );
  }

  return (
    <div className={`rounded-3xl bg-base-100 p-2 sm:p-4 ${className}`}>
      {items.map((item, index) => {
        const status = statusResolver
          ? statusResolver(item)
          : statusSiswa(item);
        const statusItem = STATUS_SISWA[status] || STATUS_SISWA.normal;

        return (
          <AbsensiStatusSiswaItem
            key={item?.siswa_id ?? index}
            item={item}
            index={index}
            status={statusItem}
          />
        );
      })}
    </div>
  );
}

// ==========================================
// LIST ITEM
// ==========================================

function AbsensiStatusSiswaItem({ item, status, index }) {
  const StatusIcon = status.icon || FiAlertTriangle;

  const hadir = toNumber(item?.hadir);
  const sakit = toNumber(item?.sakit);
  const izin = toNumber(item?.izin);
  const alfa = toNumber(item?.alfa);

  const total = hadir + sakit + izin + alfa;
  const persentase = total > 0 ? Math.round((hadir / total) * 100) : null;

  const tanggal = item?.tanggal ?? null;
  const statusHariIni =
    STATUS_KEHADIRAN[String(item?.statusHariIni || "").toLowerCase()] || null;

  return (
    <div className="border-t border-base-300/60 py-2 first:border-t-0">
      <div> {index < 9 ? <span>0{index + 1}</span> : index + 1}</div>
      <InfoRow
        icon={FiUser}
        label={item?.nama || "-"}
        bold
        value={
          <span
            className={`badge badge-sm gap-1 rounded-full  font-medium ${status.className}`}
          >
            <StatusIcon aria-hidden="true" />
            {status.label}
          </span>
        }
      />

      <InfoRow icon={FiHash} label="NIS" value={item?.nis || "-"} />

      <InfoRow icon={FiBookOpen} label="Kelas" value={item?.kelas || "-"} />

      <InfoRow
        icon={FiCalendar}
        label={tanggal ? <FormattedDate date={formatTanggal(tanggal)} /> : "-"}
        value={
          statusHariIni ? (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusHariIni.className}`}
            >
              {statusHariIni.label}
            </span>
          ) : (
            "-"
          )
        }
      />

      <InfoRow icon={FiCheckCircle} label="Hadir" value={hadir} />

      <InfoRow icon={FiThermometer} label="Sakit" value={sakit} />

      <InfoRow icon={FiClock} label="Izin" value={izin} />

      <InfoRow icon={FiXCircle} label="Alfa" value={alfa} />

      <InfoRow
        icon={FiPercent}
        label="Kehadiran"
        value={persentase === null ? "-" : `${persentase}%`}
      />

      <InfoRow
        icon={FiBriefcase}
        label="Pengajar"
        value={item?.pengajar || "-"}
      />
    </div>
  );
}

// ==========================================
// ROW
// ==========================================

function InfoRow({ icon: Icon, label, value = null, bold = false }) {
  return (
    <div className="flex items-center gap-3 py-1.5 text-sm">
      <Icon
        size={16}
        className="shrink-0 text-base-content/50"
        aria-hidden="true"
      />

      <span
        className={`min-w-0 flex-1 truncate ${
          bold ? "font-semibold text-base-content" : "text-base-content/60"
        }`}
      >
        {label}
      </span>

      {value !== null && value !== undefined && (
        <span className="max-w-[45%] shrink-0 truncate text-right font-medium text-base-content">
          {value}
        </span>
      )}
    </div>
  );
}
