"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BsThreeDots } from "react-icons/bs";
import { FiCalendar, FiBookOpen, FiFileText } from "react-icons/fi";

import { loadAbsensiBatch } from "@/app/admin/absensi/actions";
import FormattedDate from "./formatted-date";

const CREATED_AT_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)?$/;

function createdAtDate(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const text = String(value).trim();

  if (!text) {
    return null;
  }

  const match = text.match(CREATED_AT_PATTERN);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
}

function valueOrDash(value) {
  if (value === undefined || value === null) {
    return "-";
  }

  if (typeof value === "string" && value.trim() === "") {
    return "-";
  }

  return String(value);
}

function appendUnique(items, incoming) {
  const seen = new Set(
    items
      .map((item) => item?.absensi_id)
      .filter((id) => id !== undefined && id !== null && id !== ""),
  );
  const next = [...items];

  (Array.isArray(incoming) ? incoming : []).forEach((item) => {
    const id = item?.absensi_id;

    if (id !== undefined && id !== null && id !== "") {
      if (seen.has(id)) {
        return;
      }

      seen.add(id);
    }

    next.push(item);
  });

  return next;
}

export default function DataAbsensi({
  role = "admin",
  data = [],
  initialCursor = null,
  initialHasMore = false,
}) {
  const initialItems = Array.isArray(data) ? data : [];
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(
    Boolean(initialHasMore) && Boolean(initialCursor),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const sentinelRef = useRef(null);
  const loadingRef = useRef(false);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingRef.current || !cursor) {
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setError("");
    setNotice("");

    try {
      const result = await loadAbsensiBatch(cursor);

      if (result?.status === "snapshot_changed") {
        setItems(Array.isArray(result.data) ? result.data : []);
        setCursor(result.nextCursor ?? null);
        setHasMore(Boolean(result.hasMore) && Boolean(result.nextCursor));
        setNotice("Data absensi diperbarui. Daftar dimulai dari awal.");
        return;
      }

      if (result?.status !== "ok") {
        setError(
          result?.status === "invalid_cursor"
            ? "Cursor data absensi tidak valid. Muat ulang halaman untuk memulai ulang."
            : "Gagal memuat data absensi.",
        );
        return;
      }

      setItems((current) => appendUnique(current, result.data));
      setCursor(result.nextCursor ?? null);
      setHasMore(Boolean(result.hasMore) && Boolean(result.nextCursor));
    } catch {
      setError("Gagal memuat data absensi.");
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, [cursor, hasMore]);

  useEffect(() => {
    if (!hasMore || error) {
      return;
    }

    const sentinel = sentinelRef.current;

    if (!sentinel) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "200px 0px" },
    );

    observer.observe(sentinel);

    return () => observer.disconnect();
  }, [error, hasMore, loadMore]);

  return (
    <section className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 px-5 py-12 text-center">
          <FiCalendar size={32} className="mx-auto mb-3 text-base-content/30" />

          <h3 className="font-semibold text-base-content">Belum Ada Data</h3>

          <p className="mt-1 text-sm text-base-content/50">
            Data absensi belum tersedia.
          </p>
        </div>
      ) : (
        <ul className="list bg-base-200 rounded-box">
          {items.map((item, index) => {
            const createdAt = createdAtDate(item?.created_at);

            return (
              <li
                key={item?.absensi_id ?? index}
                className="list-row items-start gap-2"
              >
                {/* NUMBER */}
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="font-thin tabular-nums mt-1">
                    {String(index + 1).padStart(2, "0")}.
                  </div>
                </div>

                {/* ATTENDANCE INFORMATION */}
                <div className="list-col-grow min-w-0 space-y-2">
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    <div className="flex items-center gap-2 ">
                      <span className="truncate font-bold text-sm">
                        {createdAt ? <FormattedDate date={createdAt} /> : "-"}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-base-content/60">
                      <FiBookOpen size={14} className="shrink-0" />

                      <Link
                        href={`/${role}/kelas/${item.kelas_id}`}
                        className="truncate badge text-xs bg-base-300"
                      >
                        {valueOrDash(item?.nama_kelas)}
                      </Link>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-base-content/60">
                      <FiFileText size={14} className="shrink-0" />

                      <span className="truncate">
                        {valueOrDash(item?.topik)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* ACTION */}
                {item?.absensi_id ? (
                  <div className="flex shrink-0 items-start">
                    <div className="dropdown dropdown-top dropdown-end">
                      <div
                        tabIndex={0}
                        role="button"
                        className="btn border-base-300 btn-square btn-sm"
                        aria-label="Menu aksi absensi"
                        aria-haspopup="menu"
                        title="Menu aksi absensi"
                      >
                        <BsThreeDots size={17} />
                      </div>

                      <ul
                        tabIndex={-1}
                        className="menu dropdown-content bg-base-100 rounded-box z-1 w-52 p-2 shadow-sm"
                      >
                        <li>
                          <Link href={`/admin/absensi/${item.absensi_id}`}>
                            Detail
                          </Link>
                        </li>

                        <li>
                          <Link href={`/admin/absensi/${item.absensi_id}/edit`}>
                            Edit
                          </Link>
                        </li>
                      </ul>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {notice ? (
        <p
          role="status"
          className="rounded-box border border-base-300 bg-base-100 px-4 py-3 text-sm text-base-content/70"
        >
          {notice}
        </p>
      ) : null}

      {isLoading ? (
        <p role="status" className="text-center text-sm text-base-content/60">
          Memuat data absensi...
        </p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-box border border-error/30 bg-error/10 px-4 py-4 text-center text-sm text-error"
        >
          <span>{error}</span>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => window.location.reload()}
          >
            Muat ulang
          </button>
        </div>
      ) : null}

      {hasMore && !error ? (
        <div ref={sentinelRef} aria-hidden="true" className="h-1" />
      ) : null}
    </section>
  );
}
