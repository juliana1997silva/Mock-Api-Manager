
"use client";

import { usePathname } from "next/navigation";

const titles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/endpoints": "Endpoints",
  "/requisicoes": "Requisições",
  "/docs": "Documentação",
};

export default function Header() {
  const pathname = usePathname();

  const title =
    pathname.includes("/novo")
      ? "Novo endpoint"
      : pathname.match(/^\/endpoints\/[^/]+$/)
      ? "Editar endpoint"
      : titles[pathname] || "Mock API Manager";

  return (
    <header className="mainHeader">
      <div>
        <p className="eyebrow">AMBIENTE LOCAL</p>
        <h1>{title}</h1>
        <p className="muted">
          Gerencie suas APIs simuladas.
        </p>
      </div>
    </header>
  );
}
