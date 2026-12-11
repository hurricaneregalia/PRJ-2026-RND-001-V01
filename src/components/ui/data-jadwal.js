import Link from "next/link";
import { BsThreeDots } from "react-icons/bs";
import { FiBookOpen, FiCalendar, FiMapPin, FiUsers } from "react-icons/fi";

import { HARI } from "@/lib/domain-constants";

function hariRank(value) {
  const index = HARI.indexOf(String(value || ""));

  return index === -1 ? HARI.length : index;
}

function sortByHari(data) {
  const items = Array.isArray(data) ? data : [];

  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        hariRank(a.item?.hari) - hariRank(b.item?.hari) || a.index - b.index,
    )
    .map((entry) => entry.item);
}

function statusInfo(value) {
  const status = String(value || "").toLowerCase();

  if (status === "aktif") {
    return { label: "Aktif", className: "bg-success" };
  }

  if (status === "nonaktif") {
    return { label: "Nonaktif", className: "bg-error" };
  }

  return { label: "-", className: "bg-base-300" };
}

export default function DataJadwal({ data = [] }) {
  const items = sortByHari(data);

  return (
    <section className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 px-5 py-12 text-center">
          <FiCalendar size={32} className="mx-auto mb-3 text-base-content/30" />

          <h3 className="font-semibold text-base-content">
            Belum Ada Data Jadwal
          </h3>

          <p className="mt-1 text-sm text-base-content/50">
            Data jadwal belum tersedia.
          </p>
        </div>
      ) : (
        <ul className="list bg-base-200 rounded-box">
          {items.map((item, index) => {
            const status = statusInfo(item?.status_jadwal);

            return (
              <li
                key={item?.jadwal_id ?? index}
                className="list-row items-start gap-2"
              >
                {/* NUMBER */}
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="font-thin tabular-nums">
                    {String(index + 1).padStart(2, "0")}.
                  </div>
                  <div>
                    <span
                      className={`inline-block size-2.5 rounded-full ${status.className}`}
                      title={status.label}
                      aria-label={status.label}
                    />
                  </div>
                </div>

                {/* MAIN CONTENT */}
                <div className="list-col-grow min-w-0 space-y-2">
                  <div className="min-w-0">
                    <span className="block truncate font-semibold text-base-content">
                      {item?.hari || "-"}, {item?.jam_mulai || "-"} -{" "}
                      {item?.jam_selesai || "-"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-base-content/60">
                    <FiBookOpen size={14} className="shrink-0" />

                    <Link
                      href={`/admin/kelas/${item?.kelas_id}`}
                      className="truncate badge text-xs bg-base-300"
                    >
                      {item?.nama_kelas || "-"}
                    </Link>
                  </div>

                  {item?.ruangan ? (
                    <div className="flex items-center gap-2 text-xs text-base-content/60">
                      <FiMapPin size={14} className="shrink-0" />

                      <span className="truncate">{item.ruangan}</span>
                    </div>
                  ) : null}
                </div>

                {/* ACTION */}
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
                      <li>
                        <Link href={`/admin/jadwal/${item?.jadwal_id}`}>
                          Detail
                        </Link>
                      </li>

                      <li>
                        <Link href={`/admin/jadwal/${item?.jadwal_id}/edit`}>
                          Edit
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
