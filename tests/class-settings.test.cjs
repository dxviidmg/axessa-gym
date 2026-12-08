const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/class-settings.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, Number, Date, Object };
vm.runInNewContext(compiled, context);
const { validateSettings, bookingWindow, canBookAt, canCancelAt, formatDuration, isConfigured } = context.exports;

const d = (value, unit) => ({ value, unit });
const ok = { open_before: d(7, 'days'), close_before: d(1, 'hours'), cancel_before: d(2, 'hours') };

test('sin valores precargados: null es "sin configurar"', () => {
  assert.equal(isConfigured({ open_before: null, close_before: null, cancel_before: null, updated_at: null }), false);
  assert.equal(isConfigured({ ...ok, updated_at: null }), true);
});

test('tiempos válidos no dan errores', () => assert.equal(Object.keys(validateSettings(ok, false)).length, 0));

test('faltan valores o unidades', () => {
  const e = validateSettings({ ...ok, open_before: d(NaN, 'days'), cancel_before: d(1, '') }, false);
  assert.ok(e.open_before && e.cancel_before);
});

test('la apertura va de 1 hora a 60 días', () => {
  assert.match(validateSettings({ ...ok, open_before: d(30, 'minutes'), close_before: d(0, 'minutes') }, false).open_before, /1 hora/);
  assert.match(validateSettings({ ...ok, open_before: d(61, 'days') }, false).open_before, /60 días/);
});

test('las reservas deben cerrar después de abrir', () => {
  assert.match(validateSettings({ ...ok, open_before: d(2, 'hours'), close_before: d(120, 'minutes') }, false).close_before, /cerrar después de abrir/);
  assert.equal(validateSettings({ ...ok, close_before: d(0, 'minutes') }, false).close_before, undefined);
});

test('cancelar hasta máximo 7 días antes', () => {
  assert.match(validateSettings({ ...ok, cancel_before: d(8, 'days') }, false).cancel_before, /7 días/);
});

test('cambiar tiempos ya configurados pide motivo', () => {
  assert.match(validateSettings(ok, true).reason, /motivo/);
  assert.equal(validateSettings({ ...ok, reason: 'Ajuste' }, true).reason, undefined);
});

test('ventana: se reserva desde la apertura y antes del cierre; se cancela antes del límite', () => {
  const start = new Date(2026, 0, 12, 9, 0);
  const w = bookingWindow(start, ok);
  assert.equal(canBookAt(new Date(2026, 0, 5, 8, 59), w), false);
  assert.equal(canBookAt(new Date(2026, 0, 5, 9, 0), w), true);
  assert.equal(canBookAt(new Date(2026, 0, 12, 7, 59), w), true);
  assert.equal(canBookAt(new Date(2026, 0, 12, 8, 0), w), false);
  assert.equal(canCancelAt(new Date(2026, 0, 12, 6, 59), w), true);
  assert.equal(canCancelAt(new Date(2026, 0, 12, 7, 0), w), false);
});

test('texto de duración', () => {
  assert.equal(formatDuration(d(1, 'hours')), '1 hora antes');
  assert.equal(formatDuration(d(7, 'days')), '7 días antes');
  assert.equal(formatDuration(d(0, 'minutes')), 'al inicio');
});
