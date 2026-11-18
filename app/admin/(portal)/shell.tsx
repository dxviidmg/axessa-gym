"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { useClerk } from "@clerk/nextjs";
import { Building2, ClipboardCheck, LogOut, Menu, Moon, Sun, Users, X } from "lucide-react";

import { ROLE_LABEL, type Role, type StaffMe } from "@/lib/staff";
import { useStaffApi } from "../staff-api";

type Staff = Omit<StaffMe, "staff"> & { staff: NonNullable<StaffMe["staff"]> };
const StaffContext = createContext<Staff | null>(null);
export const useStaff = () => {
  const me = useContext(StaffContext);
  if (!me) throw new Error("useStaff fuera del portal");
  return me;
};

const ALL: Role[] = ["owner", "manager", "receptionist", "superadmin"];

// Solo lo que ya existe. Los demas modulos se agregan cuando tengan API.
const NAV: { href: string; label: string; icon: typeof Users; roles: Role[] }[] = [
  { href: "/admin/verificaciones", label: "Verificaciones", icon: ClipboardCheck, roles: ["owner", "manager", "receptionist"] },
  { href: "/admin/gimnasios", label: "Gimnasios", icon: Building2, roles: ["owner", "superadmin"] },
  { href: "/admin/socios", label: "Socios", icon: Users, roles: ALL },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const api = useStaffApi();
  const { signOut } = useClerk();
  const [me, setMe] = useState<Staff | null>(null);
  const [error, setError] = useState<"load" | "denied" | null>(null);
  const [open, setOpen] = useState(false);
  const [light, setLight] = useState(false);

  useEffect(() => {
    // El tema lo fija el script del <head>; aqui solo se lee para el icono.
    setLight(document.documentElement.dataset.theme === "light");
    api<StaffMe>("me/")
      .then(({ res, body }) => {
        if (!res.ok || !body) throw new Error();
        // Un socio con sesion de Clerk no es personal: no entra al portal.
        if (!body.staff) return setError("denied");
        setMe(body as Staff);
      })
      .catch(() => setError("load"));
  }, [api]);

  useEffect(() => setOpen(false), [pathname]);

  const toggleTheme = () => {
    const next = !light;
    setLight(next);
    document.documentElement.dataset.theme = next ? "light" : "dark";
    try {
      localStorage.setItem("theme", next ? "light" : "dark");
    } catch {}
  };

  const logout = () => void signOut({ redirectUrl: "/sign-in" });

  const name = me ? `${me.first_name} ${me.last_name}`.trim() || me.email : "";

  return (
    <div className="min-h-svh bg-black text-white md:grid md:grid-cols-[260px_1fr]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-neutral-700 bg-black px-4 py-3 md:hidden">
        <span className="font-display text-xl font-semibold tracking-[0.19em]">BELLWORT</span>
        <button
          type="button"
          className="secondary px-3"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={open}
          aria-controls="sidebar"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
        </button>
      </header>

      <aside
        id="sidebar"
        className={`${open ? "flex" : "hidden"} fixed inset-x-0 top-[65px] bottom-0 z-10 flex-col gap-6 overflow-y-auto border-neutral-700 bg-black p-4 md:sticky md:top-0 md:flex md:h-svh md:border-r`}
      >
        <div className="hidden md:block">
          <span className="font-display text-[1.4rem] font-semibold tracking-[0.19em]">
            BELLWORT
          </span>
          <p className="mt-1 text-xs text-neutral-400">Portal del personal</p>
        </div>
        <nav aria-label="Principal" className="grid gap-1">
          {NAV.filter((item) => me && item.roles.includes(me.staff.role)).map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="nav-link"
              aria-current={pathname.startsWith(href) ? "page" : undefined}
            >
              <Icon size={18} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto grid gap-3 border-t border-neutral-700 pt-4">
          {me && (
            <div>
              <p className="truncate text-sm font-bold">{name}</p>
              <p className="text-xs text-neutral-400">{ROLE_LABEL[me.staff.role]}</p>
            </div>
          )}
          <button type="button" className="secondary justify-start" onClick={toggleTheme}>
            {light ? <Moon size={18} aria-hidden /> : <Sun size={18} aria-hidden />}
            {light ? "Tema oscuro" : "Tema claro"}
          </button>
          <button type="button" className="secondary justify-start" onClick={logout}>
            <LogOut size={18} aria-hidden />
            Salir
          </button>
          <p className="text-xs text-neutral-400">Tecnología Axessa</p>
        </div>
      </aside>

      <main className="min-w-0 px-[clamp(16px,4vw,40px)] pb-10 pt-6 md:pt-10">
        {error ? (
          <p role="alert" className="notice">
            {error === "denied"
              ? "Tu cuenta no es del personal de un gimnasio. Entra con otra cuenta o pide acceso al administrador."
              : "No pudimos cargar tu sesión."}{" "}
            <button type="button" className="quiet" onClick={logout}>
              Cambiar de cuenta
            </button>
          </p>
        ) : me ? (
          <StaffContext.Provider value={me}>{children}</StaffContext.Provider>
        ) : (
          <p className="text-neutral-400">Cargando…</p>
        )}
      </main>
    </div>
  );
}
