import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";

import AttendanceCaseSummary from "@/components/ui/attendance-case-summary";
import BackButton from "@/components/ui/back-button";
import ContactHistoryList from "@/components/ui/contact-history-list";
import WhatsAppSubmitButton from "@/components/ui/whatsapp-submit-button";
import { todayDate } from "@/lib/date-time";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { listKelasSiswa } from "@/repositories/kelas-siswa-repository";
import {
  createPemantauan,
  findActivePemantauan,
} from "@/repositories/pemantauan-ketidakhadiran-repository";
import {
  createRiwayatKontak,
  listRiwayatKontakByPemantauanId,
} from "@/repositories/riwayat-kontak-repository";
import { getSiswaById } from "@/repositories/siswa-repository";
import { getUserById } from "@/repositories/user-repository";
import { getKelasForPengajar } from "@/services/teacher-scope-service";

export const instant = false;

export const metadata = {
  title: "Hubungi Siswa",
};

function shiftDate(dateText, days) {
  const date = new Date(`${dateText}T00:00:00`);
  date.setDate(date.getDate() + days);
  const pad = (value) => String(value).padStart(2, "0");

  return [
    date.getFullYear(),
    "-",
    pad(date.getMonth() + 1),
    "-",
    pad(date.getDate()),
  ].join("");
}

// Sama seperti Admin: internasional, tanpa +, spasi, atau tanda baca.
function normalizeWhatsAppNumber(value) {
  const digits = String(value ?? "").replace(/\D/g, "");

  if (!digits) {
    return "";
  }

  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }

  if (digits.startsWith("8")) {
    return `62${digits}`;
  }

  if (digits.startsWith("62")) {
    return digits;
  }

  return "";
}

function buildCaseData({
  absensi,
  detail,
  kelasId,
  siswaId,
  periodStart,
  periodEnd,
}) {
  const sesi = absensi.filter(
    (item) =>
      item.kelas_id === kelasId &&
      item.status_absensi === "final" &&
      item.tanggal >= periodStart &&
      item.tanggal <= periodEnd,
  );
  const sesiById = new Map(sesi.map((item) => [item.absensi_id, item]));
  const detailSiswa = detail.filter(
    (item) => sesiById.has(item.absensi_id) && item.siswa_id === siswaId,
  );
  const rekap = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
  let terakhirAlfa = "";

  for (const item of detailSiswa) {
    if (rekap[item.status_kehadiran] !== undefined) {
      rekap[item.status_kehadiran] += 1;
    }

    if (item.status_kehadiran === "alfa") {
      const tanggal = sesiById.get(item.absensi_id)?.tanggal || "";

      if (tanggal > terakhirAlfa) {
        terakhirAlfa = tanggal;
      }
    }
  }

  return {
    totalSesi: sesi.length,
    rekap,
    jumlahAlfa: rekap.alfa,
    terakhirAlfa,
  };
}

function sapaanFromJenisKelamin(value) {
  if (value === "L") {
    return "Bapak";
  }

  if (value === "P") {
    return "Ibu";
  }

  // Nilai kosong atau tidak dikenali: sapaan netral, tidak menebak.
  return "Bapak/Ibu";
}

function buildMessage({ siswa, data, periodStart, periodEnd, sapaan }) {
  const namaSiswa = siswa?.nama?.trim() || "Siswa";
  const appBaseUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siswaPageUrl = `${appBaseUrl}/siswa/${encodeURIComponent(siswa.siswa_id)}?periode=30`;

  return [
    `Assalamu'alaikum, ${namaSiswa}.`,
    "",
    `Berdasarkan catatan absensi, terdapat ${data.jumlahAlfa} kali ketidakhadiran tanpa keterangan dalam periode ${periodStart} sampai ${periodEnd}.`,
    `Rekap kehadiran: Hadir ${data.rekap.hadir}, Izin ${data.rekap.izin}, Sakit ${data.rekap.sakit}, Alfa ${data.rekap.alfa}.`,
    "",
    `${sapaan} ingin mengetahui apakah ada kendala atau alasan tertentu yang menyebabkan kamu tidak dapat hadir. Jika ada kesulitan, silakan sampaikan agar kita dapat mencari solusi bersama.`,
    "",
    "Terima kasih. Tetap semangat belajar.",
    "",
    "Wassalamu'alaikum.",
    "",
    siswaPageUrl,
  ].join("\n");
}

function getStringParam(value) {
  return typeof value === "string" ? value.trim() : "";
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

export default async function HubungiSiswaPengajarPage({
  params,
  searchParams,
}) {
  await connection();
  const sessionUser = await requirePengajar();
  const { pengajarId } = await params;
  const query = await searchParams;
  const siswaId = getStringParam(query?.siswaId);
  const kelasId = getStringParam(query?.kelasId);
  const status = getStringParam(query?.status);
  const currentUserId = sessionUser.id || "";

  // pengajarId URL tidak dipercaya; harus sama dengan session pengajar.
  if (!pengajarId || pengajarId !== currentUserId) {
    notFound();
  }

  // Pengajar aktual dari tabel users; identitas users.user_id.
  const pengajar = await getUserById(currentUserId);

  if (!pengajar || pengajar.role !== "Pengajar") {
    notFound();
  }

  if (!siswaId || !kelasId) {
    notFound();
  }

  // Kelas harus milik pengajar yang login.
  const kelasResult = await getKelasForPengajar(currentUserId, kelasId);
  if (kelasResult.status !== "ok") {
    notFound();
  }
  const kelas = kelasResult.data;

  // Siswa harus terdaftar aktif di kelas ini.
  const memberships = await listKelasSiswa();
  const isSiswaInScope = memberships.some(
    (item) =>
      item.kelas_id === kelas.kelas_id &&
      item.siswa_id === siswaId &&
      item.status_keanggotaan === "aktif",
  );
  if (!isSiswaInScope) {
    notFound();
  }

  // no_hp hanya dari tabel siswa, record siswa yang sama dengan siswaId.
  const siswa = await getSiswaById(siswaId);
  if (!siswa || String(siswa.siswa_id) !== String(siswaId)) {
    notFound();
  }

  const periodEnd = todayDate();
  const periodStart = shiftDate(periodEnd, -30);
  const [absensi, detail, pemantauan] = await Promise.all([
    listAbsensi(),
    listAbsensiDetail(),
    findActivePemantauan(siswa.siswa_id, kelas.kelas_id),
  ]);

  // Absensi/detail hanya dari kelas ini + siswa ini (sudah diverifikasi scope).
  const scopedAbsensi = absensi.filter(
    (item) => item.kelas_id === kelas.kelas_id,
  );
  const data = buildCaseData({
    absensi: scopedAbsensi,
    detail,
    kelasId: kelas.kelas_id,
    siswaId: siswa.siswa_id,
    periodStart,
    periodEnd,
  });

  // Riwayat kontak hanya untuk kasus yang sudah diverifikasi.
  const riwayatAll = pemantauan
    ? await listRiwayatKontakByPemantauanId(pemantauan.pemantauan_id)
    : [];
  // Hanya riwayat Pengajar -> Siswa untuk Pengajar ini + siswa + kelas; Admin tidak tampil.
  const riwayat = riwayatAll.filter(
    (item) =>
      item.jenis_pengirim === "Pengajar" &&
      item.jenis_penerima === "Siswa" &&
      item.pengajar_id === currentUserId &&
      item.penerima_id === siswa.siswa_id &&
      (!item.kelas_id || item.kelas_id === kelas.kelas_id),
  );
  const riwayatTerurut = [...riwayat].sort((left, right) =>
    String(right.tanggal_kontak).localeCompare(String(left.tanggal_kontak)),
  );

  // Nomor tujuan WhatsApp = no_hp siswa, bukan users.no_hp.
  const nomorWhatsApp = normalizeWhatsAppNumber(siswa.no_hp);
  // Sapaan dari users.jenis_kelamin pengajar login, bukan pengajarId URL / siswa.
  const sapaan = sapaanFromJenisKelamin(pengajar.jenis_kelamin);
  const pesan = buildMessage({
    sapaan,
    siswa,
    data,
    periodStart,
    periodEnd,
  });
  const waUrl = nomorWhatsApp
    ? `https://wa.me/${nomorWhatsApp}?text=${encodeURIComponent(pesan)}`
    : "";

  // URL halaman kasus; siswaId + kelasId selalu dipertahankan.
  const halamanKasus = `/pengajar/laporan/hubungi-siswa/${encodeURIComponent(pengajar.user_id)}?siswaId=${encodeURIComponent(siswa.siswa_id)}&kelasId=${encodeURIComponent(kelas.kelas_id)}`;

  async function tandaiSudahDihubungi() {
    "use server";

    // Revalidasi session + role + akun aktif di Server Action.
    const actionSession = await auth();
    const actionUser = actionSession?.user;
    const actionUserId = actionUser?.id || "";

    if (
      !actionUserId ||
      !actionUser ||
      actionUser.bootstrapPending ||
      actionUser.accountStatus !== "active" ||
      actionUser.role !== "Pengajar"
    ) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    // pengajarId URL harus sama dengan session Pengajar; tidak dipercaya.
    if (actionUserId !== pengajar.user_id) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    const currentPengajar = await getUserById(actionUserId);

    if (
      !currentPengajar ||
      currentPengajar.role !== "Pengajar" ||
      String(currentPengajar.user_id) !== actionUserId
    ) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    // Kelas milik Pengajar; siswa terdaftar aktif pada kelas ini.
    const currentKelasResult = await getKelasForPengajar(
      actionUserId,
      kelas.kelas_id,
    );
    if (currentKelasResult.status !== "ok") {
      redirect(`${halamanKasus}&status=gagal`);
    }
    const currentKelas = currentKelasResult.data;

    const currentMemberships = await listKelasSiswa();
    const isSiswaInScope = currentMemberships.some(
      (item) =>
        item.kelas_id === currentKelas.kelas_id &&
        item.siswa_id === siswa.siswa_id &&
        item.status_keanggotaan === "aktif",
    );
    if (!isSiswaInScope) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    // Ambil ulang siswa + no_hp dari database; tidak mempercayai client.
    const currentSiswa = await getSiswaById(siswa.siswa_id);
    if (!currentSiswa || String(currentSiswa.siswa_id) !== siswa.siswa_id) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    const actionPeriodEnd = todayDate();
    const actionPeriodStart = shiftDate(actionPeriodEnd, -30);
    const [currentAbsensi, currentDetail] = await Promise.all([
      listAbsensi(),
      listAbsensiDetail(),
    ]);
    const scopedAbsensi = currentAbsensi.filter(
      (item) => item.kelas_id === currentKelas.kelas_id,
    );
    const currentData = buildCaseData({
      absensi: scopedAbsensi,
      detail: currentDetail,
      kelasId: currentKelas.kelas_id,
      siswaId: currentSiswa.siswa_id,
      periodStart: actionPeriodStart,
      periodEnd: actionPeriodEnd,
    });

    // Nomor tujuan WhatsApp = no_hp siswa, bukan users.no_hp.
    const currentNomorWhatsApp = normalizeWhatsAppNumber(currentSiswa.no_hp);
    if (!currentNomorWhatsApp) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    // Pemantauan ketidakhadiran existing; hanya membuat bila belum ada.
    let currentPemantauan = await findActivePemantauan(
      currentSiswa.siswa_id,
      currentKelas.kelas_id,
    );

    if (!currentPemantauan) {
      try {
        currentPemantauan = await createPemantauan({
          siswa_id: currentSiswa.siswa_id,
          kelas_id: currentKelas.kelas_id,
          tanggal_mulai: todayDate(),
          jumlah_alpa_terakhir: currentData.jumlahAlfa,
          status_pemantauan: "aktif",
        });

        await recordAuditCreate({
          tableName: "pemantauan_ketidakhadiran",
          recordId: currentPemantauan.pemantauan_id,
          userId: actionUserId,
          after: currentPemantauan,
          note: "Pembuatan pemantauan dari halaman hubungi siswa pengajar",
        });
      } catch (error) {
        if (
          error?.code !== "CONFLICT" &&
          error?.code !== "DATA_INTEGRITY_ERROR"
        ) {
          throw error;
        }

        currentPemantauan = await findActivePemantauan(
          currentSiswa.siswa_id,
          currentKelas.kelas_id,
        );
      }
    }

    if (!currentPemantauan) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    const currentRiwayat = await listRiwayatKontakByPemantauanId(
      currentPemantauan.pemantauan_id,
    );
    const sudahDihubungi = currentRiwayat.some(
      (item) =>
        item.siswa_id === currentSiswa.siswa_id &&
        item.kelas_id === currentKelas.kelas_id &&
        item.tanggal_kontak === todayDate() &&
        item.jenis_pengirim === "Pengajar" &&
        item.jenis_penerima === "Siswa" &&
        item.pengajar_id === actionUserId &&
        item.penerima_id === currentSiswa.siswa_id &&
        item.dikirim_oleh === actionUserId,
    );

    if (sudahDihubungi) {
      redirect(`${halamanKasus}&status=sudah`);
    }

    // Pesan dibentuk server-side dari data siswa + kelas + absensi terverifikasi.
    const currentPesan = buildMessage({
      sapaan: sapaanFromJenisKelamin(currentPengajar.jenis_kelamin),
      siswa: currentSiswa,
      data: currentData,
      periodStart: actionPeriodStart,
      periodEnd: actionPeriodEnd,
    });

    // Pengajar -> Siswa.
    const kontak = await createRiwayatKontak({
      pemantauan_id: currentPemantauan.pemantauan_id,
      siswa_id: currentSiswa.siswa_id,
      kelas_id: currentKelas.kelas_id,
      pengajar_id: currentPengajar.user_id,
      jenis_pengirim: "Pengajar",
      jenis_penerima: "Siswa",
      penerima_id: currentSiswa.siswa_id,
      nomor_whatsapp: currentNomorWhatsApp,
      pesan: currentPesan,
      jumlah_alpa_saat_kontak: currentData.jumlahAlfa,
      periode_awal: actionPeriodStart,
      periode_akhir: actionPeriodEnd,
      status_pengiriman: "dikonfirmasi_terkirim",
      dikirim_oleh: actionUserId,
      tanggal_kontak: todayDate(),
    });

    await recordAuditCreate({
      tableName: "riwayat_kontak",
      recordId: kontak.kontak_id,
      userId: actionUserId,
      after: kontak,
      note: "Pencatatan kontak siswa dari halaman hubungi siswa pengajar",
    });

    redirect(`${halamanKasus}&status=tersimpan`);
  }

  return (
    <main>
      <header>
        <h1>Hubungi Siswa</h1>
        <p>
          <Link href="/pengajar">Dashboard</Link> /{" "}
          <Link href="/pengajar/laporan">Laporan</Link> /{" "}
          <Link href="/pengajar/pemantauan">Pemantauan</Link> / Hubungi Siswa
        </p>
      </header>

      {status === "tersimpan" ? <p>Riwayat kontak berhasil dicatat.</p> : null}
      {status === "sudah" ? (
        <p>Kontak untuk kasus ini sudah dicatat hari ini.</p>
      ) : null}
      {status === "gagal" ? (
        <p>Riwayat kontak gagal dicatat. Periksa data dan nomor WhatsApp siswa.</p>
      ) : null}

      <section>
        <h2>Informasi Penerima Pesan</h2>
        <ul>
          <li>Nama Siswa: {siswa.nama || "-"}</li>
        </ul>
      </section>

      <section>
        <h2>Informasi Siswa</h2>

        <AttendanceCaseSummary
          siswa={siswa}
          kelas={kelas}
          data={data}
          periodStart={periodStart}
          periodEnd={periodEnd}
        />
      </section>

      <section>
        <h2>Pesan WhatsApp</h2>
        <p>
          <textarea
            id="pesan"
            defaultValue={pesan}
            rows={10}
            cols={60}
            readOnly
          />
        </p>

        {nomorWhatsApp ? null : (
          <p>Nomor WhatsApp siswa kosong atau tidak valid.</p>
        )}

        <form action={tandaiSudahDihubungi}>
          {" "}
          <p>
            <BackButton btnText="Batal" />

            <WhatsAppSubmitButton
              waUrl={waUrl}
              disabled={!waUrl || !currentUserId}
            >
              Kirim Pesan
            </WhatsAppSubmitButton>
          </p>
        </form>
      </section>

      <section>
        <h2>Riwayat Kontak</h2>
        {riwayatTerurut.length === 0 ? (
          <p>Belum ada riwayat kontak untuk kasus ini.</p>
        ) : (
          <ContactHistoryList riwayat={riwayatTerurut} />
        )}
      </section>
    </main>
  );
}
