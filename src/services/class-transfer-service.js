import { nowTimestamp } from '@/lib/date-time';
import { getKelasById } from '@/repositories/kelas-repository';
import { listKelasSiswaByKelasId, closeKelasSiswa, createKelasSiswa, updateKelasSiswa, listKelasSiswaBySiswaId } from '@/repositories/kelas-siswa-repository';
import { getSiswaById } from '@/repositories/siswa-repository';
import { getUserById } from '@/repositories/user-repository';
import {
  createPemindahanKelas,
  updatePemindahanKelas,
} from '@/repositories/pemindahan-kelas-repository';
import {
  createPemindahanKelasDetail,
  updatePemindahanKelasDetail,
} from '@/repositories/pemindahan-kelas-detail-repository';
import { ConflictError, NotFoundError, ValidationError } from '@/lib/data-errors';
import { assertRecordId } from '@/lib/id-generator';
import { ID_PREFIXES } from '@/lib/sheet-schema';
import { requireDate } from '@/lib/validation';
import { assertCapacity, readKapasitas, activeMembershipCount } from '@/lib/capacity';

function requireKelasId(value, field) {
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new ValidationError(`${field} is required`, { field });
  }

  return assertRecordId(String(value).trim(), ID_PREFIXES.kelas, field);
}

async function assertActiveKelas(kelasId, field) {
  const kelas = await getKelasById(kelasId);

  if (!kelas || kelas.kelas_id !== kelasId) {
    throw new NotFoundError(`${field} not found`, { field });
  }

  if (kelas.status_kelas !== 'aktif') {
    throw new ConflictError(`${field} must be active`, { field });
  }

  assertRecordId(kelas.pengajar_id, ID_PREFIXES.users, `${field}.pengajar_id`);
  await assertActivePengajar(kelas.pengajar_id);

  return kelas;
}

async function assertActivePengajar(pengajarId) {
  const user = await getUserById(pengajarId);

  if (
    !user ||
    user.user_id !== pengajarId ||
    user.role !== 'Pengajar' ||
    user.account_status !== 'active' ||
    user.auth_user_id === user.user_id
  ) {
    throw new ConflictError('kelas.pengajar_id must reference active Pengajar users.user_id', {
      field: 'kelas.pengajar_id',
    });
  }
}

// Tahap 5 hanya validasi kapasitas + transfer. Atomicity/partial-write tetap Tahap 7.
export async function transferStudents({
  kelasAsalId,
  kelasTujuanId,
  tanggalPemindahan,
  dilakukanOleh,
  siswaIds,
}) {
  // `kelasAsalId` kosong tidak dianggap relasi valid.
  const kelasAsalIdNorm = requireKelasId(kelasAsalId, 'kelas_asal_id');
  const kelasTujuanIdNorm = requireKelasId(kelasTujuanId, 'kelas_tujuan_id');

  if (kelasAsalIdNorm === kelasTujuanIdNorm) {
    throw new ConflictError('kelas_asal_id must differ from kelas_tujuan_id', {
      field: 'kelas_asal_id',
    });
  }

  if (!Array.isArray(siswaIds) || siswaIds.length === 0) {
    throw new ValidationError('siswaIds must contain at least one siswa_id', { field: 'siswaIds' });
  }

  const requestedSiswaIds = siswaIds.map((id) => {
    if (id === undefined || id === null || String(id).trim() === '') {
      throw new ValidationError('siswa_id is required', { field: 'siswa_id' });
    }

    return assertRecordId(String(id).trim(), ID_PREFIXES.siswa, 'siswa_id');
  });
  const uniqueSiswaIds = [...new Set(requestedSiswaIds)];

  if (uniqueSiswaIds.length !== requestedSiswaIds.length) {
    throw new ConflictError('duplicate siswa_id in siswaIds', { field: 'siswaIds' });
  }

  if (dilakukanOleh === undefined || dilakukanOleh === null || String(dilakukanOleh).trim() === '') {
    throw new ValidationError('dilakukanOleh is required', { field: 'dilakukanOleh' });
  }

  const dilakukanOlehNorm = assertRecordId(
    String(dilakukanOleh).trim(),
    ID_PREFIXES.users,
    'dilakukanOleh',
  );
  const tanggalPemindahanNorm = requireDate(tanggalPemindahan, 'tanggal_pemindahan');

  // Fresh read source + target + membership sebelum mutasi.
  const kelasAsal = await assertActiveKelas(kelasAsalIdNorm, 'kelas_asal');
  const kelasTujuan = await assertActiveKelas(kelasTujuanIdNorm, 'kelas_tujuan');

  const sourceMemberships = await listKelasSiswaByKelasId(kelasAsalIdNorm);
  const targetMemberships = await listKelasSiswaByKelasId(kelasTujuanIdNorm);
  const semuaMembership = await listKelasSiswa();
  const semuaSiswa = await listSiswa();
  const siswaById = new Map(semuaSiswa.map((item) => [item.siswa_id, item]));
  const targetActive = activeMembershipCount(
    targetMemberships,
    kelasTujuanIdNorm,
    semuaSiswa,
  );

  for (const siswaId of uniqueSiswaIds) {
    const siswa = await getSiswaById(siswaId);

    if (!siswa || siswa.siswa_id !== siswaId || siswa.status !== 'aktif') {
      throw new ConflictError(`siswa ${siswaId} must be active`, { field: 'siswa_id' });
    }

    const siswaMemberships = await listKelasSiswaBySiswaId(siswaId);
    const activeMemberships = siswaMemberships.filter((item) => item.status_keanggotaan === 'aktif');
    const source = activeMemberships.find(
      (item) => item.kelas_id === kelasAsalIdNorm && item.kelas_id !== undefined,
    );

    if (!source) {
      throw new ConflictError(`siswa ${siswaId} is not active member of kelas_asal`, {
        field: 'kelas_asal_id',
      });
    }

    const otherActive = activeMemberships.filter((item) => item.kelas_siswa_id !== source.kelas_siswa_id);

    if (otherActive.length > 0) {
      throw new ConflictError(`siswa ${siswaId} has conflicting active membership`, {
        field: 'siswa_id',
      });
    }

    if (targetActive.some((item) => item.siswa_id === siswaId && item.kelas_id === kelasTujuanIdNorm)) {
      throw new ConflictError(`siswa ${siswaId} already active in kelas_tujuan`, {
        field: 'siswa_id',
      });
    }

    if (!sourceMemberships.some((item) => item.kelas_siswa_id === source.kelas_siswa_id)) {
      throw new ConflictError(`kelas_siswa ${source.kelas_siswa_id} not in kelas_asal`, {
        field: 'kelas_siswa_id',
      });
    }
  }

  // Capacity target: activeTarget + n <= kapasitas (data terbaru).
  assertCapacity({
    activeCount: targetActive.length,
    adding: uniqueSiswaIds.length,
    kapasitas: readKapasitas(kelasTujuan),
    field: 'kelas_tujuan.kapasitas',
  });

  // Existing mutation order retained; atomicity/rollback/partial-write assigned Tahap 7.
  const selectedMemberships = sourceMemberships.filter(
    (item) => uniqueSiswaIds.includes(item.siswa_id) && item.status_keanggotaan === 'aktif',
  );

  const batch = await createPemindahanKelas({
    kelas_asal_id: kelasAsalIdNorm,
    kelas_tujuan_id: kelasTujuanIdNorm,
    tanggal_pemindahan: tanggalPemindahanNorm,
    dilakukan_oleh: dilakukanOlehNorm,
    status: 'processing',
    total_siswa: selectedMemberships.length,
    jumlah_berhasil: 0,
    jumlah_gagal: 0,
    jumlah_dilewati: 0,
    waktu_mulai: nowTimestamp(),
  });

  let berhasil = 0;
  let gagal = 0;
  let dilewati = 0;

  for (const membership of selectedMemberships) {
    const detail = await createPemindahanKelasDetail({
      pemindahan_id: batch.pemindahan_id,
      siswa_id: membership.siswa_id,
      kelas_siswa_lama_id: membership.kelas_siswa_id,
      status_siswa: 'pending',
      waktu_mulai: nowTimestamp(),
    });

    try {
      const newMembership = await createKelasSiswa({
        kelas_id: kelasTujuanIdNorm,
        siswa_id: membership.siswa_id,
        tanggal_mulai: tanggalPemindahanNorm,
        status_keanggotaan: 'pending',
      });

      await closeKelasSiswa(membership.kelas_siswa_id, tanggalPemindahanNorm);
      await updateKelasSiswa(newMembership.kelas_siswa_id, {
        status_keanggotaan: 'aktif',
      });

      await updatePemindahanKelasDetail(detail.detail_id, {
        status_siswa: 'completed',
        waktu_selesai: nowTimestamp(),
      });

      berhasil += 1;
    } catch (error) {
      await updatePemindahanKelasDetail(detail.detail_id, {
        status_siswa: 'failed',
        error_message: error?.message || 'Transfer gagal',
        waktu_selesai: nowTimestamp(),
      });

      gagal += 1;
    }
  }

  const status =
    gagal === 0 ? 'completed' : (gagal > 0 ? 'partially_completed' : 'failed');
  const finalBatch = await updatePemindahanKelas(batch.pemindahan_id, {
    status,
    jumlah_berhasil: berhasil,
    jumlah_gagal: gagal,
    jumlah_dilewati: dilewati,
    waktu_selesai: nowTimestamp(),
  });

  return finalBatch;
}
