const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/class-schedule.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, Date, Number, String };
vm.runInNewContext(compiled, context);
const { planSessions, cancelSessions, sessionDates, endTime, weekday } = context.exports;

const room = { name: 'Salón 1', capacity: 15, opens: '07:00', closes: '22:00' };
const yoga = { name: 'Yoga', instructor: 'Ana', minutes: 60, capacity: 12 };
const base = { activity: yoga, room, date: '2026-12-07', time: '09:00', capacity: 12, repeat: 'once', weekdays: [], until: '' };

test('la hora de fin sale de la duración de la actividad', () => {
  assert.equal(endTime('09:00', 60), '10:00');
  assert.equal(endTime('18:30', 45), '19:15');
});

test('el 7 de diciembre de 2026 es lunes', () => assert.equal(weekday('2026-12-07'), 1));

test('una clase única genera una sesión', () => {
  const r = planSessions(base, [], 's1');
  assert.equal(r.sessions.length, 1);
  assert.equal(r.sessions[0].end, '2026-12-07T10:00');
});

test('cada semana genera solo los días marcados hasta la fecha final', () => {
  assert.equal(JSON.stringify(sessionDates({ date: '2026-12-07', repeat: 'weekly', weekdays: [1, 3], until: '2026-12-20' })), JSON.stringify(['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16']));
});

test('el cupo no puede superar el aforo del salón', () => {
  assert.match(planSessions({ ...base, capacity: 20 }, [], 's1').error, /aforo/);
});

test('la clase debe caber en el horario del salón', () => {
  assert.match(planSessions({ ...base, time: '21:30' }, [], 's1').error, /se puede usar de 07:00 a 22:00/);
});

test('no se empalma con otra clase en el mismo salón', () => {
  const first = planSessions(base, [], 's1').sessions;
  assert.match(planSessions({ ...base, time: '09:30' }, first, 's2').error, /ya tiene Yoga/);
  assert.ok(planSessions({ ...base, time: '10:00' }, first, 's2').sessions);
  assert.ok(planSessions({ ...base, room: { ...room, name: 'Salón 2' } }, first, 's2').sessions);
});

test('una clase cancelada libera el horario', () => {
  const first = planSessions(base, [], 's1').sessions;
  const cancelled = cancelSessions(first, first[0], 'one');
  assert.ok(planSessions(base, cancelled, 's2').sessions);
});

test('cancelar esta y las siguientes respeta las anteriores', () => {
  const series = planSessions({ ...base, repeat: 'weekly', weekdays: [1], until: '2026-12-28' }, [], 's1').sessions;
  const result = cancelSessions(series, series[2], 'following');
  assert.equal(JSON.stringify(result.map((s) => s.status)), JSON.stringify(['scheduled', 'scheduled', 'cancelled', 'cancelled']));
});

test('semanal sin días o sin fecha final pide completarlo', () => {
  assert.match(planSessions({ ...base, repeat: 'weekly', weekdays: [], until: '2026-12-28' }, [], 's').error, /al menos un día/);
  assert.match(planSessions({ ...base, repeat: 'weekly', weekdays: [1], until: '2026-12-01' }, [], 's').error, /fecha final/);
});

test('estados: Programada, Cancelada y Concluida', () => {
  const { sessionState } = context.exports;
  const s = { status: 'scheduled', end: '2026-12-07T10:00' };
  assert.equal(sessionState(s, '2026-12-07T09:30'), 'scheduled');
  assert.equal(sessionState(s, '2026-12-07T10:00'), 'concluded');
  assert.equal(sessionState({ ...s, status: 'cancelled' }, '2026-12-08T00:00'), 'cancelled');
});
