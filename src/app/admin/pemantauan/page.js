import Link from "next/link";

import { connection } from "next/server";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listUsers } from "@/repositories/user-repository";
import { listPemantauan } from "@/repositories/pemantauan-ketidakhadiran-repository";
import MonitoringList from "@/components/ui/monitoring-list";
import AbsensiDataPemantauanSiswa from "@/components/ui/absensi-data-pemantauan-siswa";

function shiftDate(dateText, days) {
  const date = new Date(`${dateText}T00:00:00`);
  date.setDate(date.getDate() + days);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const instant = false;

export const metadata = {
  title: "Pemantauan Ketidakhadiran",
};

export default async function DaftarPemantauanPage() {
  await connection();
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const kelas = await listKelas();
  const memberships = await listKelasSiswa();
  const siswa = await listSiswa();
  const users = await listUsers();
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const activeMembershipBySiswa = new Map(
    memberships
      .filter((item) => item.status_keanggotaan === "aktif")
      .map((item) => [item.siswa_id, item]),
  );
  const pemantauanBySiswaKelas = new Map();
  const allPemantauan = await listPemantauan();
  allPemantauan.forEach((item) => {
    pemantauanBySiswaKelas.set(`${item.siswa_id}|${item.kelas_id}`, item);
  });

  const finalAbsensiIds = new Set(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => item.absensi_id),
  );
  const alfaBySiswa = new Map();
  const countedDetail = new Set();

  detail.forEach((item) => {
    if (
      !finalAbsensiIds.has(item.absensi_id) ||
      item.status_kehadiran !== "alfa"
    ) {
      return;
    }

    const detailKey =
      item.absensi_detail_id || `${item.absensi_id}|${item.siswa_id}`;
    if (countedDetail.has(detailKey)) {
      return;
    }

    countedDetail.add(detailKey);
    alfaBySiswa.set(item.siswa_id, (alfaBySiswa.get(item.siswa_id) || 0) + 1);
  });

  const siswaAlfaTinggi = [...alfaBySiswa.entries()]
    .filter(([, jumlahAlfa]) => jumlahAlfa > 2)
    .map(([siswaId, jumlahAlfa]) => {
      const siswaItem = siswaById.get(siswaId);
      const membership = activeMembershipBySiswa.get(siswaId);
      const kelasItem = membership ? kelasById.get(membership.kelas_id) : null;

      return {
        siswa_id: siswaId,
        nis: siswaItem?.nis || "-",
        nama: siswaItem?.nama || siswaId,
        kelas: kelasItem?.nama_kelas || "-",
        kelas_id: kelasItem?.kelas_id || null,
        pengajar_id: kelasItem?.pengajar_id || null,
        pengajar: userById.get(kelasItem?.pengajar_id)?.name || "",
        alfa: jumlahAlfa,
        pemantauan_id:
          pemantauanBySiswaKelas.get(
            `${siswaId}|${kelasItem?.kelas_id}`,
          )?.pemantauan_id ?? null,
      };
    })
    .sort((a, b) => b.alfa - a.alfa);

  const periodStart = shiftDate(new Date().toISOString().slice(0, 10), -30);
  const monitored = new Map();

  for (const item of absensi) {
    if (item.tanggal < periodStart || item.status_absensi !== "final") {
      continue;
    }

    const kelasItem = kelasById.get(item.kelas_id);
    if (!kelasItem) {
      continue;
    }

    const kelasDetail = detail.filter(
      (detailItem) =>
        detailItem.absensi_id === item.absensi_id &&
        detailItem.status_kehadiran === "alfa",
    );

    for (const detailItem of kelasDetail) {
      const key = `${detailItem.siswa_id}|${item.kelas_id}`;
      const current = monitored.get(key) || {
        siswa_id: detailItem.siswa_id,
        kelas_id: item.kelas_id,
        jumlah_alpa: 0,
        terakhir: "",
      };
      current.jumlah_alpa += 1;
      current.terakhir = item.tanggal;
      monitored.set(key, current);
    }
  }

  const daftar = [...monitored.values()]
    .map((item) => ({
      ...item,
      pemantauan_id:
        pemantauanBySiswaKelas.get(`${item.siswa_id}|${item.kelas_id}`)
          ?.pemantauan_id ?? null,
      siswa: siswaById.get(item.siswa_id),
      kelas: kelasById.get(item.kelas_id),
    }))
    .filter((item) => item.jumlah_alpa >= 3)
    .sort((a, b) => b.jumlah_alpa - a.jumlah_alpa);

  return (
    <main>
      <header>
        <h1>Pemantauan Ketidakhadiran</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/pemantauan">Pemantauan Ketidakhadiran</Link>
        </p>
        <p>
          Menampilkan siswa dengan jumlah alfa pada 30 hari terakhir, ambang
          minimal 3.
        </p>
      </header>

      <section>
        <h2>Daftar Pemantauan</h2>

        {daftar.length === 0 ? (
          <p>Belum ada siswa yang mencapai ambang pemantauan.</p>
        ) : (
          <MonitoringList
            items={daftar}
            actions={(item) => {
              const pemantauanId = item.pemantauan_id;

              return pemantauanId ? (
                <Link href={`/admin/pemantauan/${pemantauanId}`}>Detail</Link>
              ) : (
                <span>Data sementara</span>
              );
            }}
          />
        )}
      </section>
      <section>
        <h2>Siswa dengan Alfa Lebih dari 2</h2>
        <AbsensiDataPemantauanSiswa
          data={siswaAlfaTinggi}
          sortBy="alfa"
          showFields={{
            nama: true,
            nis: true,
            kelas: true,
            pengajar: true,
            alfa: true,
            tanggal: false,
            hadir: false,
            sakit: false,
            izin: false,
            statusTerakhir: false,
            edit: true,
          }}
        />
      </section>
    </main>
  );
}
