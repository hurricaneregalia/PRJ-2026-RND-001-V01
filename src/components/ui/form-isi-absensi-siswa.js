import React from "react";

const STATUS_OPTIONS = ["hadir", "sakit", "izin", "alfa"];

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

export default function FormIsiAbsensiSiswa({ data = [], action, topik = "", operationId }) {
  const items = Array.isArray(data) ? data : [];

  // Urutkan siswa berdasarkan nama secara alfabetis (A-Z)
  const sortedItems = [...items].sort((a, b) => {
    const namaA = a.siswa?.nama || "";
    const namaB = b.siswa?.nama || "";

    return namaA.localeCompare(namaB, "id", {
      sensitivity: "base",
    });
  });

  return (
    <form action={action}>
      <input type="hidden" name="topik" defaultValue={topik} />
      <input type="hidden" name="operationId" value={operationId} />

      {sortedItems.length === 0 ? (
        <p>Belum ada data kehadiran siswa.</p>
      ) : (
        <ol>
          {sortedItems.map(({ detail: item, siswa }) => {
            const detailId = item.absensi_detail_id;

            return (
              <li key={detailId}>
                <p>
                  {" "}
                  {siswa?.nama || item.siswa_id} | {siswa?.nis || "-"}
                </p>
                {STATUS_OPTIONS.map((status) => (
                  <label key={status}>
                    <input
                      type="radio"
                      name={`status_${detailId}`}
                      value={status}
                      defaultChecked={status === item.status_kehadiran}
                    />{" "}
                    {STATUS_LABELS[status]}{" "}
                  </label>
                ))}
                <input
                  type="text"
                  name={`catatan_${detailId}`}
                  placeholder="Catatan (opsional)"
                  defaultValue={item.catatan || ""}
                />
              </li>
            );
          })}
        </ol>
      )}

      <p>
        <button type="submit">Simpan</button>
      </p>
    </form>
  );
}
