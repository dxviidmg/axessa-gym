"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, createContext, useContext, useEffect, useRef, useState } from "react";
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
  FileText,
  History,
  House,
  Layers,
  LayoutGrid,
  LogOut,
  MapPinned,
  Menu,
  Moon,
  Package,
  ScrollText,
  Palette,
  Sun,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";

import { ROLE_LABEL, type Role, type StaffMe } from "@/lib/staff";
import type { Brand, StaffGym } from "@/lib/api/types";
import { brandVars } from "@/lib/brand-colors";
import { ADMIN_MODULES } from "@/lib/admin-modules";
import { chainBranding } from "@/lib/chain-branding";
import { gymExperience, type GymExperience } from "@/lib/gym-experience";
import { BRANCH_SECTIONS, GROUP_TITLE, branchHref, branchSections, orgSections, placeOf, switchBranchHref, type NavGroup } from "@/lib/navigation";
import { useStaffApi } from "../staff-api";
import { PrototypeProvider } from "../prototype-store";
import { usePortal } from "../../portal-context";
import { useAppSession } from "../../session-context";
import { canEnterPortal } from "@/lib/portals";
import { BranchesProvider, lastBranch, useBranches } from "./branches";

type Staff = Omit<StaffMe, "staff"> & { staff: NonNullable<StaffMe["staff"]> };
const StaffContext = createContext<Staff | null>(null);
export const useStaff = () => {
  const me = useContext(StaffContext);
  if (!me) throw new Error("useStaff fuera del portal");
  return me;
};

// Colores de marca de la organización (docs/16). Solo el portal de staff los aplica: la consola
// de Axessa y el superadmin conservan la identidad de Axessa. La pantalla Marca los actualiza aquí.
type BrandState = { brand: Brand | null; setBrand: (brand: Brand) => void; logoUrl: string | null; setLogoUrl: (url: string | null) => void };
const BrandContext = createContext<BrandState>({ brand: null, setBrand: () => {}, logoUrl: null, setLogoUrl: () => {} });
export const useBrand = () => useContext(BrandContext);

// Experiencia del owner según el paquete contratado (03-Validacion: paquete de un solo gimnasio).
// Para otros roles no aplica: conservan sus destinos operativos.
const experienceFor = (me: Staff): GymExperience | null =>
  me.staff.role === "owner" ? gymExperience(me.tenant, me.staff.gyms) : null;
export const useGymExperience = () => experienceFor(useStaff());

// Íconos del menú por sección (docs/12 §2).
const ICON: Record<string, LucideIcon> = {
  inicio: House,
  sucursales: Building,
  recepcion: UserPlus,
  verificaciones: ClipboardCheck,
  socios: Users,
  accesos: DoorOpen,
  clases: CalendarDays,
  cobranza: CreditCard,
  "estado-de-cuenta": CreditCard,
  bitacora: ScrollText,
  datos: Building2,
  horarios: CalendarX,
  planes: Layers,
  documentos: FileText,
  areas: MapPinned,
  salones: LayoutGrid,
  reportes: ChartColumn,
  personal: UsersRound,
  marca: Palette,
  pagos: Wallet,
  auditoria: History,
  paquete: Package,
  organizaciones: Building,
  dispositivos: Cpu,
};

const ROLE_EYEBROW: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  receptionist: "Recepción",
  superadmin: "Superadmin",
};

type Item = { href: string; label: string; icon: string; current: boolean };
type Group = { title: string | null; items: Item[] };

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
  const { signOut } = useAppSession();
  const [me, setMe] = useState<Staff | null>(null);
  const [error, setError] = useState<"load" | "denied" | null>(null);
  const [brand, setBrand] = useState<Brand | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const branded = !!me && !platform && me.staff.role !== "superadmin";

  useEffect(() => {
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
    if (!branded) return;
    // Si no carga, el portal sigue con los colores de Axessa.
    api<Brand>("staff/brand/")
      .then(({ res, body }) => res.ok && body && setBrand(body))
      .catch(() => {});
    // El logo es opcional: sin él (o si falla) el encabezado queda con el texto de siempre.
    api<{ logo_url: string | null }>("staff/brand/logo/")
      .then(({ res, body }) => res.ok && body && setLogoUrl(body.logo_url))
      .catch(() => {});
  }, [api, branded]);

  const logout = () => signOut();

  return (
    <BranchesProvider enabled={!!me}>
      <BrandContext.Provider value={{ brand, setBrand, logoUrl, setLogoUrl }}>
      <Frame me={me} platform={platform} logout={logout} brand={branded ? brand : null} logoUrl={branded ? logoUrl : null}>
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
      </Frame>
      </BrandContext.Provider>
    </BranchesProvider>
  );
}

// Un solo menú según el contexto (docs/12 §4): la sucursal en la que estás o, con varias
// sucursales, "Toda la cadena". El contenido de cada pantalla ya no tiene su propio selector.
function useMenu(me: Staff | null, platform: boolean, pathname: string) {
  const { gyms, focus } = useBranches();
  if (!me) return { groups: [] as Group[], branch: null, crumbs: [] as string[], multi: false, chain: false, assisting: false };
  const role = me.staff.role;
  const experience = experienceFor(me);
  const multi = experience?.mode === "multi" || (role === "superadmin" && (gyms?.length ?? 0) > 0);
  const place = placeOf(pathname);
  const groups: Group[] = [];
  const crumbs: string[] = [];

  if (role === "superadmin") {
    const platformModules = ADMIN_MODULES.filter((m) => m.group === "Plataforma" && m.roles.includes(role));
    groups.push({
      title: "Plataforma",
      items: [
        { href: "/platform", label: "Inicio de Axessa", icon: "inicio", current: pathname === "/platform" },
        ...platformModules.map((m) => ({ href: `/admin/modulos/${m.id}`, label: m.title, icon: m.id, current: pathname === `/admin/modulos/${m.id}` })),
      ],
    });
    const platformModule = platformModules.find((m) => pathname === `/admin/modulos/${m.id}`);
    if (pathname.startsWith("/platform") || platformModule) crumbs.push("Plataforma", platformModule?.title ?? "Inicio");
    // Páginas propias de la consola. Desde la consola también se asiste a sucursales (D-64):
    // /admin/cadena y /admin/s/… siguen con el menú de sucursal o de cadena.
    if (pathname.startsWith("/platform") || platformModule) return { groups, branch: null, crumbs, multi: false, chain: false, assisting: false };
  }

  const assigned = gyms ?? me.staff.gyms;
  const remembered = focus ?? lastBranch();
  const fallback = assigned.find((g) => g.id === remembered)?.id ?? assigned[0]?.id ?? null;
  // Con varias sucursales, fuera de una sucursal estás en "Toda la cadena"; con una, siempre en ella.
  // Ficha de un socio (/admin/socios/{id}): sigue dentro de Socios de la última sucursal.
  const member = place.scope === "other" && pathname.startsWith("/admin/socios/");
  const chain = multi && place.scope !== "branch" && !member;
  const branchId = place.scope === "branch" ? place.gymId : chain ? null : fallback;
  const branch = branchId ? (gyms?.find((g) => g.id === branchId) ?? null) : null;

  if (chain) {
    const sections = orgSections(role, true);
    groups.push({
      // El superadmin puede asistir a varias organizaciones: no es "la cadena" de nadie.
      title: role === "superadmin" ? "Sucursales autorizadas" : "Toda la cadena",
      items: [
        ...(role === "owner" ? [{ href: "/admin/cadena", label: "Sucursales", icon: "sucursales", current: pathname === "/admin/cadena" || pathname.startsWith("/admin/gimnasios") }] : []),
        ...sections.map((s) => ({ href: `/admin/organizacion/${s.id}`, label: s.title, icon: s.id, current: place.scope === "org" && place.section === s.id })),
      ],
    });
    const section = place.scope === "org" ? sections.find((s) => s.id === place.section) : null;
    if (!crumbs.length)
      crumbs.push(role === "superadmin" ? "Asistencia" : "Toda la cadena", section?.title ?? (pathname.startsWith("/admin/gimnasios/nuevo") ? "Nueva sucursal" : "Sucursales"));
    return { groups, branch: null, crumbs, multi, chain, assisting: role === "superadmin" };
  }

  if (branchId) {
    const sections = branchSections(role);
    const inBranch = place.scope === "branch" && place.gymId === branchId;
    const home: Item = { href: branchHref(branchId), label: "Inicio", icon: "inicio", current: inBranch && !place.section };
    const order: NavGroup[] = ["operate", "configure", "reports"];
    const used = order.filter((g) => sections.some((s) => s.group === g));
    // Recepción solo opera: sin encabezados de grupo.
    const headings = used.length > 1;
    groups.push({ title: null, items: [home] });
    for (const g of used)
      groups.push({
        title: headings ? GROUP_TITLE[g] : null,
        items: sections
          .filter((s) => s.group === g)
          .map((s) => ({
            href: branchHref(branchId, s.id),
            label: s.readOnly?.includes(role) ? `${s.title} (consulta)` : s.title,
            icon: s.icon,
            current: (inBranch && place.section === s.id) || (member && s.id === "socios"),
          })),
      });
    if (inBranch && !crumbs.length) {
      const section = BRANCH_SECTIONS.find((s) => s.id === place.section);
      if (multi && branch) crumbs.push(branch.name);
      if (section) crumbs.push(GROUP_TITLE[section.group], section.title);
      else crumbs.push("Inicio");
    }
  }

  // Una sola sucursal: lo de la organización va al final del mismo menú.
  if (!multi) {
    const sections = orgSections(role, false);
    if (sections.length)
      groups.push({
        title: "Tu organización",
        items: sections.map((s) => ({ href: `/admin/organizacion/${s.id}`, label: s.title, icon: s.id, current: place.scope === "org" && place.section === s.id })),
      });
    const section = place.scope === "org" ? sections.find((s) => s.id === place.section) : null;
    if (section && !crumbs.length) crumbs.push("Tu organización", section.title);
  }
  if (!crumbs.length)
    crumbs.push(pathname.startsWith("/admin/gimnasios/nuevo") ? "Nueva sucursal" : pathname.startsWith("/admin/socios/") ? "Socios" : "Inicio");
  return { groups, branch, crumbs, multi, chain, assisting: role === "superadmin" };
}

// Marco del portal: barra superior, menú lateral y contenido.
function Frame({ me, platform, logout, brand, logoUrl, children }: { me: Staff | null; platform: boolean; logout: () => void; brand: Brand | null; logoUrl: string | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const profile = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [compact, setCompact] = useState(false);
  const [mobile, setMobile] = useState(false);
  const menu = useMenu(me, platform, pathname);

  useEffect(() => {
    // El tema lo fija el script del <head>; aqui solo se lee para el icono.
    setDark(document.documentElement.dataset.adminTheme === "dark");
    try {
      setCompact(localStorage.getItem(ADMIN_SIDEBAR_KEY) === "compact");
    } catch {}
  }, []);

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

  const name = me ? `${me.first_name} ${me.last_name}`.trim() || me.email : "";
  const workspace = platform ? "Axessa" : chainBranding.name;
  // En preparación (D-64): aviso informativo; no bloquea el portal ni atenúa secciones.
  const draft = me?.staff.role !== "superadmin" && menu.branch?.setup_state === "draft";

  return (
    <div
      className={`admin-ui min-h-svh ${open ? "admin-drawer-open" : ""} ${collapsed ? "admin-compact" : ""}`}
      style={brand?.primary_color ? (brandVars(brand.primary_color, brand.accent_color) as React.CSSProperties) : undefined}
    >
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
          {/* eslint-disable-next-line @next/next/no-img-element -- logo público de la cadena, de otro origen */}
          {logoUrl && <img src={logoUrl} alt="" className="admin-brand-logo" />}
          Axessa
          <span className="admin-brand-caption">{platform ? "Consola" : "Portal Admin"}</span>
        </div>
        {me && menu.multi && (
          <Suspense fallback={null}>
            <BranchSwitcher role={me.staff.role} current={menu.branch?.id ?? null} />
          </Suspense>
        )}
        {menu.crumbs.length > 0 && (
          <span className="admin-location">
            {menu.crumbs.slice(0, -1).map((c) => `${c} › `)}
            <strong>{menu.crumbs[menu.crumbs.length - 1]}</strong>
          </span>
        )}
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
              {process.env.NODE_ENV !== "production" && !platform && (
                <Link href="/admin/componentes" className="tertiary mb-2 w-full">
                  Catálogo de componentes
                </Link>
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
            <strong className="truncate">{menu.branch && menu.multi ? menu.branch.name : workspace}</strong>
            <small>{menu.assisting ? (menu.chain ? "Sucursales autorizadas" : menu.branch?.organization?.name ?? "Asistencia") : platform ? "Consola de plataforma" : menu.chain ? "Toda la cadena" : menu.multi ? workspace : "Administración del gimnasio"}</small>
          </div>
          <button type="button" className="admin-icon-button admin-drawer-close ml-auto" aria-label="Cerrar menú" onClick={() => setOpen(false)}>
            <X size={20} aria-hidden />
          </button>
        </div>
        {draft && menu.branch && (
          <Link href={branchHref(menu.branch.id)} className="admin-draft-banner" {...hint("Sucursal en preparación: ver qué falta")}>
            <span className="admin-draft-dot" aria-hidden />
            <span className="admin-nav-label">En preparación · Ver qué falta</span>
          </Link>
        )}
        {menu.groups.map((group, index) => (
          <nav key={`${group.title ?? "main"}-${index}`} aria-label={group.title ?? "Principal"} className="admin-nav">
            {group.title && <p className="admin-nav-group">{group.title}</p>}
            {group.items.map((item) => {
              const Icon = ICON[item.icon] ?? LayoutGrid;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="admin-nav-link"
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  aria-current={item.current ? "page" : undefined}
                >
                  <Icon size={18} aria-hidden />
                  <span className="admin-nav-label">{item.label}</span>
                </Link>
              );
            })}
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
          {/* Asistencia de Axessa (D-58, D-64): no concede facultades de propietario. */}
          {menu.assisting && <AssistBanner branch={menu.branch} />}
          {children}
        </div>
      </main>
    </div>
  );
}

// Selector de sucursal (owner de varias y superadmin, docs/12 §4.2). Al cambiar te quedas en la
// misma sección si existe para tu rol; "Toda la cadena" lleva a lo de la organización.
// Asistencia de Axessa: dice en qué organización y sucursal estás y qué puedes hacer (D-58, D-64).
function AssistBanner({ branch }: { branch: StaffGym | null }) {
  const { gyms } = useBranches();
  const orgs = [...new Set((gyms ?? []).map((g) => g.organization?.name).filter(Boolean))];
  const where = branch
    ? `Organización ${branch.organization?.name ?? "sin dato"} · Sucursal ${branch.name}`
    : orgs.length === 1
      ? `Organización ${orgs[0]} · Todas sus sucursales autorizadas`
      : `${orgs.length || "Varias"} organizaciones · Sucursales autorizadas`;
  return (
    <p className="admin-assist-banner" role="note">
      <strong>Asistencia de Axessa · {where}.</strong> Alcance: consultar y preparar borradores. Publicar documentos y los cambios de precios o dinero los hace el propietario.
    </p>
  );
}

function BranchSwitcher({ role, current }: { role: Role; current: number | null }) {
  const { gyms } = useBranches();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  if (!gyms) return null;
  const go = (value: string) => {
    if (value === "chain") return router.push("/admin/cadena");
    if (value === "new") return router.push("/admin/gimnasios/nuevo");
    router.push(switchBranchHref(pathname, search, Number(value), role));
  };
  return (
    <label className="admin-switcher">
      <span className="sr-only">Sucursal</span>
      <Building2 size={16} aria-hidden />
      <select value={current ? String(current) : "chain"} onChange={(e) => go(e.target.value)}>
        <option value="chain">{role === "superadmin" ? "Todas las sucursales autorizadas" : "Toda la cadena"}</option>
        {role === "superadmin"
          ? // Agrupadas por organización para no mezclar clientes distintos.
            [...new Set(gyms.map((g) => g.organization?.name ?? "Sin organización"))].map((org) => (
              <optgroup key={org} label={org}>
                {gyms
                  .filter((g) => (g.organization?.name ?? "Sin organización") === org)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                      {g.setup_state === "draft" ? " · En preparación" : ""}
                    </option>
                  ))}
              </optgroup>
            ))
          : gyms.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.setup_state === "draft" ? " · En preparación" : ""}
              </option>
            ))}
        {role === "owner" && <option value="new">+ Nueva sucursal</option>}
      </select>
    </label>
  );
}
