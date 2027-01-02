"use client";

import { UserButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/clients", label: "Clients", roles: ["owner", "producer", "client_manager"] },
  { href: "/packages", label: "Packages" },
  { href: "/analytics", label: "Analytics", roles: ["owner"] },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/team", label: "Team", roles: ["owner"] },
  { href: "/settings", label: "Settings", roles: ["owner"] },
  { href: "/profile", label: "My profile" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { getToken, isSignedIn } = useAuth();
  const [role, setRole] = useState("");
  const [open, setOpen] = useState(false);
  const show = LINKS.some((l) => pathname === l.href);

  useEffect(() => {
    if (!show || !isSignedIn) return;
    async function loadRole() {
      try {
        const token = await getToken();
        const res = await fetch(`${API}/api/me`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setRole((await res.json()).studios[0]?.role ?? "");
      } catch (e) {
        console.error(e);
      }
    }
    loadRole();
  }, [show, isSignedIn, getToken]);

  if (!show) return null;

  return (
    <aside className="shrink-0 bg-[#172554] p-3 text-white md:w-56">
      <div className="flex items-center justify-between">
        <span className="font-display px-2 text-xl font-bold">HT</span>
        <div className="flex items-center gap-3">
          <UserButton />
          <button
            className="border-white! bg-transparent! text-white! md:hidden"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
          >
            Menu
          </button>
        </div>
      </div>
      <nav className={`${open ? "flex" : "hidden"} mt-4 flex-col gap-1 md:flex`}>
        {LINKS.filter((l) => !l.roles || l.roles.includes(role)).map((l) => (
          <Link
            key={l.href}
            href={l.href}
            onClick={() => setOpen(false)}
            aria-current={pathname === l.href ? "page" : undefined}
            className={`rounded-[10px] px-3 py-3 text-white! no-underline! focus-visible:outline-white! ${
              pathname === l.href ? "bg-[#2563eb] font-semibold" : "hover:bg-white/10"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}