'use server';

import { requireActiveAdmin } from '@/lib/admin-auth';
import {
  decodeAbsensiCursor,
  getAbsensiBatch,
  getAbsensiSnapshot,
} from '@/lib/absensi-snapshot-cache';

export async function loadAbsensiBatch(cursor) {
  await requireActiveAdmin();

  const decoded = decodeAbsensiCursor(cursor);

  if (!decoded) {
    return { status: 'invalid_cursor' };
  }

  const snapshot = await getAbsensiSnapshot();

  if (snapshot.id !== decoded.sid) {
    const reset = getAbsensiBatch(snapshot, null);

    return {
      status: 'snapshot_changed',
      data: reset.records,
      nextCursor: reset.nextCursor,
      hasMore: reset.hasMore,
    };
  }

  const batch = getAbsensiBatch(snapshot, decoded);

  return {
    status: 'ok',
    data: batch.records,
    nextCursor: batch.nextCursor,
    hasMore: batch.hasMore,
  };
}
