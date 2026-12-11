import Link from "next/link";
import { Fragment } from "react";
import { BsThreeDots } from "react-icons/bs";
import { FiCalendar, FiMapPin, FiUsers } from "react-icons/fi";

function kapasitasInfo(value) {
  const text = String(value ?? "").trim();
  return text || "-";
}

function groupJadwalAktifByKelas(jadwal) {
  const items = Array.isArray(jadwal) ? jadwal : [];
  const grouped = new Map();

  items.forEach((item) => {
    if (String(item?.status_jadwal || "").toLowerCase() !== "aktif") {
      return;
    }

    const kelasId = item?.kelas_id;

    if (!kelasId) {
      return;
    }

    if (!grouped.has(kelasId)) {
      grouped.set(kelasId, []);
    }

    grouped.get(kelasId).push(item);
  });

  return grouped;
}

export default function DataKelas({ data = [], jadwal = [] }) {
  const items = Array.isArray(data) ? data : [];
  const jadwalByKelas = groupJadwalAktifByKelas(jadwal);

  return (
    <section className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 px-5 py-12 text-center">
          <FiCalendar size={32} className="mx-auto mb-3 text-base-content/30" />

          <h3 className="font-semibold text-base-content">
            Belum Ada Data Kelas
          </h3>

          <p className="mt-1 text-sm text-base-content/50">
            Data kelas belum tersedia.
          </p>
        </div>
      ) : (
        <ul className="list bg-base-200 rounded-box">
          {items.map((item, index) => {
            const jadwalKelas = jadwalByKelas.get(item?.kelas_id) || [];
            const hasJadwalAktif = jadwalKelas.length > 0;

            return (
              <li
                key={item?.kelas_id ?? index}
                className="list-row items-start gap-2"
              >
                {/* NUMBER */}
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="font-thin tabular-nums">
                    {String(index + 1).padStart(2, "0")}.
                  </div>
                  <div>
                    <span
                      className={`inline-block size-2.5 rounded-full ${
                        hasJadwalAktif ? "bg-success" : "bg-error"
                      }`}
                      title={
                        hasJadwalAktif
                          ? "Memiliki jadwal"
                          : "Belum memiliki jadwal"
                      }
                      aria-label={
                        hasJadwalAktif
                          ? "Memiliki jadwal"
                          : "Belum memiliki jadwal"
                      }
                    />
                  </div>
                </div>

                {/* MAIN CONTENT */}
                <div className="list-col-grow min-w-0 space-y-2">
                  <div className="min-w-0">
                    <div className="flex gap-2 items-center">
                      <Link
                        href={`/admin/kelas/${item?.kelas_id}`}
                        className="block truncate font-semibold w-fit text-base-content hover:text-primary"
                      >
                        {item?.nama_kelas || "-"}
                      </Link>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-base-content/60">
                    <FiUsers size={14} className="shrink-0" />

                    <span>
                      Kapasitas {kapasitasInfo(item?.kapasitas)} siswa
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    {jadwalKelas.length === 0 ? (
                      <div className="flex items-center gap-2 text-xs text-base-content/60">
                        <FiCalendar size={14} className="shrink-0" />

                        <span>Belum ada jadwal</span>
                      </div>
                    ) : (
                      jadwalKelas.map((slot) => (
                        <Fragment key={slot?.jadwal_id}>
                          <div className="flex items-center gap-2 text-xs text-base-content/60">
                            <FiCalendar size={14} className="shrink-0" />

                            <span>
                              {slot?.hari}, {slot?.jam_mulai} -{" "}
                              {slot?.jam_selesai}
                            </span>
                          </div>

                          {slot?.ruangan ? (
                            <div className="flex items-center gap-2 text-xs text-base-content/60">
                              <FiMapPin size={14} className="shrink-0" />

                              <span className="truncate">{slot.ruangan}</span>
                            </div>
                          ) : null}
                        </Fragment>
                      ))
                    )}
                  </div>
                </div>

                {/* ACTION */}
                <div className="flex shrink-0 items-start">
                  <div className="dropdown dropdown-top dropdown-end">
                    <div
                      tabIndex={0}
                      role="button"
                      className="btn border-base-300 btn-square btn-sm"
                      aria-label="Menu aksi kelas"
                      aria-haspopup="menu"
                      title="Menu aksi kelas"
                    >
                      <BsThreeDots size={17} />
                    </div>

                    <ul
                      tabIndex={-1}
                      className="menu dropdown-content bg-base-100 rounded-box z-1 w-52 p-2 shadow-sm"
                    >
                      {hasJadwalAktif ? (
                        <>
                          <li>
                            <Link href={`/admin/kelas/${item?.kelas_id}`}>
                              Detail
                            </Link>
                          </li>

                          <li>
                            <Link href={`/admin/kelas/${item?.kelas_id}/edit`}>
                              Edit
                            </Link>
                          </li>
                        </>
                      ) : (
                        <li>
                          <Link
                            href={`/admin/jadwal/tambah?kelas_id=${item?.kelas_id}`}
                          >
                            Buat Jadwal
                          </Link>
                        </li>
                      )}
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
