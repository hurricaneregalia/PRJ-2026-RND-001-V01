// ==========================================
// DEFAULT CONFIGURATION
// ==========================================

export const SORT_OPTIONS = [
  "tanggal",
  "nama",
  "kelas",
  "pengajar",
  "hadir",
  "sakit",
  "izin",
  "alfa",
];

export const SORT_LABELS = {
  tanggal: "Tanggal",
  nama: "Nama Siswa",
  kelas: "Kelas",
  pengajar: "Pengajar",
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

export const FAST_VIEW_COLORS = {
  hadir: "bg-success/10 text-success-content",
  sakit: "bg-info/10 text-info-content",
  izin: "bg-warning/10 text-warning-content",
  alfa: "bg-error/10 text-error-content",
};

export const DEFAULT_FIELDS = {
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

export const STATUS_CONFIG = {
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

export function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export function formatTanggal(value) {
  const text = String(value || "");
  return text ? text.slice(0, 10) : "-";
}

export function getStatusConfig(value) {
  const status = String(value || "").toLowerCase();

  return (
    STATUS_CONFIG[status] || {
      label: value || "-",
      color: "bg-base-300 text-base-content",
      dot: "bg-base-content/40",
    }
  );
}
