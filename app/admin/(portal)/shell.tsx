"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useClerk } from "@clerk/nextjs";
import {
  Building,
  Building2,
  CalendarDays,
  CalendarX,
  ChartColumn,
  ClipboardCheck,
  CreditCard,
  Cpu,
  DoorOpen,
  Dumbbell,
  FileText,
  History,
  House,
  IdCard,
  Layers,
  LayoutGrid,
  ListChecks,
  LogOut,
  MapPinned,
  Menu,
  Moon,
  Receipt,
  SlidersHorizontal,
  Sun,
  TriangleAlert,
  Undo2,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

import { ROLE_LABEL, type Role, type StaffMe } from "@/lib/staff";
import { ADMIN_MODULES, modulesByGroup } from "@/lib/admin-modules";
import { chainBranding } from "@/lib/chain-branding";
import { gymExperience, type GymExperience } from "@/lib/gym-experience";
import { useStaffApi } from "../staff-api";
import { PrototypeProvider } from "../prototype-store";
import { usePortal } from "../../portal-context";
import { canEnterPortal } from "@/lib/portals";

type Staff = Omit<StaffMe, "staff"> & { staff: NonNullable<StaffMe["staff"]> };
const StaffContext = createContext<Staff | null>(null);
export const useStaff = () => {
  const me = useContext(StaffContext);
  if (!me) throw new Error("useStaff fuera del portal");
  return me;
};

// Experiencia del owner según el paquete contratado (03-Validacion: paquete de un solo gimnasio).
// Para otros roles no aplica: conservan sus destinos operativos.
const experienceFor = (me: Staff): GymExperience | null =>
  me.staff.role === "owner" ? gymExperience(me.tenant, me.staff.gyms) : null;
export const useGymExperience = () => experienceFor(useStaff());

const ALL: Role[] = ["owner", "manager", "receptionist", "superadmin"];

// Pantallas conectadas a la API. Los módulos del backlog (ADM-001) se listan aparte,
// agrupados, y abren su vista previa en /admin/modulos/{id} hasta tener API.
const NAV: { href: string; label: string; icon: LucideIcon; roles: Role[] }[] = [
  { href: "/admin/verificaciones", label: "Verificaciones", icon: ClipboardCheck, roles: ["owner", "manager", "receptionist"] },
  { href: "/admin/gimnasios", label: "Gimnasios", icon: Building2, roles: ["owner", "superadmin"] },
  { href: "/admin/socios", label: "Socios", icon: Users, roles: ALL },
];

// Íconos de los módulos del backlog en la barra lateral (estilo del prototipo portal-admin).
const MODULE_ICON: Record<string, LucideIcon> = {
  recepcion: UserPlus,
  accesos: DoorOpen,
  clases: CalendarDays,
  cobranza: CreditCard,
  riesgo: TriangleAlert,
  planes: Layers,
  conceptos: Receipt,
  reglas: SlidersHorizontal,
  reembolsos: Undo2,
  areas: MapPinned,
  cierres: CalendarX,
  salones: LayoutGrid,
  actividades: Dumbbell,
  tarjetas: IdCard,
  stripe: Wallet,
  contratos: FileText,
  motivos: ListChecks,
  personal: UsersRound,
  auditoria: History,
  reportes: ChartColumn,
  organizaciones: Building,
  dispositivos: Cpu,
};

const ROLE_EYEBROW: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  receptionist: "Recepción",
  superadmin: "Superadmin",
};

// Ruta actual para la miga de pan del encabezado: "Grupo / Pantalla".
function locate(pathname: string): { group: string; page: string } {
  const moduleId = pathname.match(/^\/admin\/modulos\/([^/]+)/)?.[1];
  const definition = ADMIN_MODULES.find((item) => item.id === moduleId);
  if (definition) return { group: definition.group, page: definition.title };
  if (pathname.startsWith("/platform")) return { group: "Plataforma", page: "Inicio" };
  const core = NAV.find((item) => pathname.startsWith(item.href));
  return { group: "Operación", page: core?.label ?? "Inicio" };
}

const initials = (text: string) =>
  text
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "AX";

// Tema del portal, independiente del de GymPartner (data-admin-theme en <html>, ver layout).
const ADMIN_THEME_KEY = "admin-theme";
// Barra lateral compacta (solo íconos) en escritorio; se recuerda en este navegador.
const ADMIN_SIDEBAR_KEY = "admin-sidebar";
const MOBILE_QUERY = "(max-width: 860px)";

export default function Shell({ children }: { children: React.ReactNode }) {
  const portal = usePortal();
  const pathname = usePathname();
  const platform = portal === "platform" || pathname.startsWith("/platform");
  const api = useStaffApi();
  const { signOut } = useClerk();
  const profile = useRef<HTMLDetailsElement>(null);
  const [me, setMe] = useState<Staff | null>(null);
  const [error, setError] = useState<"load" | "denied" | null>(null);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [compact, setCompact] = useState(false);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    // El tema lo fija el script del <head>; aqui solo se lee para el icono.
    setDark(document.documentElement.dataset.adminTheme === "dark");
    try {
      setCompact(localStorage.getItem(ADMIN_SIDEBAR_KEY) === "compact");
    } catch {}
    api<StaffMe>("me/")
      .then(({ res, body }) => {
        if (!res.ok || !body) throw new Error();
        // Un socio con sesion de Clerk no es personal: no entra al portal.
        if (!body.staff || !canEnterPortal(platform ? "platform" : portal, body.staff.role)) return setError("denied");
        setMe(body as Staff);
      })
      .catch(() => setError("load"));
  }, [api, portal, platform]);

  useEffect(() => {
    setOpen(false);
    profile.current?.removeAttribute("open");
  }, [pathname]);

  // En móvil el botón abre el cajón; en escritorio contrae o expande la barra.
  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const sync = () => {
      setMobile(query.matches);
      if (!query.matches) setOpen(false);
    };
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const toggleSidebar = () => {
    if (mobile) return setOpen(!open);
    const next = !compact;
    setCompact(next);
    try {
      localStorage.setItem(ADMIN_SIDEBAR_KEY, next ? "compact" : "expanded");
    } catch {}
  };
  const collapsed = compact && !mobile;
  // Con la barra compacta el texto se oculta: el nombre accesible y el tooltip lo conservan.
  const hint = (label: string) => (collapsed ? { "aria-label": label, title: label } : {});

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.adminTheme = next ? "dark" : "light";
    try {
      localStorage.setItem(ADMIN_THEME_KEY, next ? "dark" : "light");
    } catch {}
  };

  const logout = () => void signOut({ redirectUrl: "/sign-in" });

  const name = me ? `${me.first_name} ${me.last_name}`.trim() || me.email : "";
  const experience = me ? experienceFor(me) : null;
  const single = experience?.mode === "single";
  // En modo single no se muestra la navegación de cadena: el listado se sustituye por "Mi gimnasio".
  const nav = NAV.filter((item) => me && item.roles.includes(me.staff.role) && !(single && item.href === "/admin/gimnasios"));
  const groups = me ? modulesByGroup(me.staff.role) : [];
  const operation = groups.find((entry) => entry.group === "Operación")?.modules ?? [];
  const rest = groups.filter((entry) => entry.group !== "Operación");
  const where = locate(pathname);
  const workspace = platform ? "Axessa" : chainBranding.name;

  const moduleLink = (id: string, title: string) => {
    const href = `/admin/modulos/${id}`;
    const Icon = MODULE_ICON[id] ?? LayoutGrid;
    return (
      <Link key={id} href={href} className="admin-nav-link" aria-current={pathname === href ? "page" : undefined} {...hint(title)}>
        <Icon size={18} aria-hidden />
        <span className="admin-nav-label">{title}</span>
      </Link>
    );
  };

  return (
    <div className={`admin-ui min-h-svh ${open ? "admin-drawer-open" : ""} ${collapsed ? "admin-compact" : ""}`}>
      <header className="admin-topbar">
        <button
          type="button"
          className="admin-icon-button"
          aria-label={mobile ? (open ? "Cerrar menú" : "Abrir menú") : compact ? "Expandir menú" : "Contraer menú"}
          title={mobile ? undefined : compact ? "Expandir menú" : "Contraer menú"}
          aria-expanded={mobile ? open : !compact}
          aria-controls="sidebar"
          onClick={toggleSidebar}
        >
          <Menu size={22} aria-hidden />
        </button>
        <div className="admin-brand">
          Axessa
          <span className="admin-brand-caption">{platform ? "Consola" : "Portal Admin"}</span>
        </div>
        <span className="admin-location">
          {where.group} / <strong>{where.page}</strong>
        </span>
        <div className="admin-tools">
          {process.env.NODE_ENV !== "production" && <span className="admin-pill">Entorno de prueba</span>}
          <button
            type="button"
            className="admin-icon-button"
            onClick={toggleTheme}
            aria-label={dark ? "Activar modo claro" : "Activar modo oscuro"}
            title={dark ? "Activar modo claro" : "Activar modo oscuro"}
          >
            {dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
          </button>
          <details ref={profile} className="admin-profile">
            <summary aria-label="Opciones de sesión">
              <span className="admin-avatar">{initials(name || "Axessa")}</span>
              <span className="admin-profile-name">Mi sesión</span>
            </summary>
            <div className="admin-profile-menu">
              {me && (
                <>
                  <strong className="block truncate text-sm">{name}</strong>
                  <p className="caption mt-1 mb-4">{ROLE_LABEL[me.staff.role]}</p>
                </>
              )}
              <button type="button" className="secondary w-full" onClick={logout}>
                <LogOut size={16} aria-hidden />
                Cerrar sesión
              </button>
            </div>
          </details>
        </div>
      </header>

      <aside id="sidebar" className="admin-sidebar" aria-label="Menú del portal">
        <div className="admin-workspace">
          <span className="admin-monogram" aria-hidden>
            {workspace.charAt(0).toUpperCase()}
          </span>
          <div className="admin-sidebar-copy min-w-0">
            <strong className="truncate">{workspace}</strong>
            <small>{platform ? "Consola de plataforma" : "Administración del gimnasio"}</small>
          </div>
          <button type="button" className="admin-icon-button admin-drawer-close ml-auto" aria-label="Cerrar menú" onClick={() => setOpen(false)}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <p className="admin-sidebar-label">ESPACIO DE TRABAJO</p>
        <nav aria-label="Operación" className="admin-nav">
          <p className="admin-nav-group">Operación</p>
          {platform && me?.staff.role === "superadmin" && (
            <Link href="/platform" className="admin-nav-link" aria-current={pathname === "/platform" ? "page" : undefined} {...hint("Inicio de Axessa")}>
              <House size={18} aria-hidden />
              <span className="admin-nav-label">Inicio de Axessa</span>
            </Link>
          )}
          {single && experience && (
            <Link href={experience.home} className="admin-nav-link" aria-current={pathname === experience.home ? "page" : undefined} {...hint(experience.canCreate ? "Configurar mi primer gimnasio" : "Mi gimnasio")}>
              <Building2 size={18} aria-hidden />
              <span className="admin-nav-label">{experience.canCreate ? "Configurar mi primer gimnasio" : "Mi gimnasio"}</span>
            </Link>
          )}
          {nav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="admin-nav-link" aria-current={pathname.startsWith(href) ? "page" : undefined} {...hint(label)}>
              <Icon size={18} aria-hidden />
              <span className="admin-nav-label">{label}</span>
            </Link>
          ))}
          {operation.map((item) => moduleLink(item.id, item.title))}
        </nav>
        {rest.map(({ group, modules }) => (
          <nav key={group} aria-label={group} className="admin-nav">
            <p className="admin-nav-group">{group}</p>
            {modules.map((item) => moduleLink(item.id, item.title))}
          </nav>
        ))}
        {me && (
          <div className="admin-session" title={collapsed ? `${name} · ${ROLE_LABEL[me.staff.role]}` : undefined}>
            <span className="admin-avatar">{initials(name)}</span>
            <div className="admin-sidebar-copy min-w-0">
              <strong className="truncate">{name}</strong>
              <small>{ROLE_LABEL[me.staff.role]}</small>
            </div>
          </div>
        )}
        <p className="admin-powered">
          Tecnología <strong>Axessa</strong>
        </p>
      </aside>
      <button type="button" className="admin-backdrop" aria-label="Cerrar menú" onClick={() => setOpen(false)} />

      <main className="admin-main">
        <div className="admin-main-inner">
          {error ? (
            <div className="panel grid max-w-2xl gap-4">
              <p role="alert">
                {error === "denied"
                  ? "Tu cuenta no tiene permiso para este portal. Entra con otra cuenta o solicita acceso al administrador correspondiente."
                  : "No pudimos cargar tu sesión."}
              </p>
              <button type="button" className="secondary w-fit" onClick={logout}>
                Cambiar de cuenta
              </button>
            </div>
          ) : me ? (
            <StaffContext.Provider value={me}>
              <p className="eyebrow mb-3">
                {platform ? "Consola Axessa" : "Portal de staff"} / {ROLE_EYEBROW[me.staff.role]}
              </p>
              {/* Datos de demostración compartidos entre módulos; se pierden al recargar. */}
              <PrototypeProvider>{children}</PrototypeProvider>
            </StaffContext.Provider>
          ) : (
            <p className="muted">Cargando…</p>
          )}
        </div>
      </main>
    </div>
  );
}
