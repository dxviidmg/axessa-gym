import type { Role } from "./staff";

// Navegación del portal (docs/12): la sucursal es el contexto; la organización va aparte.
// Un solo menú. Cada sección de sucursal vive en /admin/s/{sucursal}/{sección}?tab={pestaña}
// y cada sección de la organización en /admin/organizacion/{sección}.

export type NavGroup = "operate" | "configure" | "reports";
export type Tab = { id: string; title: string; module?: string; core?: "members" | "verifications" | "details" | "hours" | "classes" | "booking" | "payment-status"; action?: boolean; roles: Role[] };
// readOnly: roles que solo consultan la sección; el menú lo dice para no sugerir que pueden editar.
export type BranchSection = { id: string; title: string; group: NavGroup; icon: string; tabs: Tab[]; readOnly?: Role[] };
export type OrgSection = { id: string; title: string; icon: string; roles: Role[]; module?: string; description: string };

const ALL: Role[] = ["owner", "manager", "receptionist", "superadmin"];
const RMO: Role[] = ["owner", "manager", "receptionist"];
const MO: Role[] = ["owner", "manager"];
const O: Role[] = ["owner"];

export const GROUP_TITLE: Record<NavGroup, string> = { operate: "Operar", configure: "Configurar", reports: "Reportes" };

export const BRANCH_SECTIONS: BranchSection[] = [
  // Socios: la lista, los que esperan validar identidad y el alta en mostrador (acción, no menú).
  {
    id: "socios", title: "Socios", group: "operate", icon: "socios",
    tabs: [
      // DUP-01/02 (doc 15): navegación con nombres de tarea; los filtros viven dentro de cada vista.
      { id: "socios", title: "Directorio", core: "members", roles: ALL },
      { id: "por-verificar", title: "Validación de identidad", core: "verifications", roles: RMO },
      { id: "pagos", title: "Estado de pagos", core: "payment-status", roles: RMO },
      { id: "alta", title: "Nueva inscripción", module: "recepcion", action: true, roles: RMO },
    ],
  },
  {
    id: "bitacora", title: "Bitácora de accesos", group: "operate", icon: "bitacora",
    tabs: [
      { id: "entradas", title: "Entradas", module: "accesos", roles: RMO },
      { id: "tarjetas", title: "Tarjetas", module: "tarjetas", roles: RMO },
    ],
  },
  { id: "clases", title: "Clases", group: "operate", icon: "clases", tabs: [{ id: "agenda", title: "Agenda", module: "clases", core: "classes", roles: RMO }] },
  {
    id: "estado-de-cuenta", title: "Estado de cuenta", group: "operate", icon: "estado-de-cuenta",
    tabs: [
      { id: "pagos", title: "Pagos", module: "cobranza", roles: MO },
      { id: "en-riesgo", title: "Socios en riesgo", module: "riesgo", roles: MO },
    ],
  },
  {
    id: "datos", title: "Datos de la sucursal", group: "configure", icon: "datos",
    tabs: [
      { id: "datos", title: "Datos generales", core: "details", roles: O },
      { id: "motivos", title: "Motivos", module: "motivos", roles: O },
    ],
  },
  {
    id: "horarios", title: "Horarios y cierres", group: "configure", icon: "horarios",
    tabs: [
      { id: "horario", title: "Horario general", core: "hours", roles: O },
      { id: "cierres", title: "Cierres", module: "cierres", roles: MO },
    ],
  },
  {
    id: "planes", title: "Planes y cobros", group: "configure", icon: "planes", readOnly: ["manager"],
    tabs: [
      { id: "planes", title: "Planes", module: "planes", roles: MO },
      { id: "cobros-sueltos", title: "Cobros sueltos", module: "conceptos", roles: O },
      { id: "reembolsos", title: "Reembolsos", module: "reembolsos", roles: O },
    ],
  },
  { id: "documentos", title: "Documentos", group: "configure", icon: "documentos", tabs: [{ id: "documentos", title: "Documentos", module: "contratos", roles: ["owner", "superadmin"] }] },
  {
    id: "areas", title: "Áreas de acceso", group: "configure", icon: "areas",
    tabs: [{ id: "areas", title: "Áreas de acceso", module: "areas", roles: O }],
  },
  {
    id: "salones", title: "Clases y reservas", group: "configure", icon: "salones",
    tabs: [
      { id: "salones", title: "Salones", module: "salones", roles: O },
      { id: "actividades", title: "Actividades", module: "actividades", roles: O },
      { id: "reservas", title: "Tiempos de reserva", core: "booking", roles: O },
    ],
  },
  { id: "reportes", title: "Reportes", group: "reports", icon: "reportes", tabs: [{ id: "reportes", title: "Reportes", module: "reportes", roles: MO }] },
];

export const ORG_SECTIONS: OrgSection[] = [
  { id: "personal", title: "Personal", icon: "personal", roles: O, module: "personal", description: "Invita a tu equipo: una persona, un rol y una sucursal." },
  { id: "marca", title: "Marca", icon: "marca", roles: O, description: "Nombre, logotipo y colores del portal de tu equipo." },
  { id: "pagos", title: "Pagos", icon: "pagos", roles: ["owner", "superadmin"], module: "stripe", description: "La cuenta de Stripe de tu cadena. Cada sucursal puede usarla o conectar una propia." },
  { id: "auditoria", title: "Auditoría", icon: "auditoria", roles: O, module: "auditoria", description: "Quién hizo cada cambio, cuándo y por qué." },
  { id: "paquete", title: "Paquete", icon: "paquete", roles: O, description: "Lo que contrataste con Axessa: sucursales y límites." },
];

// Reportes de toda la cadena (comparativo por sucursal, docs/12 §7.1). Solo en paquete de varias.
export const CHAIN_REPORTS: OrgSection = { id: "reportes", title: "Reportes", icon: "reportes", roles: O, description: "Comparativo de tus sucursales en el mismo periodo." };

// Secciones con nombre anterior (D-63) → sección y pestaña actuales.
export const LEGACY_SECTIONS: Record<string, { section: string; tab?: string }> = {
  recepcion: { section: "socios", tab: "alta" },
  verificaciones: { section: "socios", tab: "por-verificar" },
  accesos: { section: "bitacora" },
  cobranza: { section: "estado-de-cuenta" },
};

export const visibleTabs = (section: BranchSection, role: Role) => section.tabs.filter((tab) => tab.roles.includes(role));

// Secciones de sucursal que ve un rol, en el orden del menú.
export const branchSections = (role: Role) => BRANCH_SECTIONS.filter((section) => visibleTabs(section, role).length > 0);

export const orgSections = (role: Role, multi: boolean) => [...ORG_SECTIONS, ...(multi ? [CHAIN_REPORTS] : [])].filter((s) => s.roles.includes(role));

export const branchHref = (gymId: number | string, section?: string, tab?: string) =>
  `/admin/s/${gymId}${section ? `/${section}` : ""}${tab ? `?tab=${tab}` : ""}`;

// Módulo del catálogo anterior (/admin/modulos/{id}) → sección y pestaña nuevas.
export function moduleLocation(moduleId: string): { scope: "branch"; section: string; tab: string } | { scope: "org"; section: string } | null {
  for (const section of BRANCH_SECTIONS)
    for (const tab of section.tabs) if (tab.module === moduleId) return { scope: "branch", section: section.id, tab: tab.id };
  const org = ORG_SECTIONS.find((s) => s.module === moduleId);
  return org ? { scope: "org", section: org.id } : null;
}

export function moduleHref(moduleId: string, gymId: number | string): string | null {
  const location = moduleLocation(moduleId);
  if (!location) return null;
  if (location.scope === "org") return `/admin/organizacion/${location.section}`;
  const section = BRANCH_SECTIONS.find((s) => s.id === location.section)!;
  return branchHref(gymId, section.id, section.tabs[0].id === location.tab ? undefined : location.tab);
}

// Dónde está el usuario según la ruta.
export type Place =
  | { scope: "branch"; gymId: number; section: string | null }
  | { scope: "org"; section: string | null }
  | { scope: "other" };

export function placeOf(pathname: string): Place {
  const branch = pathname.match(/^\/admin\/s\/(\d+)(?:\/([^/?]+))?/);
  if (branch) return { scope: "branch", gymId: Number(branch[1]), section: branch[2] ?? null };
  const org = pathname.match(/^\/admin\/organizacion\/([^/?]+)/);
  if (org) return { scope: "org", section: org[1] };
  if (pathname === "/admin/cadena" || pathname.startsWith("/admin/gimnasios")) return { scope: "org", section: null };
  return { scope: "other" };
}

// Al cambiar de sucursal te quedas en la misma sección (y pestaña) si existe para tu rol;
// si no, vas al Inicio de la otra sucursal (docs/12 §4.3).
export function switchBranchHref(pathname: string, search: string, toGymId: number, role: Role): string {
  const place = placeOf(pathname);
  if (place.scope !== "branch" || !place.section) return branchHref(toGymId);
  const current = LEGACY_SECTIONS[place.section]?.section ?? place.section;
  const section = BRANCH_SECTIONS.find((s) => s.id === current);
  if (!section || !visibleTabs(section, role).length) return branchHref(toGymId);
  const params = new URLSearchParams(search);
  const tab = params.get("tab");
  const keep = tab && visibleTabs(section, role).some((t) => t.id === tab) ? tab : undefined;
  const href = branchHref(toGymId, section.id, keep);
  // NAV-04: en el directorio de socios se conserva el filtro de identidad (no la búsqueda: es de otra sucursal).
  const estado = params.get("estado");
  if (section.id === "socios" && !keep && estado && ["pending", "verified", "rejected"].includes(estado)) return `${href}?estado=${estado}`;
  return href;
}
