import React from "react";

const DEFAULT_FIELDS = {
  hadir: true,
  sakit: true,
  izin: true,
  alfa: true,
  totalSiswa: true,
  lakiLaki: true,
  perempuan: true,
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

export default function StatistikData({ data, showFields = {} }) {
  const statistik = data && typeof data === "object" ? data : {};
  const fields = { ...DEFAULT_FIELDS, ...(showFields || {}) };
  const showRingkasan =
    fields.totalSiswa || fields.lakiLaki || fields.perempuan;

  return (
    <>
      <ul>
        {fields.hadir && <li>Hadir {toNumber(statistik.hadir)}</li>}
        {fields.sakit && <li>Sakit {toNumber(statistik.sakit)}</li>}
        {fields.izin && <li>Izin {toNumber(statistik.izin)}</li>}
        {fields.alfa && <li>Alfa {toNumber(statistik.alfa)}</li>}
      </ul>
      {showRingkasan ? (
        <>
          <hr />
          <ul>
            {fields.totalSiswa && (
              <li>Total siswa {toNumber(statistik.totalSiswa)}</li>
            )}
            {fields.lakiLaki && (
              <li>Laki-laki {toNumber(statistik.lakiLaki)}</li>
            )}
            {fields.perempuan && (
              <li>Perempuan {toNumber(statistik.perempuan)}</li>
            )}
          </ul>
        </>
      ) : null}
    </>
  );
}
