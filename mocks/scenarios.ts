import paymentStatuses from "./fixtures/member-payment-statuses/estados.json";
import paymentEmpty from "./fixtures/member-payment-statuses/vacio.json";
import teamSolo from "./fixtures/team/solo-owner.json";
import teamEquipo from "./fixtures/team/equipo.json";
import teamLimite from "./fixtures/team/limite.json";
import plans_vacio from "./fixtures/plans/vacio.json";
import plans_vendido from "./fixtures/plans/vendido.json";
import plans_editable from "./fixtures/plans/editable.json";
import guest_passes_vacio from "./fixtures/guest-passes/vacio.json";
import guest_passes_authorized from "./fixtures/guest-passes/authorized.json";
import guest_passes_pending_registration from "./fixtures/guest-passes/pending_registration.json";
import guest_passes_pending_verification from "./fixtures/guest-passes/pending_verification.json";
import guest_passes_used from "./fixtures/guest-passes/used.json";
import guest_passes_expired from "./fixtures/guest-passes/expired.json";
import guest_passes_cancelled from "./fixtures/guest-passes/cancelled.json";
import guest_qr_autorizado from "./fixtures/guest-qr/autorizado.json";
import calendar_vacio from "./fixtures/billing-calendar/vacio.json";
import calendar_configurado from "./fixtures/billing-calendar/configurado.json";
import class_settings_vacio from "./fixtures/class-settings/vacio.json";
import brand_predeterminado from "./fixtures/brand/predeterminado.json";
import member_sin from "./fixtures/member-app/sin-membresia.json";
import member_por_validar from "./fixtures/member-app/por-validar.json";
import member_activa from "./fixtures/member-app/activa.json";
import member_vencida from "./fixtures/member-app/vencida.json";
import member_fuera from "./fixtures/member-app/fuera-de-horario.json";
import member_mantenimiento from "./fixtures/member-app/mantenimiento.json";
import member_suspendida from "./fixtures/member-app/suspendida.json";
import brand_personalizado from "./fixtures/brand/personalizado.json";
import class_settings_configurado from "./fixtures/class-settings/configurado.json";
import legal_vacio from "./fixtures/legal-documents/vacio.json";
import legal_vigentes from "./fixtures/legal-documents/vigentes.json";
import legal_asistido from "./fixtures/legal-documents/asistido.json";
// Escenarios de los mocks: para cada endpoint, las respuestas posibles de una pantalla
// (normal, vacía, error…). Se eligen en el panel "Mocks" y se recuerdan en este navegador.
// Cada JSON de fixtures/ debe cumplir el esquema de docs/api/openapi.yaml (npm test lo verifica).
import ownerMulti from "./fixtures/me/owner-multi.json";
import ownerSingleConGym from "./fixtures/me/owner-single-con-gym.json";
import ownerSingleSinGym from "./fixtures/me/owner-single-sin-gym.json";
import ownerSinPaquete from "./fixtures/me/owner-sin-paquete.json";
import ownerInconsistente from "./fixtures/me/owner-inconsistente.json";
import recepcion from "./fixtures/me/recepcion.json";
import gerente from "./fixtures/me/gerente.json";
import superadmin from "./fixtures/me/superadmin.json";
import socio from "./fixtures/me/socio.json";
import noAutenticado from "./fixtures/errors/no-autenticado.json";
import servidor from "./fixtures/errors/servidor.json";
import sinPermiso from "./fixtures/errors/sin-permiso.json";
import setupRecienCreada from "./fixtures/gym-setup/recien-creada.json";
import setupAMedias from "./fixtures/gym-setup/a-medias.json";
import setupListaSinPagos from "./fixtures/gym-setup/lista-sin-pagos.json";
import setupLista from "./fixtures/gym-setup/lista.json";
import setupActiva from "./fixtures/gym-setup/activa.json";
import policiesVacio from "./fixtures/billing-policies/vacio.json";
import policiesConPoliticas from "./fixtures/billing-policies/con-politicas.json";
export type Scenario = { label: string; status: number; body: unknown };
export type Endpoint = {
  label: string;
  route: string;
  default: string;
  scenarios: Record<string, Scenario>;
};
const ok = (label: string, body: unknown): Scenario => ({ label, status: 200, body });
const errors = {
  "sin-sesion": { label: "401 · Sin sesión", status: 401, body: noAutenticado },
  "error-servidor": { label: "500 · Error del servidor", status: 500, body: servidor },
} satisfies Record<string, Scenario>;
export const ENDPOINTS = {
  "member-payment-statuses": { label: "Estado de pagos por socio", route: "GET /api/staff/gyms/{id}/member-payment-statuses/", default: "estados", scenarios: { estados: ok("Estados de ejemplo", paymentStatuses), vacio: ok("Sin datos", paymentEmpty), ...errors } },
  team: {label: "Personal", route: "GET /api/staff/team/", default: "solo-owner", scenarios: {"solo-owner": ok("Solo propietario", teamSolo), equipo: ok("Equipo e invitaciones", teamEquipo), limite: ok("Recepción sin cupo", teamLimite), ...errors}},
  "plans": {label: "Planes y cobros", route: "GET /api/staff/gyms/{id}/plans/", default: "vacio", scenarios: {"vacio": ok("Sin planes", plans_vacio), "editable": ok("Borrador y en venta sin socios", plans_editable), "vendido": ok("Con socios · bloqueados, aumento programado y retirado", plans_vendido), ...errors}},
  "legal-documents": {label: "Contrato y privacidad", route: "GET /api/staff/gyms/{id}/legal-documents/", default: "vacio", scenarios: {"vacio": ok("Sin publicar (sucursal nueva)", legal_vacio), "vigentes": ok("Vigentes, borrador y privacidad por reaceptar", legal_vigentes), "asistido": ok("PDFs subidos por Axessa, por confirmar", legal_asistido), ...errors}},
  "member-app": {label: "GymPartner · mis membresías", route: "GET /api/me/memberships/", default: "sin-membresia", scenarios: {"sin-membresia": ok("Sin membresía", member_sin), "por-validar": ok("Pagada, por validar en mostrador", member_por_validar), activa: ok("Activa · puede entrar", member_activa), vencida: ok("Vencida · pago fallido", member_vencida), "fuera-de-horario": ok("Sucursal fuera de horario", member_fuera), mantenimiento: ok("Mantenimiento pendiente", member_mantenimiento), suspendida: ok("Suspendida · puede reconectar", member_suspendida), ...errors}},
  brand: {label: "Colores de marca", route: "GET /api/staff/brand/", default: "predeterminado", scenarios: {predeterminado: ok("Colores de Axessa", brand_predeterminado), personalizado: ok("Morado y ámbar", brand_personalizado), ...errors}},
  "class-settings": {label: "Tiempos de reserva", route: "GET /api/staff/gyms/{id}/class-settings/", default: "vacio", scenarios: {"vacio": ok("Sin configurar", class_settings_vacio), "configurado": ok("7 días · 1 h · 2 h", class_settings_configurado), ...errors}},
  "billing-calendar": {label: "Calendario de cobro", route: "GET /api/staff/gyms/{id}/billing-calendar/", default: "vacio", scenarios: {"vacio": ok("Sin configurar", calendar_vacio), "configurado": ok("Días 1, 10 y 28", calendar_configurado), ...errors}},
  "guest-passes": {label: "Pases de invitado", route: "GET /api/me/guest-passes/", default: "vacio", scenarios: {"vacio": ok("Sin registros", guest_passes_vacio), "authorized": ok("Titular en cero · invitado autorizado", guest_passes_authorized), "pending_registration": ok("Titular en cero · falta registro", guest_passes_pending_registration), "pending_verification": ok("Titular en cero · falta validación", guest_passes_pending_verification), "used": ok("Pase utilizado", guest_passes_used), "expired": ok("Pase vencido", guest_passes_expired), "cancelled": ok("Pase cancelado", guest_passes_cancelled), ...errors}},
  "guest-qr": {label: "QR de invitado", route: "POST /api/me/guest-passes/{id}/qr/", default: "autorizado", scenarios: {"autorizado": ok("QR de demostración", guest_qr_autorizado), ...errors}},
  me: {
    label: "Usuario y paquete",
    route: "GET /api/me/",
    default: "owner-multi",
    scenarios: {
      "owner-multi": ok("Owner · varias sucursales", ownerMulti),
      "owner-single-con-gym": ok("Owner · un gym (creado)", ownerSingleConGym),
      "owner-single-sin-gym": ok("Owner · un gym (sin crear)", ownerSingleSinGym),
      "owner-sin-paquete": ok("Owner · backend sin tenant", ownerSinPaquete),
      "owner-inconsistente": ok("Owner · paquete inconsistente", ownerInconsistente),
      gerente: ok("Gerente", gerente),
      recepcion: ok("Recepción", recepcion),
      superadmin: ok("Superadmin", superadmin),
      socio: ok("Socio (sin staff)", socio),
      ...errors,
    },
  },
  "staff-gyms": {
    label: "Sucursales del staff",
    route: "GET /api/staff/gyms/",
    default: "asignadas",
    scenarios: {
      // El handler filtra el catálogo con las sucursales del escenario de /api/me/.
      asignadas: ok("Las asignadas en /api/me/", null),
      vacio: ok("Sin sucursales", []),
      ...errors,
    },
  },
  "gym-setup": {
    label: "Guía de configuración",
    route: "GET /api/staff/gyms/{id}/setup/",
    default: "recien-creada",
    scenarios: {
      "recien-creada": ok("Recién creada", setupRecienCreada),
      "a-medias": ok("A medias (un paso por revisar)", setupAMedias),
      "lista-sin-pagos": ok("Obligatorios listos, sin pagos", setupListaSinPagos),
      lista: ok("Lista para activar", setupLista),
      activa: ok("Activa", setupActiva),
      "sin-permiso": { label: "403 · Sin permiso", status: 403, body: sinPermiso },
      ...errors,
    },
  },
  "billing-policies": {
    label: "Políticas de cobro",
    route: "GET /api/staff/gyms/{id}/billing-policies/",
    default: "vacio",
    scenarios: {
      vacio: ok("Sin políticas (sucursal nueva)", policiesVacio),
      "con-politicas": ok("Con políticas de ejemplo", policiesConPoliticas),
      "sin-permiso": { label: "403 · Sin permiso", status: 403, body: sinPermiso },
      ...errors,
    },
  },
} satisfies Record<string, Endpoint>;
export type EndpointKey = keyof typeof ENDPOINTS;
const storageKey = (endpoint: string) => `mock:${endpoint}`;
// Nombre del escenario activo; si el guardado ya no existe, regresa al de por defecto.
export function activeScenario(endpoint: EndpointKey): string {
  const definition: Endpoint = ENDPOINTS[endpoint];
  try {
    const saved = localStorage.getItem(storageKey(endpoint));
    if (saved && saved in definition.scenarios) return saved;
  } catch {}
  return definition.default;
}
export function scenarioFor(endpoint: EndpointKey): Scenario {
  const definition: Endpoint = ENDPOINTS[endpoint];
  return definition.scenarios[activeScenario(endpoint)];
}
// Sucursal "en operación" (docs/13, D-64): Bellwort · Unión (7) ya está activa y con datos en
// todos los modos salvo "Owner · un gym (creado)", donde la sucursal sigue la Guía de configuración
// para poder ver tanto la preparación como la operación. Las demás sucursales siguen la guía.
export const ESTABLISHED_GYM_ID = 7;
export const isEstablished = (gymId: number) => gymId === ESTABLISHED_GYM_ID && activeScenario("me") !== "owner-single-con-gym";
// Escenario que usa una sucursal en operación para cada endpoint de configuración.
const ESTABLISHED: Partial<Record<EndpointKey, string>> = {
  "gym-setup": "activa",
  plans: "vendido",
  "billing-calendar": "configurado",
  "legal-documents": "vigentes",
  "class-settings": "configurado",
};
// Escenario efectivo para una sucursal: los errores elegidos en el panel se respetan siempre.
export function gymScenarioName(endpoint: EndpointKey, gymId: number): string {
  const chosen = activeScenario(endpoint);
  const established = ESTABLISHED[endpoint];
  // En operación: la sucursal 7 en los modos con cadena, o cualquiera si la guía está en "Activa".
  const operating = isEstablished(gymId) || (endpoint !== "gym-setup" && activeScenario("gym-setup") === "activa");
  if (!established || !operating) return chosen;
  return (ENDPOINTS[endpoint] as Endpoint).scenarios[chosen].status === 200 ? established : chosen;
}
export function gymScenario(endpoint: EndpointKey, gymId: number): Scenario {
  return (ENDPOINTS[endpoint] as Endpoint).scenarios[gymScenarioName(endpoint, gymId)];
}
export function chooseScenario(endpoint: EndpointKey, name: string) {
  try {
    localStorage.setItem(storageKey(endpoint), name);
  } catch {}
}
