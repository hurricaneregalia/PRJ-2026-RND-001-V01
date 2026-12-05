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

function hitungPersentase(value, total) {
  const numerator = toNumber(value);
  const denominator = toNumber(total);

  if (denominator === 0) {
    return 0;
  }

  const percentage = (numerator / denominator) * 100;
  return Number.isFinite(percentage) ? percentage : 0;
}

function formatPersentase(value, total) {
  return `${hitungPersentase(value, total).toFixed(1).replace(".", ",")}%`;
}

export default function StatistikData({ data, showFields = {} }) {
  const statistik = data && typeof data === "object" ? data : {};
  const fields = { ...DEFAULT_FIELDS, ...(showFields || {}) };
  const showRingkasan =
    fields.totalSiswa || fields.lakiLaki || fields.perempuan;

  const hadir = toNumber(statistik.hadir);
  const sakit = toNumber(statistik.sakit);
  const izin = toNumber(statistik.izin);
  const alfa = toNumber(statistik.alfa);
  const totalKehadiran = hadir + sakit + izin + alfa;
  const totalSiswa = toNumber(statistik.totalSiswa);
  const lakiLaki = toNumber(statistik.lakiLaki);
  const perempuan = toNumber(statistik.perempuan);

  return (
    <>
      <ul>
        {fields.hadir && (
          <li>
            Hadir {hadir} ({formatPersentase(hadir, totalKehadiran)})
          </li>
        )}
        {fields.sakit && (
          <li>
            Sakit {sakit} ({formatPersentase(sakit, totalKehadiran)})
          </li>
        )}
        {fields.izin && (
          <li>
            Izin {izin} ({formatPersentase(izin, totalKehadiran)})
          </li>
        )}
        {fields.alfa && (
          <li>
            Alfa {alfa} ({formatPersentase(alfa, totalKehadiran)})
          </li>
        )}
      </ul>
      {showRingkasan ? (
        <>
          <hr />
          <ul>
            {fields.totalSiswa && <li>Total siswa {totalSiswa}</li>}
            {fields.lakiLaki && (
              <li>
                Laki-laki {lakiLaki} ({formatPersentase(lakiLaki, totalSiswa)})
              </li>
            )}
            {fields.perempuan && (
              <li>
                Perempuan {perempuan} ({formatPersentase(perempuan, totalSiswa)})
              </li>
            )}
          </ul>
        </>
      ) : null}
    </>
  );
}
