import { connection } from "next/server";

import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelas } from "@/repositories/kelas-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { listUsers } from "@/repositories/user-repository";
import { todayDate } from "@/lib/date-time";
import JadwalKelas from "@/components/ui/jadwal-kelas";
import AbsensiDataPemantauanSiswa from "@/components/ui/absensi-data-pemantauan-siswa";
import GrafikAdminDashboard from "@/components/ui/grafik-admin-dashboard";
import StatistikAdminDashboard from "@/components/ui/statistik-admin-dashboard";
import StatistikDataPengajar from "@/components/ui/statistik-data-pengajar";
import TitleH2 from "@/components/ui/title-h2";
import SectionWrapper from "@/components/layout/section-wrapper";
import TitleH1 from "@/components/ui/title-h1";

export const instant = false;

export const metadata = {
  title: "Admin Dashboard",
};

function shiftDate(dateText, days) {
  const date = new Date(`${dateText}T00:00:00`);
  date.setDate(date.getDate() + days);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function lebihBaru(a, b) {
  if (!b) {
    return true;
  }

  const tanggalA = String(a?.tanggal || "");
  const tanggalB = String(b?.tanggal || "");

  if (tanggalA !== tanggalB) {
    return tanggalA > tanggalB;
  }

  const jamA = String(a?.jam_mulai || "");
  const jamB = String(b?.jam_mulai || "");

  if (jamA !== jamB) {
    return jamA > jamB;
  }

  return String(a?.absensi_id || "") > String(b?.absensi_id || "");
}

export default async function AdminDashboardPage() {
  await connection();
  const absensi = await listAbsensi();
  const detail = await listAbsensiDetail();
  const kelas = await listKelas();
  const finalAbsensiById = new Map(
    absensi
      .filter((item) => item.status_absensi === "final")
      .map((item) => [item.absensi_id, item]),
  );
  const detailFinal = detail.filter((item) =>
    finalAbsensiById.has(item.absensi_id),
  );
  const memberships = await listKelasSiswa();
  const siswa = await listSiswa();
  const users = await listUsers();
  const userById = new Map(users.map((item) => [item.user_id, item]));
  const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
  const kelasById = new Map(kelas.map((item) => [item.kelas_id, item]));
  const jadwal = await listJadwal();
  const jadwalByKelasId = new Map(jadwal.map((item) => [item.kelas_id, item]));
  const kelasTanpaJadwal = kelas.filter(
    (item) =>
      item.status_kelas === "aktif" && !jadwalByKelasId.has(item.kelas_id),
  );

  const counts = detailFinal.reduce(
    (result, item) => {
      result[item.status_kehadiran] = (result[item.status_kehadiran] || 0) + 1;
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0 },
  );
  const totalKehadiran = detailFinal.length;
  const persentaseByStatus =
    totalKehadiran === 0
      ? { hadir: 0, izin: 0, sakit: 0, alfa: 0 }
      : {
          hadir: Math.round((counts.hadir / totalKehadiran) * 1000) / 10,
          izin: Math.round((counts.izin / totalKehadiran) * 1000) / 10,
          sakit: Math.round((counts.sakit / totalKehadiran) * 1000) / 10,
          alfa: Math.round((counts.alfa / totalKehadiran) * 1000) / 10,
        };

  const detailByAbsensi = new Map();
  detailFinal.forEach((item) => {
    const current = detailByAbsensi.get(item.absensi_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
      total: 0,
    };
    current.total += 1;
    current[item.status_kehadiran] = (current[item.status_kehadiran] || 0) + 1;
    detailByAbsensi.set(item.absensi_id, current);
  });

  const today = todayDate();
  const absensiHariIni = absensi.filter(
    (item) => item.tanggal === today && item.status_absensi === "final",
  );
  const countsHariIni = absensiHariIni.reduce(
    (result, item) => {
      const current = detailByAbsensi.get(item.absensi_id) || {
        hadir: 0,
        izin: 0,
        sakit: 0,
        alfa: 0,
        total: 0,
      };
      result.hadir += current.hadir;
      result.izin += current.izin;
      result.sakit += current.sakit;
      result.alfa += current.alfa;
      result.total += current.total;
      return result;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0, total: 0 },
  );
  const persentaseHariIni =
    countsHariIni.total === 0
      ? 0
      : Math.round((countsHariIni.hadir / countsHariIni.total) * 1000) / 10;

  const teachers = users.filter((item) => item.role === "Pengajar");
  const totalLimitKelas = teachers.reduce(
    (total, item) => total + (Number(item.limit_kelas) || 0),
    0,
  );
  const activeCountByKelas = new Map();
  const activeCountByTeacher = new Map();

  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  const kelasData = kelas.map((item) => {
    const pengajar = userById.get(item.pengajar_id);
    const terisi = activeCountByKelas.get(item.kelas_id) || 0;
    const kapasitas = Number(item.kapasitas) || 0;

    return {
      kelas_id: item.kelas_id,
      nama_kelas: item.nama_kelas,
      pengajar_id: item.pengajar_id,
      nama_pengajar: pengajar?.name || "-",
      kapasitas,
      terisi,
      sisa: kapasitas - terisi,
      status_kelas: item.status_kelas,
    };
  });
  const kelasBerjadwal = kelasData.filter((item) =>
    jadwalByKelasId.has(item.kelas_id),
  );
  const kelasTanpaJadwalData = kelasData.filter(
    (item) => !jadwalByKelasId.has(item.kelas_id),
  );
  const jadwalData = jadwal.map((item) => {
    const kelasItem = kelasById.get(item.kelas_id);
    const pengajar = kelasItem ? userById.get(kelasItem.pengajar_id) : null;

    return {
      jadwal_id: item.jadwal_id,
      kelas_id: kelasItem?.kelas_id || null,
      nama_kelas: kelasItem?.nama_kelas || "-",
      hari: item.hari,
      jam_mulai: item.jam_mulai,
      jam_selesai: item.jam_selesai,
      ruangan: item.ruangan || "-",
      pengajar_id: pengajar?.user_id || null,
      nama_pengajar: pengajar?.name || "-",
      status_jadwal: item.status_jadwal,
    };
  });

  kelas
    .filter((item) => item.status_kelas === "aktif")
    .forEach((item) => {
      activeCountByTeacher.set(
        item.pengajar_id,
        (activeCountByTeacher.get(item.pengajar_id) || 0) + 1,
      );
    });

  const pengajarData = teachers.map((item) => {
    const jumlahKelas = activeCountByTeacher.get(item.user_id) || 0;
    const limitKelas = Number(item.limit_kelas) || 0;

    return {
      user_id: item.user_id,
      nama_pengajar: item.name,
      photo_url: item.photo_url,
      jenis_kelamin: item.jenis_kelamin,
      limit_kelas: limitKelas,
      jumlah_kelas: jumlahKelas,
      sisa_kuota_kelas: Math.max(0, limitKelas - jumlahKelas),
    };
  });

  const periodStart = shiftDate(today, -30);
  const statusBySiswaKelas = new Map();
  const latestStatusBySiswaKelas = new Map();
  const countedStatusDetail = new Set();

  for (const item of detailFinal) {
    const absensiItem = finalAbsensiById.get(item.absensi_id);

    if (!absensiItem) {
      continue;
    }

    const key = `${item.siswa_id}|${absensiItem.kelas_id}`;
    const currentLatest = latestStatusBySiswaKelas.get(key);

    if (!currentLatest || lebihBaru(absensiItem, currentLatest.absensi)) {
      latestStatusBySiswaKelas.set(key, {
        absensi: absensiItem,
        status: item.status_kehadiran,
      });
    }

    if (absensiItem.tanggal < periodStart) {
      continue;
    }

    const currentStatus = statusBySiswaKelas.get(key) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };

    if (!Object.hasOwn(currentStatus, item.status_kehadiran)) {
      continue;
    }

    const detailKey =
      item.absensi_detail_id || `${item.absensi_id}|${item.siswa_id}`;

    if (countedStatusDetail.has(detailKey)) {
      continue;
    }

    countedStatusDetail.add(detailKey);
    currentStatus[item.status_kehadiran] += 1;
    statusBySiswaKelas.set(key, currentStatus);
  }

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

  const daftarPemantauan = [...monitored.values()]
    .map((item) => ({
      ...item,
      siswa: siswaById.get(item.siswa_id),
      kelas: kelasById.get(item.kelas_id),
    }))
    .filter((item) => item.jumlah_alpa >= 3)
    .sort((a, b) => b.jumlah_alpa - a.jumlah_alpa);

  const pemantauanData = daftarPemantauan.map((item) => {
    const kelasItem = item.kelas ?? kelasById.get(item.kelas_id) ?? null;
    const pengajar = kelasItem ? userById.get(kelasItem.pengajar_id) : null;
    const siswaItem = item.siswa ?? siswaById.get(item.siswa_id) ?? null;
    const statusKey = `${item.siswa_id}|${item.kelas_id}`;
    const statusCounts = statusBySiswaKelas.get(statusKey);
    const latestStatus = latestStatusBySiswaKelas.get(statusKey);

    return {
      pemantauan_id: item.pemantauan_id ?? null,
      siswa_id: item.siswa_id,
      nama: siswaItem?.nama || item.siswa_id,
      nis: siswaItem?.nis || "-",
      kelas_id: item.kelas_id ?? kelasItem?.kelas_id ?? null,
      kelas: kelasItem?.nama_kelas || "-",
      pengajar_id: kelasItem?.pengajar_id || null,
      pengajar: pengajar?.name || "",
      hadir: statusCounts?.hadir,
      izin: statusCounts?.izin,
      sakit: statusCounts?.sakit,
      alfa: statusCounts?.alfa ?? item.jumlah_alpa,
      jumlah_alpa: item.jumlah_alpa,
      statusTerakhir: latestStatus?.status ?? null,
      absensi_id: latestStatus?.absensi?.absensi_id ?? null,
    };
  });

  const statusHariIniBySiswaKelas = new Map();

  for (const item of detailFinal) {
    const absensiItem = finalAbsensiById.get(item.absensi_id);

    if (!absensiItem || absensiItem.tanggal !== today) {
      continue;
    }

    const key = `${item.siswa_id}|${absensiItem.kelas_id}`;

    if (!statusHariIniBySiswaKelas.has(key)) {
      statusHariIniBySiswaKelas.set(key, item.status_kehadiran);
    }
  }

  const statusSiswaData = memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .map((item) => {
      const siswaItem = siswaById.get(item.siswa_id) ?? null;
      const kelasItem = kelasById.get(item.kelas_id) ?? null;
      const pengajar = kelasItem ? userById.get(kelasItem.pengajar_id) : null;
      const statusKey = `${item.siswa_id}|${item.kelas_id}`;
      const statusCounts = statusBySiswaKelas.get(statusKey);
      const latestStatus = latestStatusBySiswaKelas.get(statusKey);

      return {
        siswa_id: item.siswa_id,
        kelas_id: item.kelas_id,
        nama: siswaItem?.nama || item.siswa_id,
        nis: siswaItem?.nis || "-",
        kelas: kelasItem?.nama_kelas || "-",
        pengajar: pengajar?.name || "-",
        hadir: statusCounts?.hadir ?? 0,
        izin: statusCounts?.izin ?? 0,
        sakit: statusCounts?.sakit ?? 0,
        alfa: statusCounts?.alfa ?? 0,
        tanggal: latestStatus?.absensi?.tanggal ?? null,
        statusHariIni: statusHariIniBySiswaKelas.get(statusKey) ?? null,
      };
    })
    .sort((a, b) => b.alfa - a.alfa || a.nama.localeCompare(b.nama, "id"));

  return (
    <main>
      <TitleH1>Dashboard</TitleH1>
      <div className=" grid grid-cols-1 gap-6">
        <GrafikAdminDashboard
          detailFinal={detailFinal}
          persentaseByStatus={persentaseByStatus}
          totalSiswa={siswa.length}
        />
        <div className="grid grid-cols-1 gap-10 bg-base-100 p-6 rounded-4xl">
          <StatistikAdminDashboard
            siswa={siswa}
            teachers={teachers}
            kelas={kelas}
            kelasTanpaJadwalData={kelasTanpaJadwalData}
            persentaseHariIni={persentaseHariIni}
          />

          <SectionWrapper
            className=" columns-1 sm:columns-2 gap-x-4 gap-y-10"
            id="modular-layout"
          >
            <div className="mb-10 break-inside-avoid">
              <TitleH2>Kelas Terjadwal</TitleH2>
              <JadwalKelas
                data={jadwalData}
                showFields={{
                  sorting: false,
                  ruangan: false,
                  pengajar: false,
                }}
              />
            </div>
            {kelasTanpaJadwal.length > 0 ? (
              <div className="mb-10 break-inside-avoid">
                <TitleH2>Kelas Belum Terjadwal</TitleH2>
                <JadwalKelas
                  data={kelasTanpaJadwalData}
                  showFields={{ sorting: false }}
                  secId="jadwal-short2"
                />
              </div>
            ) : null}
            <div className="mb-10 break-inside-avoid">
              <TitleH2>Kuota Kelas</TitleH2>
              <StatistikDataPengajar data={pengajarData} />
            </div>

            <div className="mb-10 break-inside-avoid">
              <TitleH2>Pemantauan</TitleH2>
              <AbsensiDataPemantauanSiswa
                data={pemantauanData}
                showFields={{ pengurutan: false }}
                sortByAlfa={true}
              />
            </div>
          </SectionWrapper>
        </div>
      </div>
    </main>
  );
}
