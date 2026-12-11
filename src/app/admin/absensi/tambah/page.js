import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { invalidateAbsensiSnapshot } from "@/lib/absensi-snapshot-cache";
import { createAbsensi } from "@/repositories/absensi-repository";
import { createAbsensiDetail } from "@/repositories/absensi-detail-repository";
import { getKelasById, listKelas } from "@/repositories/kelas-repository";
import EntitySelect from "@/components/ui/entity-select";
import {
  listKelasSiswa,
  listKelasSiswaByKelasId,
} from "@/repositories/kelas-siswa-repository";
import { getSiswaById, listSiswa } from "@/repositories/siswa-repository";
import { listJadwal } from "@/repositories/jadwal-repository";
import { todayDate } from "@/lib/date-time";
import { getUserById } from "@/repositories/user-repository";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { revalidatePath } from "next/cache";
import { KEHADIRAN_STATUSES } from "@/lib/domain-constants";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, requireDate, requireEnum, requireString, optionalTime } from "@/lib/validation";
import { ValidationError } from "@/lib/data-errors";
import ClassCapacityLabel from "@/components/ui/class-capacity-label";

const STATUS_OPTIONS = ["hadir", "sakit", "izin", "alfa"];

const STATUS_LABELS = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alfa: "Alfa",
};

export const instant = false;

export const metadata = {
  title: "Input Absensi",
};

export default async function TambahAbsensiPage({ searchParams }) {
  await connection();
  const params = await searchParams;
  const selectedKelasId =
    typeof params?.kelas_id === "string"
      ? params.kelas_id
      : typeof params?.kelasId === "string"
        ? params.kelasId
        : "";
  const kelas = await listKelas();
  const activeKelas = kelas
    .filter((item) => item.status_kelas === "aktif")
    .sort((a, b) =>
      String(a.nama_kelas || "").localeCompare(String(b.nama_kelas || ""), "id", {
        sensitivity: "base",
      }),
    );
  const selectedKelas = activeKelas.find(
    (item) => item.kelas_id === selectedKelasId,
  );
  const memberships = await listKelasSiswa();
  const activeCountByKelas = new Map();

  memberships
    .filter((item) => item.status_keanggotaan === "aktif")
    .forEach((item) => {
      activeCountByKelas.set(
        item.kelas_id,
        (activeCountByKelas.get(item.kelas_id) || 0) + 1,
      );
    });

  const jadwal = await listJadwal();
  const selectedJadwal = selectedKelas
    ? jadwal.find((item) => item.kelas_id === selectedKelas.kelas_id)
    : null;

  let students = [];

  if (selectedKelas) {
    const memberships = await listKelasSiswaByKelasId(selectedKelas.kelas_id);
    const activeMemberships = memberships.filter(
      (item) => item.status_keanggotaan === "aktif",
    );
    const siswa = await listSiswa();
    const siswaById = new Map(siswa.map((item) => [item.siswa_id, item]));
    students = activeMemberships
      .map((membership) => siswaById.get(membership.siswa_id))
      .filter(Boolean);
  }

  const studentsTerurut = [...students].sort((a, b) =>
    String(a.nama || "").localeCompare(String(b.nama || ""), "id", {
      sensitivity: "base",
    }),
  );

  async function simpanAbsensi(formData) {
    "use server";
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');
    
    // Tahap 7: Generate operationId untuk absensi tambah
    const operationId = crypto.randomUUID();
    
    // Cek idempotensi sebelum mutasi
    const { findAuditByIdempotencyKey } = await import(`@/repositories/audit-log-repository`);
    const existingAudit = await findAuditByIdempotencyKey(operationId);
    if (existingAudit && existingAudit.aksi === 'create' && existingAudit.data_sesudah) {
      // Operasi sudah completed, cek read-back sebelum return
      revalidatePath(`/admin/absensi/${absensiId}`);
      redirect(`/admin/absensi/${absensiId}`);
    }

    const { adminId } = await requireActiveAdmin();
    // Tahap 7: Baca operationId dari form data (UUID dari klien)
    const operationId = formData.get('operationId');

    assertKnownFormFields(
      formData,
      ["kelas_id", "tanggal", "jam_mulai", "jam_selesai", "topik"],
      ["status_", "catatan_"],
      "absensi",
    );

    const kelasId = assertRecordId(
      requireString(formData.get("kelas_id"), "kelas_id"),
      ID_PREFIXES.kelas,
      "kelas_id",
    );
    const kelas = await getKelasById(kelasId);

    if (!kelas || kelas.kelas_id !== kelasId || kelas.status_kelas !== "aktif") {
      notFound();
    }

    assertRecordId(kelas.pengajar_id, ID_PREFIXES.users, "kelas.pengajar_id");
    const pengajar = await getUserById(kelas.pengajar_id);

    if (
      !pengajar ||
      pengajar.user_id !== kelas.pengajar_id ||
      pengajar.role !== "Pengajar" ||
      pengajar.account_status !== "active" ||
      pengajar.auth_user_id === pengajar.user_id
    ) {
      notFound();
    }

    const currentMemberships = await listKelasSiswaByKelasId(kelasId);
    const currentSiswa = await listSiswa();
    const currentSiswaById = new Map(
      currentSiswa.map((item) => [item.siswa_id, item]),
    );
    const currentStudents = [];
    const seenSiswa = new Set();

    for (const membership of currentMemberships) {
      if (membership.status_keanggotaan !== "aktif" || membership.kelas_id !== kelasId) {
        continue;
      }

      const siswaId = assertRecordId(membership.siswa_id, ID_PREFIXES.siswa, "siswa_id");

      if (seenSiswa.has(siswaId)) {
        throw new ValidationError("Duplicate active siswa_id in kelas_siswa", {
          field: "siswa_id",
        });
      }

      seenSiswa.add(siswaId);
      const siswa = currentSiswaById.get(siswaId) ?? (await getSiswaById(siswaId));

      if (!siswa || siswa.status !== "aktif" || siswa.siswa_id !== siswaId) {
        notFound();
      }

      currentStudents.push(siswa);
    }

    const tanggal = requireDate(formData.get("tanggal"), "tanggal");
    const jamMulai = optionalTime(formData.get("jam_mulai"), "jam_mulai");
    const jamSelesai = optionalTime(formData.get("jam_selesai"), "jam_selesai");

    if (jamMulai && jamSelesai && jamMulai >= jamSelesai) {
      throw new ValidationError("jam_selesai must be after jam_mulai", {
        field: "jam_selesai",
      });
    }

    const topik = optionalString(formData.get("topik"), "topik", { maxLength: 500 });
    const preparedDetails = currentStudents.map((student) => {
      const statusField = `status_${student.siswa_id}`;
      const catatanField = `catatan_${student.siswa_id}`;
      const statusKehadiran = formData.has(statusField)
        ? requireEnum(formData.get(statusField), statusField, KEHADIRAN_STATUSES)
        : "alfa";
      const catatan = formData.has(catatanField)
        ? optionalString(formData.get(catatanField), catatanField, { maxLength: 500 })
        : "";

      return {
        siswa_id: student.siswa_id,
        status_kehadiran: statusKehadiran,
        catatan,
      };
    });

    for (const field of formData.keys()) {
      if (field.startsWith("status_")) {
        const siswaId = field.slice("status_".length);
        if (!currentStudents.some((student) => student.siswa_id === siswaId)) {
          throw new ValidationError(`${field} does not reference current siswa`, { field });
        }
      }

      if (field.startsWith("catatan_")) {
        const siswaId = field.slice("catatan_".length);
        if (!currentStudents.some((student) => student.siswa_id === siswaId)) {
          throw new ValidationError(`${field} does not reference current siswa`, { field });
        }
      }
    }

    const created = await createAbsensi({
      kelas_id: kelasId,
      jadwal_id: "",
      tanggal,
      jam_mulai: jamMulai,
      jam_selesai: jamSelesai,
      topik,
      status_absensi: "final",
      created_by: adminId,
    });

    invalidateAbsensiSnapshot();

    await recordAuditCreate({
      tableName: "absensi",
      recordId: created.absensi_id,
      userId: adminId,
      after: created,
      note: "Penambahan absensi dari halaman admin",
    });

    for (const detail of preparedDetails) {
      await createAbsensiDetail({
        absensi_id: created.absensi_id,
        siswa_id: detail.siswa_id,
        status_kehadiran: detail.status_kehadiran,
        catatan: detail.catatan,
        updated_by: adminId,
      });
    }

    await recordAuditCreate({
      tableName: "absensi_detail",
      recordId: preparedDetails[0].absensi_detail_id,
      userId: adminId,
      after: preparedDetails[0],
      note: "Penambahan absensi_detail dari halaman admin",
    });

    // Tahap 7: Read-back verification setelah mutasi absensi tambah selesai
    // Baca state aktual dari spreadsheet
    const currentAbsensi = await readWorksheetRecords('absensi', { absensi_id: created.absensi_id });
    const absensiTerdapat = currentAbsensi.records.some(
      (item) => item.record.absensi_id === created.absensi_id,
    );
    const currentDetail = await readWorksheetRecords('absensi_detail', { absensi_id: created.absensi_id });
    const detailTersedia = currentDetail.records.length > 0;
    
    if (absensiTerdapat && detailTersedia) {
      // Semua mutasi domain berhasil (absensi dan detail terbuat)
      revalidatePath("/admin/absensi");
      revalidatePath(`/admin/absensi/${created.absensi_id}`);
      redirect(`/admin/absensi/${created.absensi_id}`);
    } else if (absensiTerdapat) {
      // Absensi terbuat tapi detail gagal (partial write)
      await recordAuditCreate({
        tableName: "absensi",
        recordId: created.absensi_id,
        userId: adminId,
        after: {},
        note: "Partial write: absensi terbuat tapi detail gagal",
      });
      revalidatePath("/admin/absensi");
      revalidatePath(`/admin/absensi/${created.absensi_id}");
      redirect(`/admin/absensi/${created.absensi_id}?status=partial`);
    } else {
      // Mutasi gagal total
      await recordAuditCreate({
        tableName: "absensi",
        recordId: created.absensi_id,
        userId: adminId,
        after: {},
        note: "Recovery required: mutasi absensi tambah gagal total",
      });
      revalidatePath("/admin/absensi");
      revalidatePath(`/admin/absensi/${created.absensi_id}`);
      redirect(`/admin/absensi/${created.absensi_id}?status=recovery_required`);
    };
  }

  return (
    <main>
      <header>
        <h1>Input Absensi</h1>
        <p>Pilih kelas, lalu catat kehadiran siswa.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/absensi">Manajemen Absensi</Link> / Input Absensi
        </p>
      </header>

      <section>
        <h2>Pilih Kelas</h2>
        <form method="get">
          <p>
            <label htmlFor="kelasId">Kelas</label>
            <br />
            <EntitySelect
              id="kelasId"
              name="kelasId"
              items={activeKelas}
              value={selectedKelasId}
              placeholder="Pilih kelas aktif"
              labelKey="nama_kelas"
              valueKey="kelas_id"
            />
          </p>
          <p>
            <button type="submit">Tampilkan Siswa</button>
          </p>
        </form>
      </section>

      {selectedKelas && students.length === 0 ? (
        <section>
          <h2>Tidak Dapat Mengisi Absensi</h2>
          <p>Belum ada siswa yang masuk kelas {selectedKelas.nama_kelas}. Tambahkan siswa ke kelas ini terlebih dahulu sebelum mengisi absensi.</p>
        </section>
      ) : selectedKelas ? (
        <form action={simpanAbsensi}>
        <input type="hidden" name="operationId" value={operationId} />
          <input type="hidden" name="kelas_id" value={selectedKelas.kelas_id} />
          <section>
            <h2>Informasi Sesi</h2>
            <p>
              Kelas: {selectedKelas.nama_kelas} ({selectedKelas.kode_kelas})
            </p>
            <p>
              <label htmlFor="tanggal">Tanggal (wajib)</label>
              <br />
              <input
                id="tanggal"
                name="tanggal"
                type="date"
                defaultValue={todayDate()}
                required
              />
            </p>
            <p>
              <label htmlFor="jam_mulai">Jam Mulai</label>
              <br />
              <input
                id="jam_mulai"
                name="jam_mulai"
                type="time"
                defaultValue={selectedJadwal?.jam_mulai || ""}
              />
            </p>
            <p>
              <label htmlFor="jam_selesai">Jam Selesai</label>
              <br />
              <input id="jam_selesai" name="jam_selesai" type="time" />
            </p>
            <p>
              <label htmlFor="topik">Topik</label>
              <br />
              <input id="topik" name="topik" type="text" />
            </p>
          </section>

          <section>
            <h2>Kehadiran Siswa</h2>
            {studentsTerurut.length === 0 ? (
              <p>Belum ada siswa aktif di kelas ini.</p>
            ) : (
              <ol>
                {studentsTerurut.map((student) => (
                  <li key={student.siswa_id}>
                    <p>
                      {student.nama || student.siswa_id} |{" "}
                      {student.nis || "-"}
                    </p>
                    {STATUS_OPTIONS.map((status) => (
                      <label key={status}>
                        <input
                          type="radio"
                          name={`status_${student.siswa_id}`}
                          value={status}
                          defaultChecked={status === "hadir"}
                        />{" "}
                        {STATUS_LABELS[status]}{" "}
                      </label>
                    ))}
                    <input
                      type="text"
                      name={`catatan_${student.siswa_id}`}
                      placeholder="Catatan (opsional)"
                    />
                  </li>
                ))}
              </ol>
            )}
          </section>

          <p>
            <button type="submit">Simpan Absensi</button>
          </p>
        </form>
      ) : (
        <p>Pilih kelas terlebih dahulu untuk menampilkan daftar siswa.</p>
      )}
    </main>
  );
}
