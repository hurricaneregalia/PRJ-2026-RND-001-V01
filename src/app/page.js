import Link from "next/link";
import React from "react";

export default function Home() {
  return (
    <div>
      Home
      <p>
        <Link href="/login">Login</Link>
      </p>{" "}
    </div>
  );
}
