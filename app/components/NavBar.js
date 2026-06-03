"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const AUTH_ROUTES = ["/login", "/signup"];

export default function NavBar() {
  const pathname = usePathname();

  if (AUTH_ROUTES.includes(pathname)) return null;

  return (
    <nav className="top-nav">
      <Link href="/" className="nav-logo">
        DK<span>.</span>Studio
      </Link>
      <Link href="/catalog">Catalogue</Link>
      <Link href="/dashboard">Dashboard</Link>
      <Link href="/seller/products">Espace vendeur</Link>
    </nav>
  );
}