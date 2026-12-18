const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
function load(file) {
  const source = fs.readFileSync(require.resolve(file), 'utf8');
  const code = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const context = {exports:{}, Intl, Date}; vm.runInNewContext(code, context); return context.exports;
}
const {stepErrors, allErrors, planInput, planForm, isLocked, statusLabel, parseDays, calendarError, explainCalendar, describePlan, stepsFor} = load('../lib/plan-config.ts');
const {canShowGuestQr} = load('../lib/guest-access.ts');
const {visibleSetupSteps} = load('../lib/setup-steps.ts');
const [sold, forced, retired] = require('../mocks/fixtures/plans/vendido.json');
const annual = require('../mocks/fixtures/plans/editable.json')[1];
const calendar = require('../mocks/fixtures/billing-calendar/configurado.json');
const authorized = require('../mocks/fixtures/guest-passes/authorized.json');

test('el invitado autorizado conserva QR con el titular en cero; pendientes nunca lo tienen', () => {
  assert.equal(authorized.host_accesses_remaining,0);
  assert.equal(canShowGuestQr(authorized.passes[0]),true);
  for (const state of ['pending_registration','pending_verification','used','expired','cancelled']) {
    assert.equal(canShowGuestQr({...authorized.passes[0],state,qr_allowed:true}),false,state);
  }
  assert.equal(canShowGuestQr({...authorized.passes[0],qr_allowed:false}),false);
});
test('el vencimiento del pase prevalece sobre un permiso de QR desactualizado', () => {
  assert.equal(canShowGuestQr({...authorized.passes[0],expires_at:'2026-01-01T00:00:00Z'},Date.parse('2026-01-01T00:00:00Z')),false);
});
test('la guía agrupa plan, reglas y cobros sin dar por completo un requisito pendiente', () => {
  const steps=['general','billing_policies','charge_concepts','plans','contract'].map(key => ({key,status:key==='charge_concepts'?'pending':'complete',required:true,skippable:false,pending_reason:null,updated_at:null}));
  const visible=visibleSetupSteps(steps);
  assert.deepEqual(Array.from(visible,x=>x.key),['general','plans','contract']);
  assert.equal(visible[1].status,'pending');
});

test('el precio y los cobros en cero son válidos; vacío no; no redondea centavos de más', () => {
  const form = planForm(annual);
  assert.equal(stepErrors({...form, price: '0'}, 'price', calendar).price, undefined);
  assert.ok(stepErrors({...form, price: ''}, 'price', calendar).price);
  assert.ok(stepErrors({...form, price: '12.999'}, 'price', calendar).price);
  const input = planInput(form);
  assert.equal(input.enrollment.amount, 0);
  assert.equal(input.maintenance.amount, 0);
  assert.equal(planInput({...form, enrollment: 'no'}).enrollment, null);
});

test('pago único puede llevar inscripción y mantenimiento; reconexión y plazo son solo de mensualidad', () => {
  const form = planForm(annual);
  assert.deepEqual(Object.keys(allErrors(form, calendar)), []);
  assert.equal(stepErrors(form, 'price', calendar).reconnection, undefined);
  assert.deepEqual([...stepsFor('one_time')], ['type', 'includes', 'price', 'review']);
  assert.deepEqual([...stepsFor('recurring')], ['type', 'includes', 'price', 'rules', 'review']);
  assert.equal(planInput(form).billing.recurring, null);
});

test('una mensualidad necesita el calendario de cobro de la sucursal', () => {
  const form = planForm(sold);
  assert.match(stepErrors(form, 'type', {attempt_days: [], updated_at: null}).kind, /calendario/);
  assert.equal(stepErrors(form, 'type', calendar).kind, undefined);
});

test('el plan se bloquea con su primer socio, aunque haya pagado $0, y muestra su estado', () => {
  assert.equal(isLocked(sold), true);
  assert.equal(isLocked({...sold, enrolled_count: 0}), false);
  assert.equal(statusLabel(sold), 'En venta · bloqueado (12 socios)');
  assert.equal(statusLabel({...sold, status: 'draft', enrolled_count: 0}), 'Borrador');
  assert.equal(statusLabel(retired), 'Ya no se ofrece');
});

test('ida y vuelta: el formulario reconstruye el mismo plan sin campos internos', () => {
  for (const plan of [sold, forced, retired, annual]) {
    const input = planInput(planForm(plan));
    for (const key of ['id', 'gym_id', 'status', 'enrolled_count', 'scheduled_price_change']) assert.equal(key in input, false, key);
    for (const key of Object.keys(input)) assert.equal(JSON.stringify(input[key]), JSON.stringify(plan[key]), `${plan.name}: ${key}`);
  }
});

test('calendario: días del 1 al 28; el último intento fallido es el que suspende tras la gracia', () => {
  assert.equal(calendarError('1, 10, 28'), null);
  assert.ok(calendarError('0, 31'));
  assert.ok(calendarError(''));
  assert.deepEqual([...parseDays('28, 1, 10, 10')], [1, 10, 28]);
  assert.match(explainCalendar([1, 10, 28]), /Si falla el día 28 \(el intento 3\)/);
});

test('el resumen explica la gracia después del último intento y el plazo forzoso', () => {
  const rows = describePlan(forced, calendar);
  const failed = rows.find(r => r.label === 'Si falla tu pago').text;
  assert.match(failed, /1, 10, 28/);
  assert.match(failed, /3 días más/);
  assert.match(rows.find(r => r.label === 'Baja').text, /Plazo forzoso de 12 meses/);
});
