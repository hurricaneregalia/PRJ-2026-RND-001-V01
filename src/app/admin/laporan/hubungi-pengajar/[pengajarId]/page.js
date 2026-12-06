import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";
import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import BackButton from "@/components/ui/back-button";
import WhatsAppSubmitButton from "@/components/ui/whatsapp-submit-button";
import ContactHistoryList from "@/components/ui/contact-history-list";
import AttendanceCaseSummary from "@/components/ui/attendance-case-summary";
import { todayDate } from "@/lib/date-time";
import { assertRecordId, parseRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { listAbsensi } from "@/repositories/absensi-repository";
import { listAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { getKelasById } from "@/repositories/kelas-repository";
import { listKelasSiswaByKelasId } from "@/repositories/kelas-siswa-repository";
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

export const instant = false;

export const metadata = {
  title: "Hubungi Pengajar",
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

function buildMessage({
  pengajarName,
  pengajarJenisKelamin,
  siswa,
  kelas,
  data,
  periodStart,
  periodEnd,
}) {
  const sapaan = pengajarJenisKelamin === "P" ? "Ibu" : "Bapak";
  const siswaPageUrl = `http://localhost:3000/siswa/${encodeURIComponent(siswa.siswa_id)}?periode=30`;

  return [
    `Halo ${sapaan} ${pengajarName},`,
    "",
    `Kami ingin informasikan bahwa siswa ${siswa.nama} (NIS: ${siswa.nis || "-"}) kelas ${kelas.nama_kelas} memiliki status Alfa sebanyak ${data.jumlahAlfa} kali dalam periode ${periodStart} sampai ${periodEnd}.`,
    `Rekap kehadiran: Hadir ${data.rekap.hadir}, Izin ${data.rekap.izin}, Sakit ${data.rekap.sakit}, Alfa ${data.rekap.alfa}.`,
    "",
    `Mohon bantuan ${sapaan} untuk memperhatikan kondisi siswa tersebut dan melakukan tindak lanjut agar kehadirannya dalam pembelajaran dapat lebih baik.`,
    "",
    "Terima kasih atas perhatian dan kerja samanya.",
    "",
    "Detail pemantauan siswa:",
    siswaPageUrl,
  ].join("\n");
}

function getStringParam(value) {
  return typeof value === "string" ? value.trim() : "";
}

export default async function HubungiPengajarPage({ params, searchParams }) {
  await connection();
  // Tahap 7: Generate UUID operationId di klien sebelum Server Action dipanggil
  const operationId = crypto.randomUUID();
  const { pengajarId } = await params;
  const query = await searchParams;
  const siswaId = getStringParam(query?.siswaId);
  const kelasId = getStringParam(query?.kelasId);
  const status = getStringParam(query?.status);
  const session = await auth();
  const currentUserId = session?.user?.id || "";
  const pengajarRef = parseRecordId(pengajarId);
  const siswaRef = parseRecordId(siswaId);
  const kelasRef = parseRecordId(kelasId);
  const pengajar =
    pengajarRef?.prefix === "USR" ? await getUserById(pengajarId) : null;

  if (!pengajar || pengajar.role !== "Pengajar") {
    return (
      <main>
        <h1>Pengajar tidak ditemukan</h1>
        <p>Data pengajar tidak tersedia atau pengguna bukan pengajar.</p>
        <p>
          <Link href="/admin/laporan">Kembali ke Laporan</Link>
        </p>
      </main>
    );
  }

  if (siswaRef?.prefix !== "SIS" || kelasRef?.prefix !== "KLS") {
    return (
      <main>
        <h1>Kasus tidak ditemukan</h1>
        <p>Parameter siswaId dan kelasId diperlukan untuk membuka kasus ini.</p>
        <p>
          <Link href="/admin/pemantauan">Kembali ke Pemantauan</Link>
        </p>
      </main>
    );
  }

  const [kelas, siswa] = await Promise.all([
    getKelasById(kelasId),
    getSiswaById(siswaId),
  ]);

  if (!kelas || kelas.pengajar_id !== pengajar.user_id) {
    return (
      <main>
        <h1>Kelas tidak ditemukan</h1>
        <p>Kelas tidak tersedia atau bukan kelas yang diajar pengajar ini.</p>
        <p>
          <Link href="/admin/pemantauan">Kembali ke Pemantauan</Link>
        </p>
      </main>
    );
  }

  if (!siswa) {
    return (
      <main>
        <h1>Siswa tidak ditemukan</h1>
        <p>Data siswa untuk kasus ini tidak tersedia.</p>
        <p>
          <Link href="/admin/pemantauan">Kembali ke Pemantauan</Link>
        </p>
      </main>
    );
  }

  const periodEnd = todayDate();
  const periodStart = shiftDate(periodEnd, -30);
  const [absensi, detail, pemantauan] = await Promise.all([
    listAbsensi(),
    listAbsensiDetail(),
    findActivePemantauan(siswa.siswa_id, kelas.kelas_id),
  ]);
  const data = buildCaseData({
    absensi,
    detail,
    kelasId: kelas.kelas_id,
    siswaId: siswa.siswa_id,
    periodStart,
    periodEnd,
  });
  const riwayat = pemantauan
    ? await listRiwayatKontakByPemantauanId(pemantauan.pemantauan_id)
    : [];
  const riwayatTerurut = [...riwayat].sort((left, right) =>
    String(right.tanggal_kontak).localeCompare(String(left.tanggal_kontak)),
  );
  const nomorWhatsApp = normalizeWhatsAppNumber(pengajar.no_hp);
  const pesan = buildMessage({
    pengajarName: pengajar.name,
    pengajarJenisKelamin: pengajar.jenis_kelamin,
    siswa,
    kelas,
    data,
    periodStart,
    periodEnd,
  });
  const waUrl = nomorWhatsApp
    ? `https://wa.me/${nomorWhatsApp}?text=${encodeURIComponent(pesan)}`
    : "";
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');
  const halamanKasus = `/admin/laporan/hubungi-pengajar/${pengajar.user_id}?siswaId=${encodeURIComponent(siswa.siswa_id)}&kelasId=${encodeURIComponent(kelas.kelas_id)}`;

  async function tandaiSudahDihubungi(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    assertKnownFormFields(formData, [], [], "riwayat_kontak");

    const verifiedAdminId = assertRecordId(adminId, ID_PREFIXES.users, "adminId");
    const pengajarId = assertRecordId(
      pengajar.user_id,
      ID_PREFIXES.users,
      "pengajar_id",
    );
    const kelasId = assertRecordId(kelas.kelas_id, ID_PREFIXES.kelas, "kelas_id");
    const siswaId = assertRecordId(siswa.siswa_id, ID_PREFIXES.siswa, "siswa_id");

    const [currentPengajar, currentKelas, currentSiswa] = await Promise.all([
      getUserById(pengajarId),
      getKelasById(kelasId),
      getSiswaById(siswaId),
    ]);

    if (
      !currentPengajar ||
      currentPengajar.user_id !== pengajarId ||
      currentPengajar.role !== "Pengajar" ||
      currentPengajar.account_status !== "active" ||
      currentPengajar.auth_user_id === currentPengajar.user_id ||
      !currentKelas ||
      currentKelas.kelas_id !== kelasId ||
      currentKelas.status_kelas !== "aktif" ||
      currentKelas.pengajar_id !== currentPengajar.user_id ||
      !currentSiswa ||
      currentSiswa.siswa_id !== siswaId ||
      currentSiswa.status !== "aktif"
    ) {
      notFound();
    }

    assertRecordId(currentKelas.pengajar_id, ID_PREFIXES.users, "kelas.pengajar_id");

    const currentMemberships = await listKelasSiswaByKelasId(currentKelas.kelas_id);
    const currentMembership = currentMemberships.find(
      (item) =>
        item.kelas_id === currentKelas.kelas_id &&
        item.siswa_id === currentSiswa.siswa_id &&
        item.status_keanggotaan === "aktif",
    );

    if (!currentMembership) {
      notFound();
    }

    assertRecordId(currentMembership.kelas_siswa_id, ID_PREFIXES.kelas_siswa, "kelas_siswa_id");
    assertRecordId(currentMembership.kelas_id, ID_PREFIXES.kelas, "kelas_id");
    assertRecordId(currentMembership.siswa_id, ID_PREFIXES.siswa, "siswa_id");

    const actionPeriodEnd = todayDate();
    const actionPeriodStart = shiftDate(actionPeriodEnd, -30);
    const [currentAbsensi, currentDetail] = await Promise.all([
      listAbsensi(),
      listAbsensiDetail(),
    ]);
    const currentData = buildCaseData({
      absensi: currentAbsensi,
      detail: currentDetail,
      kelasId: currentKelas.kelas_id,
      siswaId: currentSiswa.siswa_id,
      periodStart: actionPeriodStart,
      periodEnd: actionPeriodEnd,
    });
    const currentNomorWhatsApp = normalizeWhatsAppNumber(currentPengajar.no_hp);

    if (!currentNomorWhatsApp || currentNomorWhatsApp.length > 30) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    const currentPesan = buildMessage({
      pengajarName: currentPengajar.name,
      pengajarJenisKelamin: currentPengajar.jenis_kelamin,
      siswa: currentSiswa,
      kelas: currentKelas,
      data: currentData,
      periodStart: actionPeriodStart,
      periodEnd: actionPeriodEnd,
    });

    if (!currentPesan || currentPesan.length > 5000) {
      redirect(`${halamanKasus}&status=gagal`);
    }

    let currentPemantauan = await findActivePemantauan(
      currentSiswa.siswa_id,
      currentKelas.kelas_id,
    );

    if (currentPemantauan) {
      assertRecordId(
        currentPemantauan.pemantauan_id,
        ID_PREFIXES.pemantauan_ketidakhadiran,
        "pemantauan_id",
      );

      if (
        currentPemantauan.siswa_id !== currentSiswa.siswa_id ||
        currentPemantauan.kelas_id !== currentKelas.kelas_id ||
        currentPemantauan.status_pemantauan !== "aktif"
      ) {
        notFound();
      }
    }

    const pemantauanPayload = {
      siswa_id: currentSiswa.siswa_id,
      kelas_id: currentKelas.kelas_id,
      tanggal_mulai: todayDate(),
      jumlah_alpa_terakhir: currentData.jumlahAlfa,
      status_pemantauan: "aktif",
    };

    if (!currentPemantauan) {
      try {
        currentPemantauan = await createPemantauan(pemantauanPayload);

        await recordAuditCreate({
          tableName: "pemantauan_ketidakhadiran",
          recordId: currentPemantauan.pemantauan_id,
          userId: verifiedAdminId,
          after: currentPemantauan,
          note: "Pembuatan pemantauan dari halaman hubungi pengajar",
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
      notFound();
    }

    assertRecordId(
      currentPemantauan.pemantauan_id,
      ID_PREFIXES.pemantauan_ketidakhadiran,
      "pemantauan_id",
    );

    const currentRiwayat = await listRiwayatKontakByPemantauanId(
      currentPemantauan.pemantauan_id,
    );

    for (const item of currentRiwayat) {
      assertRecordId(item.kontak_id, ID_PREFIXES.riwayat_kontak, "kontak_id");
      assertRecordId(item.pemantauan_id, ID_PREFIXES.pemantauan_ketidakhadiran, "pemantauan_id");
      assertRecordId(item.kelas_id, ID_PREFIXES.kelas, "kelas_id");
      assertRecordId(item.siswa_id, ID_PREFIXES.siswa, "siswa_id");
      assertRecordId(item.dikirim_oleh, ID_PREFIXES.users, "dikirim_oleh");

      if (
        item.pemantauan_id !== currentPemantauan.pemantauan_id ||
        item.kelas_id !== currentKelas.kelas_id ||
        item.siswa_id !== currentSiswa.siswa_id ||
        item.pengajar_id !== currentPengajar.user_id ||
        item.penerima_id !== currentPengajar.user_id ||
        item.jenis_pengirim !== "Admin" ||
        item.jenis_penerima !== "Pengajar"
      ) {
        notFound();
      }
    }

    const sudahDihubungi = currentRiwayat.some(
      (item) =>
        item.pemantauan_id === currentPemantauan.pemantauan_id &&
        item.siswa_id === currentSiswa.siswa_id &&
        item.kelas_id === currentKelas.kelas_id &&
        item.pengajar_id === currentPengajar.user_id &&
        item.penerima_id === currentPengajar.user_id &&
        item.jenis_pengirim === "Admin" &&
        item.jenis_penerima === "Pengajar" &&
        item.tanggal_kontak === todayDate() &&
        item.dikirim_oleh === verifiedAdminId,
    );

    if (sudahDihubungi) {
      redirect(`${halamanKasus}&status=sudah`);
    }

    const kontak = await createRiwayatKontak({
      pemantauan_id: currentPemantauan.pemantauan_id,
      siswa_id: currentSiswa.siswa_id,
      kelas_id: currentKelas.kelas_id,
      pengajar_id: currentPengajar.user_id,
      jenis_pengirim: "Admin",
      jenis_penerima: "Pengajar",
      penerima_id: currentPengajar.user_id,
      nomor_whatsapp: currentNomorWhatsApp,
      pesan: currentPesan,
      jumlah_alpa_saat_kontak: currentData.jumlahAlfa,
      periode_awal: actionPeriodStart,
      periode_akhir: actionPeriodEnd,
      status_pengiriman: "dikonfirmasi_terkirim",
      dikirim_oleh: verifiedAdminId,
      tanggal_kontak: todayDate(),
    });

    await recordAuditCreate({
      tableName: "riwayat_kontak",
      recordId: kontak.kontak_id,
      userId: verifiedAdminId,
      after: kontak,
      note: "Pencatatan kontak pengajar dari halaman hubungi pengajar",
    });

    redirect(`${halamanKasus}&status=tersimpan`);
  }

  const jenisKelaminFX =
    siswa.jenis_kelamin === "P" ? "Perempuan" : "Laki-laki";
  return (
    <main>
      <header>
        <h1>Hubungi Pengajar</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/laporan">Laporan</Link> /{" "}
          <Link href="/admin/pemantauan">Pemantauan</Link> / Hubungi Pengajar
        </p>
      </header>

      {status === "tersimpan" ? <p>Riwayat kontak berhasil dicatat.</p> : null}
      {status === "sudah" ? (
        <p>Kontak untuk kasus ini sudah dicatat hari ini.</p>
      ) : null}
      {status === "gagal" ? (
        <p>
          Riwayat kontak gagal dicatat. Periksa data dan nomor WhatsApp
          pengajar.
        </p>
      ) : null}

      <section>
        <h2>Informasi Penerima Pesan</h2>
        <ul>
          <li>Nama Pengajar: {pengajar.name}</li>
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

        <form action={tandaiSudahDihubungi}>
        <input type="hidden" name="operationId" value={operationId} />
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
