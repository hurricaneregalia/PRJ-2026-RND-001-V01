import Link from "next/link";
import React from "react";

export default function LinkTambahData({
  hrefLink = "#",
  className = "btn btn-primary sm:w-fit w-full",
  textLink = "btn",
}) {
  return (
    <Link href={hrefLink} className={className}>
      + Tambah {textLink}
    </Link>
  );
}
