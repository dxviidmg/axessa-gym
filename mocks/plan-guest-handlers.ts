import { http, HttpResponse, delay } from 'msw';
import type { BillingCalendar, GuestPasses, Plan, PlanInput, PriceChangeInput } from '../lib/api/types';
import { activeScenario, gymScenario, gymScenarioName, scenarioFor } from './scenarios';
import { allErrors, isLocked, planForm } from '../lib/plan-config';
import { holderBlocked } from './partner-handlers';

// Escenarios de UI, no sustituyen transacciones, autorización ni validación del backend.
type Kind = 'plans' | 'guest-passes' | 'billing-calendar';
const PREFIX: Record<Kind, string> = { plans: 'mock:plans', 'guest-passes': 'mock:guests', 'billing-calendar': 'mock:calendar' };
// Planes y calendario dependen de la sucursal (una en operación ya los tiene configurados).
const scenarioName = (kind: Kind, id: number) => (kind === 'guest-passes' ? activeScenario(kind) : gymScenarioName(kind, id));
const key = (kind: Kind, id: number) => `${PREFIX[kind]}:${activeScenario('me')}:${scenarioName(kind, id)}:${id}`;
function read<T>(kind: Kind, id: number): T {
  try { const saved = localStorage.getItem(key(kind, id)); if (saved) return JSON.parse(saved); } catch {}
  return structuredClone(kind === 'guest-passes' ? scenarioFor(kind).body : gymScenario(kind, id).body) as T;
}
function save(kind: Kind, id: number, value: unknown) { try { localStorage.setItem(key(kind, id), JSON.stringify(value)); } catch {} }
const failure = (message: string, status = 409, code = 'CONFIGURATION_CONFLICT') => HttpResponse.json({ code, message, detail: null }, { status });
const scenarioError = (kind: Kind | 'guest-qr') => { const s = scenarioFor(kind); return s.status === 200 ? null : HttpResponse.json(s.body as object, { status: s.status }); };
const reservations = new Map<string, GuestPasses>();
function staffAllowed(gymId: number, write = false) {
  const me = scenarioFor('me').body as { staff?: { role: string; gyms: {id: number}[] } };
  // Los permisos definitivos se validan en Django. No se usa este mock como control de seguridad.
  if (me.staff?.role === 'owner' || me.staff?.role === 'superadmin') return true;
  return !write && me.staff?.role === 'manager' && me.staff.gyms.some(g => g.id === gymId);
}
export function mockPlans(gymId: number): Plan[] { return scenarioFor('plans').status === 200 ? read<Plan[]>('plans', gymId) : []; }
export function mockCalendar(gymId: number): BillingCalendar | null { return scenarioFor('billing-calendar').status === 200 ? read<BillingCalendar>('billing-calendar', gymId) : null; }
const savePlans = (gymId: number, list: Plan[]) => save('plans', gymId, list);
const replace = (gymId: number, plan: Plan) => { savePlans(gymId, mockPlans(gymId).map(p => p.id === plan.id ? plan : p)); return HttpResponse.json(plan); };
// Al publicar un contrato ligado a un cambio de precio, el cambio queda con su contrato (D-57).
export function linkContractToPriceChange(gymId: number, planId: number, changeId: number, version: number) {
  savePlans(gymId, mockPlans(gymId).map(p => p.id === planId && p.scheduled_price_change?.id === changeId ? { ...p, scheduled_price_change: { ...p.scheduled_price_change, contract_version: version } } : p));
}
const findPlan = (gymId: number, planId: unknown) => mockPlans(gymId).find(p => p.id === Number(planId));

export const planGuestHandlers = [
  http.get('*/api/staff/gyms/:gymId/billing-calendar/', async ({ params }) => {
    await delay(200); const gymId = Number(params.gymId);
    return scenarioError('billing-calendar') ?? (staffAllowed(gymId) ? HttpResponse.json(mockCalendar(gymId)) : failure('No tienes permiso.', 403));
  }),
  http.put('*/api/staff/gyms/:gymId/billing-calendar/', async ({ params, request }) => {
    await delay(200); const gymId = Number(params.gymId);
    const failed = scenarioError('billing-calendar'); if (failed) return failed;
    if (!staffAllowed(gymId, true)) return failure('Solo el propietario configura el calendario.', 403);
    const input = await request.json().catch(() => ({})) as { attempt_days?: number[]; reason?: string };
    const days = input.attempt_days ?? [];
    if (!days.length || !days.every(d => Number.isInteger(d) && d >= 1 && d <= 28))
      return HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Revisa los días.', detail: { fields: { attempt_days: 'Usa días del 1 al 28.' } } }, { status: 400 });
    if (mockCalendar(gymId)?.attempt_days.length && !input.reason?.trim())
      return HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Escribe el motivo del cambio.', detail: { fields: { reason: 'Escribe el motivo del cambio.' } } }, { status: 400 });
    const next: BillingCalendar = { attempt_days: [...new Set(days)].sort((a, b) => a - b), updated_at: new Date().toISOString() };
    save('billing-calendar', gymId, next); return HttpResponse.json(next);
  }),
  http.get('*/api/staff/gyms/:gymId/plans/', async ({ params }) => {
    await delay(200); const gymId = Number(params.gymId);
    return scenarioError('plans') ?? (staffAllowed(gymId) ? HttpResponse.json(mockPlans(gymId).map(p => ({...p, gym_id: gymId}))) : failure('No tienes permiso para consultar estos planes.', 403));
  }),
  ...(['post', 'put'] as const).map(method => http[method](`*/api/staff/gyms/:gymId/plans/${method === 'put' ? ':planId/' : ''}`, async ({ params, request }) => {
    await delay(200); const gymId = Number(params.gymId);
    const failed = scenarioError('plans'); if (failed) return failed;
    if (!staffAllowed(gymId, true)) return failure('No tienes permiso para guardar planes.', 403);
    const list = mockPlans(gymId), existing = list.find(p => p.id === Number(params.planId));
    if (method === 'put' && !existing) return failure('No encontramos el plan.', 404);
    if (existing && isLocked(existing)) return failure('Este plan ya tiene socios y sus condiciones no cambian. Duplícalo o programa un cambio de precio.', 409, 'PLAN_LOCKED');
    const input = await request.json().catch(() => null) as PlanInput | null;
    let errors: Record<string, string>;
    try { errors = input ? allErrors(planForm(input), mockCalendar(gymId)) : { name: 'Faltan datos.' }; } catch { errors = { name: 'Faltan datos.' }; }
    if (Object.keys(errors).length) return HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Revisa los datos del plan.', detail: { fields: errors } }, { status: 400 });
    const plan: Plan = { ...input!, id: existing?.id ?? Math.max(0, ...list.map(p => p.id)) + 1, gym_id: gymId, status: existing?.status ?? 'draft', enrolled_count: existing?.enrolled_count ?? 0, scheduled_price_change: existing?.scheduled_price_change ?? null };
    savePlans(gymId, [...list.filter(p => p.id !== plan.id), plan]);
    return HttpResponse.json(plan, { status: existing ? 200 : 201 });
  })),
  http.patch('*/api/staff/gyms/:gymId/plans/:planId/offering/', async ({ params, request }) => {
    await delay(200); const gymId = Number(params.gymId);
    if (!staffAllowed(gymId, true)) return failure('No tienes permiso.', 403);
    const failed = scenarioError('plans'); if (failed) return failed;
    const plan = findPlan(gymId, params.planId);
    if (!plan) return failure('No encontramos el plan.', 404);
    const { status } = await request.json().catch(() => ({})) as { status?: string };
    if (status === 'on_sale' && plan.status === 'draft') return replace(gymId, { ...plan, status: 'on_sale' });
    if (status === 'retired' && plan.status === 'on_sale') return replace(gymId, { ...plan, status: 'retired' });
    return failure('Ese cambio de estado no está permitido.', 400);
  }),
  http.post('*/api/staff/gyms/:gymId/plans/:planId/price-changes/', async ({ params, request }) => {
    await delay(200); const gymId = Number(params.gymId);
    if (!staffAllowed(gymId, true)) return failure('No tienes permiso.', 403);
    const plan = findPlan(gymId, params.planId);
    if (!plan) return failure('No encontramos el plan.', 404);
    if (plan.scheduled_price_change) return failure('Ya hay un cambio de precio programado. Cancélalo para programar otro.', 409, 'PRICE_CHANGE_EXISTS');
    const input = await request.json().catch(() => ({})) as Partial<PriceChangeInput>;
    const fields: Record<string, string> = {};
    if (!Number.isInteger(input.new_price) || input.new_price! < 0) fields.new_price = 'Escribe el precio nuevo.';
    else if (input.new_price === plan.price) fields.new_price = 'Es el mismo precio actual.';
    // Aviso mínimo real por definir: el mock solo exige una fecha futura.
    if (!input.effective_date || input.effective_date <= new Date().toISOString().slice(0, 10)) fields.effective_date = 'Elige una fecha a partir de mañana.';
    if (!input.reason?.trim()) fields.reason = 'Escribe el motivo.';
    if (Object.keys(fields).length) return HttpResponse.json({ code: 'VALIDATION_ERROR', message: 'Revisa el cambio de precio.', detail: { fields } }, { status: 400 });
    const current = plan.billing.kind === 'recurring' && Boolean(input.apply_to_current);
    const keeping = current && plan.billing.recurring?.minimum_term ? plan.enrolled_count : 0;
    return replace(gymId, { ...plan, scheduled_price_change: { id: Date.now() % 100000 + 1, new_price: input.new_price!, effective_date: input.effective_date!, apply_to_current: current, status: 'scheduled', affected_members: current ? plan.enrolled_count - keeping : 0, members_keeping_price: keeping, created_at: new Date().toISOString(), contract_version: null } });
  }),
  http.delete('*/api/staff/gyms/:gymId/plans/:planId/price-changes/:changeId/', async ({ params }) => {
    await delay(200); const gymId = Number(params.gymId);
    if (!staffAllowed(gymId, true)) return failure('No tienes permiso.', 403);
    const plan = findPlan(gymId, params.planId);
    if (!plan?.scheduled_price_change) return failure('No hay un cambio programado.', 404);
    return replace(gymId, { ...plan, scheduled_price_change: null });
  }),
  http.get('*/api/me/guest-passes/', async ({ request }) => {
    await delay(200); const id = Number(new URL(request.url).searchParams.get('member_id'));
    const failed = scenarioError('guest-passes'); if (failed) return failed;
    const state = read<GuestPasses>('guest-passes', id);
    // Titular sin acceso: no reserva nuevas; las reservadas se conservan (docs/18 §9).
    const blocked = holderBlocked(id);
    return HttpResponse.json(blocked ? { ...state, can_invite: false, reason: blocked } : state);
  }),
  http.post('*/api/me/guest-passes/', async ({ request }) => {
    await delay(200); const failed = scenarioError('guest-passes'); if (failed) return failed;
    const id = Number(new URL(request.url).searchParams.get('member_id'));
    const idem = request.headers.get('Idempotency-Key');
    if (!idem) return failure('Falta la referencia de la solicitud.', 400);
    const requestKey = `${key('guest-passes', id)}:${idem}`;
    if (reservations.has(requestKey)) return HttpResponse.json(reservations.get(requestKey));
    const blocked = holderBlocked(id); if (blocked) return failure(blocked, 403, 'HOST_ACCESS_BLOCKED');
    const state = read<GuestPasses>('guest-passes', id);
    if (!state.can_invite || state.remaining_invitations < 1 || state.host_accesses_remaining === 0) return failure('Ya no puedes reservar otra invitación. Tus reservas anteriores se conservan.');
    const input = await request.json() as {name?: string; email?: string};
    if (!input.name?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email ?? '')) return failure('Escribe el nombre y correo del invitado.', 400);
    const next: GuestPasses = { ...state, remaining_invitations: state.remaining_invitations - 1, can_invite: state.remaining_invitations > 1, passes: [...state.passes, {id: Math.max(0, ...state.passes.map(p => p.id)) + 1, name: input.name.trim(), state: 'pending_registration', expires_at: null, qr_allowed: false}] };
    save('guest-passes', id, next); reservations.set(requestKey, next); return HttpResponse.json(next);
  }),
  http.post('*/api/me/guest-passes/:passId/qr/', async ({ params, request }) => {
    const failed = scenarioError('guest-passes') ?? scenarioError('guest-qr'); if (failed) return failed;
    const id = Number(new URL(request.url).searchParams.get('member_id'));
    const pass = read<GuestPasses>('guest-passes', id).passes.find(p => p.id === Number(params.passId));
    // No se consulta host_accesses_remaining: la autorización pertenece al pase reservado.
    if (!pass?.qr_allowed || pass.state !== 'authorized' || (pass.expires_at && Date.parse(pass.expires_at) <= Date.now())) return failure('El pase todavía no está autorizado o ya no está disponible.', 403);
    return HttpResponse.json({ token: `DEMO-NO-VALIDO-${params.passId}-${crypto.randomUUID()}`, expires_in: 30 });
  }),
];
