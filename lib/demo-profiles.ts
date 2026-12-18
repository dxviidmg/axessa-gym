import { pathAllowed, type Portal } from "./portals";

// Perfiles de la demo local (docs/14 §6). Cada escenario fija los escenarios de los mocks
// (mismas claves que el panel "Mocks"). No cambia reglas ni permisos: solo elige qué usuario
// y qué estado de sucursal devuelven las API simuladas.

export type DemoProfileId = "owner-single" | "owner-multi" | "manager" | "receptionist" | "superadmin" | "member";
export type DemoScenario = { id: string; label: string; description: string; mocks: Record<string, string> };
export type DemoProfile = {
  id: DemoProfileId;
  title: string;
  description: string;
  portal: "staff" | "platform" | "partner";
  home: string;
  scenarios: DemoScenario[];
};

// Errores reproducibles en cualquier perfil (se agregan a sus escenarios).
const ERRORS = (me: string): DemoScenario[] => [
  { id: "sesion-vencida", label: "Sesión vencida (401)", description: "La API responde 401: la demo regresa a esta entrada con un aviso.", mocks: { me: "sin-sesion" } },
  { id: "error-servidor", label: "Error del servidor (500)", description: "Falla al cargar la sesión.", mocks: { me: "error-servidor" } },
  { id: "sin-permiso", label: "Guía sin permiso (403)", description: "La guía de configuración responde 403.", mocks: { me, "gym-setup": "sin-permiso" } },
];

export const DEMO_PROFILES: DemoProfile[] = [
  {
    id: "owner-single",
    title: "Propietario · una sucursal",
    description: "Configura y opera su único gimnasio. Sin selector de sucursales; lo de la organización va al final del menú.",
    portal: "staff",
    home: "/admin",
    scenarios: [
      { id: "preparacion", label: "Gimnasio en preparación", description: "Recién creado: guía de configuración, todo vacío.", mocks: { me: "owner-single-con-gym", "gym-setup": "recien-creada" } },
      { id: "a-medias", label: "Configuración a medias", description: "Algunos pasos listos y uno por revisar.", mocks: { me: "owner-single-con-gym", "gym-setup": "a-medias" } },
      { id: "activo", label: "Gimnasio activo", description: "Operando: socios, pagos, accesos y clases.", mocks: { me: "owner-single-con-gym", "gym-setup": "activa" } },
      { id: "sin-crear", label: "Gimnasio sin crear", description: "Primer ingreso: crear el gimnasio.", mocks: { me: "owner-single-sin-gym" } },
      ...ERRORS("owner-single-con-gym"),
    ],
  },
  {
    id: "owner-multi",
    title: "Propietario · varias sucursales",
    description: "Cadena con selector de sucursal, vista de toda la cadena y límite de sucursales del paquete.",
    portal: "staff",
    home: "/admin",
    scenarios: [
      { id: "mixta", label: "Unión activa y Zapopan en preparación", description: "Una sucursal operando y otra por configurar.", mocks: { me: "owner-multi", "gym-setup": "recien-creada" } },
      { id: "activas", label: "Ambas sucursales activas", description: "Las dos operando.", mocks: { me: "owner-multi", "gym-setup": "activa" } },
      { id: "inconsistente", label: "Paquete inconsistente", description: "El paquete y las sucursales no coinciden: aviso sin elegir una sucursal al azar.", mocks: { me: "owner-inconsistente" } },
      ...ERRORS("owner-multi"),
    ],
  },
  {
    id: "manager",
    title: "Gerente",
    description: "Una sucursal: operación, clases, cierres, estado de cuenta y reportes. Planes y precios de consulta, sin edición ni administración de personal.",
    portal: "staff",
    home: "/admin",
    scenarios: [{ id: "activa", label: "Sucursal activa", description: "Bellwort · Unión operando.", mocks: { me: "gerente" } }, ...ERRORS("gerente")],
  },
  {
    id: "receptionist",
    title: "Recepción",
    description: "Socios, primera visita, bitácora de accesos, tarjetas y clases de consulta. Sin estado de cuenta ni configuración.",
    portal: "staff",
    home: "/admin",
    scenarios: [{ id: "activa", label: "Sucursal activa", description: "Bellwort · Unión operando.", mocks: { me: "recepcion" } }, ...ERRORS("recepcion")],
  },
  {
    id: "superadmin",
    title: "Superadmin (Axessa)",
    description: "Consola, organizaciones, dispositivos y asistencia a sucursales autorizadas. No publica como propietario.",
    portal: "platform",
    home: "/platform",
    scenarios: [
      { id: "consola", label: "Consola y asistencia", description: "Unión activa y Zapopan en preparación.", mocks: { me: "superadmin", "gym-setup": "recien-creada" } },
      ...ERRORS("superadmin").filter((s) => s.id !== "sin-permiso"),
    ],
  },
];

// GymPartner (docs/14 §13): el socio con sesión. "member-app" fija sus membresías iniciales.
const MEMBER = (scenario: string, guests = "vacio") => ({ me: "socio", "member-app": scenario, "guest-passes": guests });
DEMO_PROFILES.push({
  id: "member",
  title: "Socio · GymPartner",
  description: "App del socio: gimnasios, inscripción con pago simulado, validación en mostrador, QR de acceso e invitados.",
  portal: "partner",
  home: "/gimnasios",
  scenarios: [
    { id: "nuevo", label: "Sin membresía", description: "Elige plan, captura sus datos y prueba el pago simulado (aprobado, rechazado o cancelado).", mocks: MEMBER("sin-membresia") },
    { id: "por-validar", label: "Pagó, falta validar en mostrador", description: "Membresía creada; el QR sigue bloqueado hasta la validación presencial.", mocks: MEMBER("por-validar") },
    { id: "activo", label: "Activo con QR", description: "Puede entrar: QR de 30 segundos y una invitación disponible.", mocks: MEMBER("activa") },
    { id: "invitado", label: "Activo con invitado autorizado", description: "Su saldo está en cero, pero el pase de su invitado ya está autorizado.", mocks: MEMBER("activa", "authorized") },
    { id: "vencido", label: "Pago fallido", description: "Acceso bloqueado por mensualidad sin pagar.", mocks: MEMBER("vencida") },
    { id: "suspendido", label: "Suspendido, puede reconectar", description: "Tres cobros fallidos; reconexión dentro de la ventana (APP-304).", mocks: MEMBER("suspendida") },
    { id: "mantenimiento", label: "Mantenimiento pendiente", description: "Mensualidad al corriente, pero el mantenimiento anual sin pagar.", mocks: MEMBER("mantenimiento") },
    { id: "fuera-de-horario", label: "Sucursal fuera de horario", description: "La sucursal está cerrada a esta hora.", mocks: MEMBER("fuera-de-horario") },
    { id: "sesion-vencida", label: "Sesión vencida (401)", description: "La API responde 401: la demo regresa a esta entrada con un aviso.", mocks: { me: "socio", "member-app": "sin-sesion" } },
    { id: "error-servidor", label: "Error del servidor (500)", description: "Falla al cargar los gimnasios.", mocks: { me: "socio", "member-app": "error-servidor" } },
  ],
});

export const findProfile = (id: string | null | undefined) => DEMO_PROFILES.find((p) => p.id === id) ?? null;
export const findScenario = (profileId: string | null | undefined, scenarioId: string | null | undefined) =>
  findProfile(profileId)?.scenarios.find((s) => s.id === scenarioId) ?? null;

// Sesión simulada guardada en este navegador (cada subdominio tiene la suya).
export const DEMO_PROFILE_KEY = "demo:profile:v1";
export type DemoSession = { profile: DemoProfileId; scenario: string };

export function parseSession(raw: string | null): DemoSession | null {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<DemoSession>) : null;
    return value && findScenario(value.profile, value.scenario) ? { profile: value.profile!, scenario: value.scenario! } : null;
  } catch {
    return null;
  }
}

// Claves de la demo en localStorage. Restablecer borra solo estas, nunca todo el almacenamiento.
export const isDemoKey = (key: string) => key.startsWith("demo:") || key.startsWith("mock:");
// Escenario elegido por endpoint ("mock:me", "mock:gym-setup"…): se reemplaza al cambiar de perfil.
// Los datos simulados ("mock:plans:…") ya van separados por escenario y se conservan.
export const isScenarioKey = (key: string) => /^mock:[^:]+$/.test(key);

// Destino de regreso seguro: ruta local permitida en el portal, nunca otra web ni la propia entrada.
export function safeNext(next: string | null | undefined, portal: Portal): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  const path = next.split(/[?#]/)[0];
  if (path === "/demo" || path.startsWith("/demo/")) return null;
  return pathAllowed(portal, path) ? next : null;
}
