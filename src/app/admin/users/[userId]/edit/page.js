import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { getUserById, listUsers, updateUser } from "@/repositories/user-repository";
import { ACCOUNT_STATUSES, USER_ROLES } from "@/lib/domain-constants";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, requireEmail, requireEnum, requireInteger, requireString } from "@/lib/validation";
import { ValidationError } from "@/lib/data-errors";
import { recordAuditUpdate } from "@/repositories/audit-log-repository";
import RoleSelectWithLimit from "@/components/ui/role-select-with-limit";

export const instant = false;

export const metadata = {
  title: "Edit Pengguna",
};

export default async function EditPenggunaPage({ params }) {
  await connection();
  const { userId } = await params;
  const user = await getUserById(userId);

  if (!user) {
    return (
      <main>
        <h1>Pengguna tidak ditemukan</h1>
        <p>
          <Link href="/admin/users">Kembali ke Manajemen Pengguna</Link>
        </p>
      </main>
    );
  }

  async function simpanPengguna(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["name", "email", "role", "account_status", "no_hp", "limit_kelas"],
      [],
      "users",
    );

    const normalizedUserId = assertRecordId(userId, ID_PREFIXES.users, "user_id");
    const before = await getUserById(normalizedUserId);

    if (
      !before ||
      before.user_id !== normalizedUserId ||
      before.auth_user_id === before.user_id
    ) {
      notFound();
    }

    const name = requireString(formData.get("name"), "name", { maxLength: 200 });
    const nextEmail = requireEmail(formData.get("email"), "email");
    const role = requireEnum(formData.get("role"), "role", USER_ROLES);
    const accountStatus = requireEnum(
      formData.get("account_status"),
      "account_status",
      ACCOUNT_STATUSES,
    );
    const noHp = optionalString(formData.get("no_hp"), "no_hp", { maxLength: 30 });
    // `users.limit_kelas` numeric; tidak ada Number(...||0) silent.
    const limitRaw = formData.get("limit_kelas");
    const limitKelas =
      role === "Pengajar"
        ? Number(requireInteger(limitRaw, "limit_kelas", { min: 0, max: 10000 }))
        : limitRaw === null || limitRaw === undefined || String(limitRaw).trim() === ""
          ? 0
          : Number(requireInteger(limitRaw, "limit_kelas", { min: 0, max: 10000 }));
    const update = {
      name,
      email: nextEmail,
      role,
      account_status: accountStatus,
      no_hp: noHp,
      limit_kelas: limitKelas,
    };

    let nextAuthUserId = before.auth_user_id;

    if (before.auth_user_id && before.auth_user_id === before.email) {
      nextAuthUserId = nextEmail;
      update.auth_user_id = nextEmail;
    }

    if (!nextAuthUserId || nextAuthUserId === normalizedUserId) {
      notFound();
    }

    const allUsers = await listUsers();
    const emailConflict = allUsers.some(
      (entry) =>
        entry.user_id !== normalizedUserId &&
        String(entry.email || "").trim().toLowerCase() === nextEmail,
    );
    const authUserIdConflict = allUsers.some(
      (entry) =>
        entry.user_id !== normalizedUserId &&
        String(entry.auth_user_id || "").trim() === String(nextAuthUserId || "").trim(),
    );

    if (emailConflict || authUserIdConflict) {
      throw new ValidationError("email or auth_user_id is already in use", {
        field: "email",
      });
    }

    const after = await updateUser(normalizedUserId, update);

    await recordAuditUpdate({
      tableName: "users",
      recordId: normalizedUserId,
      userId: adminId,
      before,
      after,
      note: "Perubahan pengguna dari halaman admin",
    });

    redirect("/admin/users");
  }

  return (
    <main>
      <header>
        <h1>Edit Pengguna</h1>
        <p>Ubah informasi akun pengguna.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/users">Manajemen Pengguna</Link> / Edit Pengguna
        </p>
      </header>

      <form action={simpanPengguna}>
        <section>
          <p>
            <label htmlFor="name">Nama (wajib)</label>
            <br />
            <input
              id="name"
              name="name"
              type="text"
              defaultValue={user.name}
              autoComplete="name"
              required
            />
          </p>
          <p>
            <label htmlFor="email">Email (wajib)</label>
            <br />
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={user.email}
              autoComplete="email"
              required
            />
          </p>
          <p>
            <label htmlFor="account_status">Status Akun</label>
            <br />
            <select
              id="account_status"
              name="account_status"
              defaultValue={user.account_status}
            >
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </p>
          <p>
            <label htmlFor="no_hp">Nomor WhatsApp</label>
            <br />
            <input
              id="no_hp"
              name="no_hp"
              type="tel"
              defaultValue={user.no_hp}
              autoComplete="tel"
            />
          </p>
          <RoleSelectWithLimit user={user} />
        </section>

        <p>
          <button type="submit">Simpan Perubahan</button>
        </p>
      </form>
    </main>
  );
}
