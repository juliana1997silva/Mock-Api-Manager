"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const menuItems = [
  { label: "Dashboard", href: "/dashboard", icon: "▦" },
  { label: "Endpoints", href: "/endpoints", icon: "⌘" },
  { label: "Requisições", href: "/requisicoes", icon: "◷" },
  { label: "Documentação", href: "/docs", icon: "▤" },
  {
    label: "Testador de APIs",
    href: "/testador",
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      <div className="brand">
        <img
          src="/conecto_logo.png"
          alt="Conecto Sistemas"
          className="brandLogo"
        />
        <div>
          <b>Mock API</b>
          <small>Conecto Sistemas</small>
        </div>
      </div>

      <nav className="sidebarNav">
        <span className="navLabel">MENU PRINCIPAL</span>

        {menuItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`navItem ${active ? "active" : ""}`}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="sideBottom">
        <span className="dot" />
        Backend local
      </div>
    </aside>
  );
}
