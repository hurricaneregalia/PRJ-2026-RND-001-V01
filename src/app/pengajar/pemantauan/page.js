import Link from "next/link";
import { redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AbsensiDataPemantauanSiswa from "@/components/ui/absensi-data-pemantauan-siswa";
import { todayDate } from "@/lib/date-time";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import { listPemantauan } from "@/repositories/pemantauan-ketidakhadiran-repository";
import { listSiswa } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import {
  getKelasIdsForPengajar,
  listKelasForPengajar,
} from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Pemantauan Ketidakhadiran",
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

async function requirePengajar() {
  const session = await auth();
  const user = session?.user;

  if (!user || user.bootstrapPending || user.accountStatus !== "active") {
    redirect("/login");
  }

  if (user.role === "Admin") {
    redirect("/admin");
  }

  if (user.role !== "Pengajar") {
    redirect("/login");
  }

  return user;
}

export default async function DaftarPemantauanPengajarPage() {
  await connection();
  const sessionUser = await requirePengajar();

  // Identitas pengajar selalu dari session; session.user.id == users.user_id.
  const pengajarId = sessionUser.id;

  const [
    kelasPengajarResult,
    ownedKelasIdsResult,
    absensiAll,
    detailAll,
    kelasSiswaAll,
    siswaAll,
    allPemantauan,
    pengajar,
  ] = await Promise.all([
    listKelasForPengajar(pengajarId, { includeNonaktif: true }),
    getKelasIdsForPengajar(pengajarId),
    listAbsensi(),
    listAbsensiDetail(),
    listKelasSiswa(),
    listSiswa(),
    listPemantauan(),
    getUserById(pengajarId),
  ]);

  const kelasPengajar =
    kelasPengajarResult.status === "ok" ? kelasPengajarResult.data : [];
  // Semua kelas milik pengajar ini (aktif + nonaktif) untuk membatasi data.
  const ownedKelasIdSet = new Set(
    ownedKelasIdsResult.status === "ok" ? ownedKelasIdsResult.data : [],
  );

  // Kelas hanya milik pengajar ini.
  const kelasById = new Map(kelasPengajar.map((item) => [item.kelas_id, item]));

  // Membership hanya kelas miliknya + status aktif; satu membership per siswa.
  const activeMemberships = kelasSiswaAll.filter(
    (item) =>
      ownedKelasIdSet.has(item.kelas_id) &&
      item.status_keanggotaan === "aktif",
  );
  const activeMembershipBySiswa = new Map();
  activeMemberships.forEach((item) => {
    if (!activeMembershipBySiswa.has(item.siswa_id)) {
      activeMembershipBySiswa.set(item.siswa_id, item);
    }
  });
  // Siswa dalam cakupan kelas pengajar ini; unik (walau di beberapa kelas).
  const siswaScopedIds = new Set(activeMemberships.map((item) => item.siswa_id));

  const siswaById = new Map(siswaAll.map((item) => [item.siswa_id, item]));

  // Pemantauan tersimpan (manual) hanya dari kelas miliknya + siswa dalam cakupan.
  const pemantauanBySiswaKelas = new Map();
  allPemantauan
    .filter(
      (item) =>
        ownedKelasIdSet.has(item.kelas_id) && siswaScopedIds.has(item.siswa_id),
    )
    .forEach((item) => {
      pemantauanBySiswaKelas.set(`${item.siswa_id}|${item.kelas_id}`, item);
    });

  // Aturan pemantauan sama seperti Admin; hanya cakupan kelas dibatasi.
  const periodEnd = todayDate();
  const periodStart = shiftDate(periodEnd, -29); // 30 hari kalender inklusif
  const finalAbsensiById = new Map(
    absensiAll
      .filter(
        (item) =>
          ownedKelasIdSet.has(item.kelas_id) &&
          item.status_absensi === "final",
      )
      .map((item) => [item.absensi_id, item]),
  );
  const finalAbsensiDalamPeriode = new Map(
    [...finalAbsensiById.values()]
      .filter(
        (item) => item.tanggal >= periodStart && item.tanggal <= periodEnd,
      )
      .map((item) => [item.absensi_id, item]),
  );

  const alfaBySiswa = new Map();
  const countedDetail = new Set();

  detailAll.forEach((item) => {
    if (
      !finalAbsensiDalamPeriode.has(item.absensi_id) ||
      item.status_kehadiran !== "alfa" ||
      !siswaScopedIds.has(item.siswa_id)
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

  const statusBySiswa = new Map();
  const latestStatusBySiswa = new Map();
  const countedStatusDetail = new Set();

  detailAll.forEach((item) => {
    const absensiItem = finalAbsensiById.get(item.absensi_id);

    if (!absensiItem || !siswaScopedIds.has(item.siswa_id)) {
      return;
    }

    const latest = latestStatusBySiswa.get(
      `${item.siswa_id}|${absensiItem.kelas_id}`,
    );

    if (!latest || lebihBaru(absensiItem, latest.absensi)) {
      latestStatusBySiswa.set(`${item.siswa_id}|${absensiItem.kelas_id}`, {
        absensi: absensiItem,
        status: item.status_kehadiran,
      });
    }

    if (!finalAbsensiDalamPeriode.has(item.absensi_id)) {
      return;
    }

    const current = statusBySiswa.get(item.siswa_id) || {
      hadir: 0,
      izin: 0,
      sakit: 0,
      alfa: 0,
    };

    if (!Object.hasOwn(current, item.status_kehadiran)) {
      return;
    }

    const detailKey =
      item.absensi_detail_id || `${item.absensi_id}|${item.siswa_id}`;

    if (countedStatusDetail.has(detailKey)) {
      return;
    }

    countedStatusDetail.add(detailKey);
    current[item.status_kehadiran] += 1;
    statusBySiswa.set(item.siswa_id, current);
  });

  const siswaAlfaTinggi = [...alfaBySiswa.entries()]
    .filter(([, jumlahAlfa]) => jumlahAlfa > 2)
    .map(([siswaId, jumlahAlfa]) => {
      const siswaItem = siswaById.get(siswaId);
      const membership = activeMembershipBySiswa.get(siswaId);
      const kelasItem = membership ? kelasById.get(membership.kelas_id) : null;
      const statusCounts = statusBySiswa.get(siswaId);
      const latestStatus = latestStatusBySiswa.get(
        `${siswaId}|${kelasItem?.kelas_id}`,
      );

      return {
        siswa_id: siswaId,
        nis: siswaItem?.nis || "-",
        nama: siswaItem?.nama || siswaId,
        kelas: kelasItem?.nama_kelas || "-",
        kelas_id: kelasItem?.kelas_id || null,
        pengajar_id: null,
        pengajarId,
        no_hp: siswaItem?.no_hp || "",
        pengajar: pengajar?.name || sessionUser.name || kelasItem?.pengajar_id || "",
        hadir: statusCounts?.hadir,
        izin: statusCounts?.izin,
        sakit: statusCounts?.sakit,
        alfa: jumlahAlfa,
        statusTerakhir: latestStatus?.status ?? null,
        absensi_id: latestStatus?.absensi?.absensi_id ?? null,
        pemantauan_id:
          pemantauanBySiswaKelas.get(`${siswaId}|${kelasItem?.kelas_id}`)
            ?.pemantauan_id ?? null,
      };
    })
    .sort((a, b) => b.alfa - a.alfa);

  return (
    <main>
      <header>
        <h1>Pemantauan</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/pemantauan">Pemantauan Ketidakhadiran</Link>
        </p>
        <p>
          Menampilkan siswa dengan jumlah alfa pada 30 hari terakhir, ambang
          lebih dari 2.
        </p>
      </header>

      <section>
        <AbsensiDataPemantauanSiswa
          data={siswaAlfaTinggi}
          role="pengajar"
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
            statusTerakhir: true,
            edit: false,
            hubungiPengajar: false,
            hubungiSiswa: true,
          }}
        />
      </section>
    </main>
  );
}
