"use server";

import { notFound, redirect } from "next/navigation";

import { requireActiveAdmin } from "@/lib/admin-auth";
import { simpanInformasiSekolah } from "@/services/sekolah-service";
import { listSekolah } from "@/repositories/sekolah-repository";
import { assertRecordId } from "@/lib/id-generator";
import { ID_PREFIXES } from "@/lib/sheet-schema";
import { assertKnownFormFields } from "@/lib/server-action-form";
import { optionalString, optionalUrl, requireEmail, requireString } from "@/lib/validation";

export async function simpanInformasiSekolahAction(formData) {
  const { adminId } = await requireActiveAdmin();
import { revalidatePath } from "next/cache";

  assertKnownFormFields(
    formData,
    ["nama_sekolah", "alamat", "no_hp", "logo", "email"],
    [],
    "sekolah",
  );

  const namaSekolah = requireString(formData.get("nama_sekolah"), "nama_sekolah", {
    maxLength: 200,
  });
  const alamat = requireString(formData.get("alamat"), "alamat", { maxLength: 500 });
  const noHp = requireString(formData.get("no_hp"), "no_hp", { maxLength: 30 });
  const logo = optionalString(formData.get("logo"), "logo", { maxLength: 1000 });
  const logoUrl = logo ? optionalUrl(logo, "logo", { maxLength: 1000 }) : "";
  const email = requireEmail(formData.get("email"), "email");

  const sekolahRecords = await listSekolah();

  if (sekolahRecords.length > 1) {
    notFound();
  }

  if (sekolahRecords.length === 1) {
    const sekolahId = assertRecordId(
      sekolahRecords[0].sekolah_id,
      ID_PREFIXES.sekolah,
      "sekolah_id",
    );

    if (sekolahRecords[0].sekolah_id !== sekolahId) {
      notFound();
    }
  }

  await simpanInformasiSekolah({
    data: {
      nama_sekolah: namaSekolah,
      alamat,
      no_hp: noHp,
      logo: logoUrl,
      email,
    },
    actorId: adminId,
  });

      revalidatePath("/admin/sekolah");
    redirect("/admin/sekolah");
}
