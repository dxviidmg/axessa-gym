const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/admin-modules.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, Date, Number };
vm.runInNewContext(compiled, context);
const { ADMIN_MODULES, modulesByGroup, validateModule } = context.exports;

const titles = (role) => modulesByGroup(role).flatMap((entry) => entry.modules.map((item) => item.id));

test('los ids de módulo son únicos (cada uno es una ruta)', () => {
  const ids = ADMIN_MODULES.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('recepción no ve configuración de precios ni de la plataforma', () => {
  const ids = titles('receptionist');
  for (const id of ['planes', 'conceptos', 'reglas', 'reembolsos', 'personal', 'organizaciones', 'dispositivos']) assert.equal(ids.includes(id), false, id);
  for (const id of ['recepcion', 'accesos', 'clases']) assert.equal(ids.includes(id), true, id);
});

test('solo el superadmin ve el grupo Plataforma', () => {
  for (const role of ['owner', 'manager', 'receptionist']) {
    assert.equal(modulesByGroup(role).some((entry) => entry.group === 'Plataforma'), false, role);
  }
  assert.equal(modulesByGroup('superadmin').some((entry) => entry.group === 'Plataforma'), true);
});

test('los grupos salen en orden y sin grupos vacíos', () => {
  const groups = modulesByGroup('owner').map((entry) => entry.group);
  assert.deepEqual([...groups], ['Operación', 'Configuración', 'Administración']);
});

test('la ventana de cobro no puede terminar antes de empezar y los reintentos van dentro', () => {
  const base = { window_start_day: '1', window_end_day: '5', retry_days: '1,3,5', grace_days: '0', max_failures: '3', failure_mode: 'same_charge', void_on_suspend: 'No', reconnection_reference: 'calendar_year', renewal_mode: 'auto', notice_days: '10', finish_cancel_at_desk: 'Sí', revocation_business_days: '10', guest_passes_per_month: '2', closure_notice_hours: '48', compensation_after_days: '7', reservation_open_days: '7', reason: 'Configuración inicial' };
  assert.equal(validateModule('reglas', base, []), null);
  assert.match(validateModule('reglas', { ...base, window_end_day: '0' }, []), /Revisa|fin de la ventana/);
  assert.match(validateModule('reglas', { ...base, retry_days: '1,6' }, []), /reintentos/);
});

test('una sesión no puede empalmarse en el mismo salón ni superar el aforo', () => {
  const session = { name: 'Yoga', room: 'Salón 1', start: '2030-01-07T10:00', end: '2030-01-07T11:00', capacity: '10', room_capacity: '15', repeat: 'Una sola vez' };
  assert.equal(validateModule('clases', session, []), null);
  assert.match(validateModule('clases', { ...session, capacity: '20' }, []), /aforo/);
  const existing = [{ ...session, start: '2030-01-07T10:30', end: '2030-01-07T11:30', status: 'Programada' }];
  assert.match(validateModule('clases', session, existing), /ya tiene una sesión/);
  assert.equal(validateModule('clases', session, [{ ...existing[0], status: 'Cancelada' }]), null);
  assert.equal(validateModule('clases', { ...session, room: 'Salón 2' }, existing), null);
});

test('un cierre normal exige 48 horas de aviso; uno de emergencia no', () => {
  const soon = new Date(Date.now() + 3600000).toISOString().slice(0, 16);
  const later = new Date(Date.now() + 7200000).toISOString().slice(0, 16);
  const closure = { name: 'Sauna', start: soon, end: later, emergency: 'No', reason: 'Mantenimiento' };
  assert.match(validateModule('cierres', closure, []), /48 horas/);
  assert.equal(validateModule('cierres', { ...closure, emergency: 'Sí' }, []), null);
});
