"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Breadcrumbs() {
  const pathname = usePathname();

  const paths = pathname.split("/").filter(Boolean);

  const breadcrumbLabels = {
    admin: "Admin",
    documents: "Documents",
    add: "Add Document",
    edit: "Edit Document",
    settings: "Settings",
    users: "Users",
  };

  const formatLabel = (path) => {
    return (
      breadcrumbLabels[path] ||
      path.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
    );
  };

  return (
    <div className="breadcrumbs text-sm px-4 my-4">
      <ul>
        <li className=" cursor-pointer">
          <Link href="/">Home</Link>
        </li>

        {paths.map((path, index) => {
          const url = "/" + paths.slice(0, index + 1).join("/");

          const isLast = index === paths.length - 1;

          return (
            <li key={url} className=" cursor-pointer">
              {isLast ? (
                <span>{formatLabel(path)}</span>
              ) : (
                <Link href={url}>{formatLabel(path)}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
