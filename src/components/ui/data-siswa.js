"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BsThreeDots } from "react-icons/bs";
import { FiHash, FiUsers } from "react-icons/fi";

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

const INITIAL_VISIBLE = 20;
const LOAD_STEP = 20;

export default function DataSiswa({ data = [] }) {
  const items = Array.isArray(data) ? data : [];
  const totalItems = items.length;
  const [requestedCount, setRequestedCount] = useState(INITIAL_VISIBLE);
  const sentinelRef = useRef(null);
  const visibleCount = Math.min(requestedCount, totalItems);
  const visibleItems = items.slice(0, visibleCount);
  const hasMore = visibleCount < totalItems;

  useEffect(() => {
    if (!hasMore) {
      return undefined;
    }

    const sentinel = sentinelRef.current;

    if (!sentinel) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) {
          return;
        }

        setRequestedCount((current) =>
          Math.min(current + LOAD_STEP, totalItems),
        );
      },
      { rootMargin: "200px 0px" },
    );

    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [hasMore, totalItems, visibleCount]);

  return (
    <section className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 px-5 py-12 text-center">
          <FiUsers size={32} className="mx-auto mb-3 text-base-content/30" />

          <h3 className="font-semibold text-base-content">
            Belum Ada Data Siswa
          </h3>

          <p className="mt-1 text-sm text-base-content/50">
            Data siswa belum tersedia.
          </p>
        </div>
      ) : (
        <ul className="list bg-base-200 rounded-box">
          {visibleItems.map((item, index) => {
            const status = statusInfo(item?.status);

            return (
              <li
                key={item?.siswa_id ?? index}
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
                    <Link
                      href={`/admin/siswa/${item?.siswa_id}`}
                      className="block truncate font-semibold w-fit text-base-content hover:text-primary"
                    >
                      {item?.nama || "-"}
                    </Link>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-base-content/60">
                    <FiHash size={14} className="shrink-0" />

                    <span>{item?.nis || "-"}</span>
                  </div>
                </div>

                {/* ACTION */}
                <div className="flex shrink-0 items-start">
                  <div className="dropdown dropdown-top dropdown-end">
                    <div
                      tabIndex={0}
                      role="button"
                      className="btn border-base-300 btn-square btn-sm"
                      aria-label="Menu aksi siswa"
                      aria-haspopup="menu"
                      title="Menu aksi siswa"
                    >
                      <BsThreeDots size={17} />
                    </div>

                    <ul
                      tabIndex={-1}
                      className="menu dropdown-content bg-base-100 rounded-box z-1 w-52 p-2 shadow-sm"
                    >
                      <li>
                        <Link href={`/admin/siswa/${item?.siswa_id}`}>
                          Detail
                        </Link>
                      </li>

                      <li>
                        <Link
                          href={`/admin/absensi/siswa/${item?.siswa_id}`}
                        >
                          Absensi
                        </Link>
                      </li>

                      <li>
                        <Link href={`/admin/siswa/${item?.siswa_id}/edit`}>
                          Edit Siswa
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

      {hasMore ? (
        <div ref={sentinelRef} aria-hidden="true" className="h-1" />
      ) : null}
    </section>
  );
}
