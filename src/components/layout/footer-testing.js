import React from "react";

// Integrasi sementara untuk testing. Hapus komponen ini setelah selesai.
const SECTION_PAGE_URL =
  "https://hajatcinta.vercel.app/api/section-page?name=footer";

export default async function FooterTesting() {
  let name = "";

  try {
    const response = await fetch(SECTION_PAGE_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });

    if (response.ok) {
      const payload = await response.json();
      name = payload?.data?.name || "";
    }
  } catch {
    name = "";
  }

  if (!name) {
    return null;
  }

  return (
    <>
      {" | "}
      {name}
    </>
  );
}
