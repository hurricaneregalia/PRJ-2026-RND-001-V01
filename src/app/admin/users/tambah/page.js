import Link from "next/link";
import { redirect } from "next/navigation";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { ACCOUNT_STATUSES, JENIS_KELAMIN, USER_ROLES } from "@/lib/domain-constants";
import { optionalString, requireEmail, requireEnum, requireInteger, requireString } from "@/lib/validation";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { ValidationError } from "@/lib/data-errors";
import { createUser, listUsers } from "@/repositories/user-repository";
import { recordAuditCreate } from "@/repositories/audit-log-repository";
import { revalidatePath } from "next/cache";
import RequiredFieldsForm from "@/components/ui/required-fields-form";
import RoleSelectWithLimit from "@/components/ui/role-select-with-limit";

export const metadata = {
  title: "Tambah Pengguna",
};

export default function TambahPenggunaPage() {
  async function tambahPengguna(formData) {
    "use server";

    const { adminId } = await requireActiveAdmin();

    assertKnownFormFields(
      formData,
      ["name", "email", "jenis_kelamin", "no_hp", "role", "account_status", "limit_kelas"],
      [],
      "users",
    );

    const name = requireString(formData.get("name"), "name", { maxLength: 200 });
    const email = requireEmail(formData.get("email"), "email");
    const jenisKelamin = requireEnum(
      formData.get("jenis_kelamin"),
      "jenis_kelamin",
      JENIS_KELAMIN,
    );
    const noHp = optionalString(formData.get("no_hp"), "no_hp", { maxLength: 30 });
    const role = requireEnum(formData.get("role"), "role", USER_ROLES);
    const accountStatus = requireEnum(
      formData.get("account_status"),
      "account_status",
      ACCOUNT_STATUSES,
    );
    // `users.limit_kelas` numeric; tidak ada Number(...||0) silent.
    const limitRaw = formData.get("limit_kelas");
    const limitKelas =
      role === "Pengajar"
        ? Number(requireInteger(limitRaw, "limit_kelas", { min: 0, max: 10000 }))
        : limitRaw === null || limitRaw === undefined || String(limitRaw).trim() === ""
          ? 2
          : Number(requireInteger(limitRaw, "limit_kelas", { min: 0, max: 10000 }));

    const allUsers = await listUsers();
    const emailConflict = allUsers.some(
      (entry) => String(entry.email || "").trim().toLowerCase() === email,
    );
    const authUserIdConflict = allUsers.some(
      (entry) => String(entry.auth_user_id || "").trim() === email,
    );

    if (emailConflict || authUserIdConflict) {
      throw new ValidationError("email or auth_user_id is already in use", {
        field: "email",
      });
    }

    const created = await createUser({
      auth_user_id: email,
      email,
      name,
      jenis_kelamin: jenisKelamin,
      role,
      account_status: accountStatus,
      photo_url: "",
      no_hp: noHp,
      limit_kelas: limitKelas,
    });

    await recordAuditCreate({
      tableName: "users",
      recordId: created.user_id,
      userId: adminId,
      after: created,
      note: "Penambahan pengguna dari halaman admin",
    });

    revalidatePath("/admin/users");
    redirect("/admin/users");
  }

  return (
    <main>
      <header>
        <h1>Tambah Pengguna</h1>
        <p>Buat akun Admin atau Pengajar baru.</p>
        <p>
          <Link href="/admin">Dashboard</Link> /{" "}
          <Link href="/admin/users">Manajemen Pengguna</Link> / Tambah Pengguna
        </p>
      </header>

      <RequiredFieldsForm
        action={tambahPengguna}
        submitText="Simpan Pengguna"
        pendingText="Menyimpan..."
      >
        <section>
          <p>
            <label htmlFor="name">Nama (wajib)</label>
            <br />
            <input id="name" name="name" type="text" autoComplete="name" required />
          </p>
          <p>
            <label htmlFor="jenis_kelamin">Jenis Kelamin (wajib)</label>
            <br />
            <select
              id="jenis_kelamin"
              name="jenis_kelamin"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Pilih
              </option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </p>
          <p>
            <label htmlFor="email">Email (wajib)</label>
            <br />
            <input id="email" name="email" type="email" autoComplete="email" required />
          </p>
          <p>
            <label htmlFor="no_hp">Nomor WhatsApp</label>
            <br />
            <input id="no_hp" name="no_hp" type="tel" autoComplete="tel" />
          </p>

          <RoleSelectWithLimit />
          <p>
            <label htmlFor="account_status">Status Akun</label>
            <br />
            <select id="account_status" name="account_status" defaultValue="active">
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </p>
        </section>
      </RequiredFieldsForm>
    </main>
  );
}
