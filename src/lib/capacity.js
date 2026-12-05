import { DataIntegrityError, ValidationError } from '@/lib/data-errors';

// Tahap 5: kapasitas kelas dan limit_kelas numeric, tanpa Number(...||0) silent.
export function readKapasitas(kelas, field = 'kapasitas') {
  const value = kelas?.kapasitas;

  if (!Number.isInteger(value) || value < 0) {
    throw new DataIntegrityError(`${field} must be an integer >= 0`, { field });
  }

  return value;
}

export function readLimitKelas(user, field = 'users.limit_kelas') {
  const value = user?.limit_kelas;

  if (!Number.isInteger(value) || value < 0) {
    throw new DataIntegrityError(`${field} must be an integer >= 0`, { field });
  }

  return value;
}

export function assertCapacity({ activeCount, adding, kapasitas, field = 'kapasitas' }) {
  const n = Number.isInteger(adding) ? adding : 0;
  const total = Number(activeCount) + n;

  if (total > kapasitas) {
    throw new ValidationError(
      `${field} exceeded: ${activeCount} active + ${n} > kapasitas ${kapasitas}`,
      { field },
    );
  }
}

export function activeKelasCountForTeacher(kelasList, pengajarId, exceptKelasId) {
  return kelasList.filter(
    (item) =>
      item.pengajar_id === pengajarId &&
      item.status_kelas === 'aktif' &&
      item.kelas_id !== exceptKelasId,
  ).length;
}

export function activeMembershipCount(kelasSiswaList, kelasId) {
  return kelasSiswaList.filter(
    (item) => item.kelas_id === kelasId && item.status_keanggotaan === 'aktif',
  ).length;
}
