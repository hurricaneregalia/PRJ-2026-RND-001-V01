import { DataIntegrityError, ValidationError } from '@/lib/data-errors';

const KAPASITAS_MAX = 10000;
const LIMIT_KELAS_MAX = 10000;

function readInteger(value, field, { min = 0, max } = {}) {
  if (value === undefined || value === null) {
    throw new DataIntegrityError(`${field} is required`, { field });
  }

  if (typeof value === 'boolean' || typeof value === 'object') {
    throw new DataIntegrityError(`${field} must be an integer`, { field });
  }

  const text = typeof value === 'string' ? value.trim() : value;

  if (text === '' || text === null || text === undefined) {
    throw new DataIntegrityError(`${field} is required`, { field });
  }

  const number = Number(text);

  if (!Number.isSafeInteger(number) || number < min || (max !== undefined && number > max)) {
    throw new DataIntegrityError(
      `${field} must be an integer >= ${min}${max !== undefined ? ` and <= ${max}` : ''}`,
      { field },
    );
  }

  return number;
}

// Tahap 5: kapasitas kelas dan limit_kelas numeric, tanpa Number(...||0) silent.
// Google Sheets mengembalikan sel sebagai string; `'3'` valid sebagai integer 3.
export function readKapasitas(kelas, field = 'kapasitas') {
  return readInteger(kelas?.kapasitas, field, { min: 0, max: KAPASITAS_MAX });
}

export function readLimitKelas(user, field = 'users.limit_kelas') {
  return readInteger(user?.limit_kelas, field, { min: 0, max: LIMIT_KELAS_MAX });
}

export function assertCapacity({ activeCount, adding, kapasitas, field = 'kapasitas' }) {
  const active = readInteger(activeCount, `${field}.activeCount`, { min: 0 });
  const n = readInteger(adding, `${field}.adding`, { min: 0 });
  const capacity = readInteger(kapasitas, field, { min: 0, max: KAPASITAS_MAX });
  const total = active + n;

  if (total > capacity) {
    throw new ValidationError(
      `${field} exceeded: ${active} active + ${n} > kapasitas ${capacity}`,
      { field },
    );
  }
}

export function activeKelasCountForTeacher(kelasList, pengajarId, exceptKelasId) {
  if (!Array.isArray(kelasList)) {
    throw new DataIntegrityError('kelas list must be an array', { field: 'kelas' });
  }

  const seenKelasIds = new Set();
  let count = 0;

  for (const item of kelasList) {
    if (
      item?.pengajar_id !== pengajarId ||
      item?.status_kelas !== 'aktif' ||
      item?.kelas_id === exceptKelasId
    ) {
      continue;
    }

    const kelasId = item?.kelas_id;

    if (!kelasId || seenKelasIds.has(kelasId)) {
      continue;
    }

    seenKelasIds.add(kelasId);
    count += 1;
  }

  return count;
}

export function activeMembershipCount(kelasSiswaList, kelasId, siswaList) {
  if (!Array.isArray(kelasSiswaList)) {
    throw new DataIntegrityError('kelas_siswa list must be an array', { field: 'kelas_siswa' });
  }

  if (!Array.isArray(siswaList)) {
    throw new DataIntegrityError('siswa list must be an array', { field: 'siswa' });
  }

  const siswaById = new Map();

  for (const siswa of siswaList) {
    if (siswa?.siswa_id && siswa?.status === 'aktif') {
      siswaById.set(siswa.siswa_id, siswa);
    }
  }

  const seenSiswaIds = new Set();
  let count = 0;

  for (const membership of kelasSiswaList) {
    if (
      membership?.kelas_id !== kelasId ||
      membership?.status_keanggotaan !== 'aktif'
    ) {
      continue;
    }

    const siswaId = membership?.siswa_id;
    const siswa = siswaById.get(siswaId);

    if (
      !siswaId ||
      !siswa ||
      siswa.siswa_id !== siswaId ||
      siswa.status !== 'aktif' ||
      seenSiswaIds.has(siswaId)
    ) {
      continue;
    }

    seenSiswaIds.add(siswaId);
    count += 1;
  }

  return count;
}
