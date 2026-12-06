import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { connection } from "next/server";

import { auth } from "@/auth";
import { requireActiveAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";
import BackButton from "@/components/ui/back-button";
import { getUserById, listUsers, updateUser } from "@/repositories/user-repository";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, requireEmail, requireString } from "@/lib/validation";
import { ValidationError } from "@/lib/data-errors";

export const instant = false;

export const metadata = {
  title: "Edit Profil",
};

export default async function EditProfilAdminPage() {
  await connection();
  const session = await auth();
  const user = session?.user?.id ? await getUserById(session.user.id) : null;

  if (!user) {
    return (
      <main>
        <h1>Edit Profil</h1>
        <p>Profil tidak ditemukan.</p>
        <p>
          <Link href="/admin">Dashboard</Link>
        </p>
      </main>
    );
  }

  async function simpanProfil(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(formData, ["name", "email", "no_hp"], [], "profil");

    const normalizedAdminId = assertRecordId(adminId, ID_PREFIXES.users, "user_id");
    const currentUser = await getUserById(normalizedAdminId);

    if (
      !currentUser ||
      currentUser.user_id !== normalizedAdminId ||
      currentUser.role !== "Admin" ||
      currentUser.account_status !== "active" ||
      currentUser.auth_user_id === currentUser.user_id
    ) {
      notFound();
    }

    const name = requireString(formData.get("name"), "name", { maxLength: 200 });
    const email = requireEmail(formData.get("email"), "email");
    const noHp = optionalString(formData.get("no_hp"), "no_hp", { maxLength: 30 });

    const allUsers = await listUsers();
    const emailConflict = allUsers.some(
      (entry) =>
        entry.user_id !== normalizedAdminId &&
        String(entry.email || "").trim().toLowerCase() === email,
    );
    const authUserIdConflict = allUsers.some(
      (entry) =>
        entry.user_id !== normalizedAdminId &&
        String(entry.auth_user_id || "").trim() ===
          String(currentUser.auth_user_id || "").trim() &&
        String(entry.auth_user_id || "").trim() !== "",
    );

    if (emailConflict || authUserIdConflict) {
      throw new ValidationError("email or auth_user_id is already in use", {
        field: "email",
      });
    }

    await updateUser(normalizedAdminId, {
      name,
      email,
      no_hp: noHp,
    });

    await recordAuditUpdate({
      tableName: "users",
      recordId: normalizedAdminId,
      userId: adminId,
      before: currentUser,
      after: {
        name: name,
        email: email,
        no_hp: noHp,
      },
      note: "Perubahan profil dari halaman admin",
    });

    revalidatePath("/admin/profil");
    redirect("/admin/profil");
  }

  return (
    <main>
      <header>
        <h1>Edit Profil</h1>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/profil">Profil Saya</Link> / Edit Profil
        </p>
      </header>

      <form action={simpanProfil}>
        <section>
          <p>
            <label htmlFor="nama">Nama Lengkap</label>
            <br />
            <input
              id="nama"
              name="name"
              type="text"
              defaultValue={user.name}
              autoComplete="name"
              required
            />
          </p>
          <p>
            <label htmlFor="email">Email</label>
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
            <label htmlFor="nomor-hp">Nomor HP</label>
            <br />
            <input
              id="nomor-hp"
              name="no_hp"
              type="tel"
              defaultValue={user.no_hp}
              autoComplete="tel"
            />
          </p>
        </section>
        <p>
          <button type="submit">Simpan</button>
          <BackButton btnText="Batal" />
        </p>
      </form>
    </main>
  );
}
