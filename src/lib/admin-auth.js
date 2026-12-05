import { redirect } from 'next/navigation';

import { auth } from '@/auth';
import { getUserById } from '@/repositories/user-repository';

export async function requireActiveAdmin() {
  let session;

  try {
    session = await auth();
  } catch {
    redirect('/login');
  }

  // session.user.id is users.user_id, never users.auth_user_id.
  const user = session?.user;

  if (!session) {
    redirect('/login');
  }

  if (!user) {
    redirect('/login');
  }

  const sessionUserId = user.id;

  if (typeof sessionUserId !== 'string' || sessionUserId.trim() === '') {
    redirect('/login');
  }

  if (user.bootstrapPending !== false) {
    redirect('/login');
  }

  if (user.accountStatus !== 'active') {
    redirect('/login');
  }

  // Defense in depth; the fresh users.role check below remains mandatory.
  if (user.role !== 'Admin') {
    redirect('/login');
  }

  let dbUser;

  try {
    dbUser = await getUserById(sessionUserId);
  } catch {
    redirect('/login');
  }

  if (!dbUser) {
    redirect('/login');
  }

  if (dbUser.user_id !== sessionUserId) {
    redirect('/login');
  }

  if (dbUser.role !== 'Admin') {
    redirect('/login');
  }

  if (dbUser.account_status !== 'active') {
    redirect('/login');
  }

  return {
    admin: dbUser,
    adminId: dbUser.user_id,
  };
}
