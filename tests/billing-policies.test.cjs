const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/billing-policies.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const context = { exports: {} };
vm.runInNewContext(compiled, context);
const { EMPTY_FORM, validatePolicy, toInput, toForm } = context.exports;

const recurring = { ...EMPTY_FORM, name: 'Mensual', kind: 'recurring', window_start_day: '1', window_end_day: '5', retry_days: '5, 1, 3', grace_days: '3', max_failures: '3', failure_mode: 'same_charge', void_on_suspend: 'no', reconnection_reference: 'calendar_year', reconnection_enabled: 'yes', reconnection_price: '0', notice_days: '10', finish_cancel_at_desk: 'yes', has_term: 'no' };

test('el formulario empieza en blanco y exige nombre y tipo', () => {
  const errors = validatePolicy(EMPTY_FORM);
  assert.ok(errors.name && errors.kind);
  assert.equal(Object.keys(errors).length, 2);
});

test('recurrente: la ventana y los reintentos van en orden y dentro', () => {
  assert.deepEqual({ ...validatePolicy(recurring) }, {});
  assert.match(validatePolicy({ ...recurring, window_end_day: '0' }).window_end_day, /1 al 28/);
  assert.match(validatePolicy({ ...recurring, window_start_day: '5', window_end_day: '3' }).window_end_day, /posterior/);
  assert.match(validatePolicy({ ...recurring, retry_days: '1, 6' }).retry_days, /dentro/);
  assert.match(validatePolicy({ ...recurring, grace_days: '11' }).grace_days, /0 a 10/);
});

test('recurrente: el plazo forzoso pide meses, penalización y qué pasa al terminar', () => {
  const errors = validatePolicy({ ...recurring, has_term: 'yes' });
  assert.ok(errors.term_months && errors.penalty_type && errors.penalty_value && errors.at_term_end);
  assert.match(validatePolicy({ ...recurring, has_term: 'yes', term_months: '12', penalty_type: 'percent_remaining', penalty_value: '120', at_term_end: 'continue' }).penalty_value, /100/);
});

test('el cuerpo enviado solo lleva el bloque de su tipo; montos fijos en centavos', () => {
  const body = toInput({ ...recurring, has_term: 'yes', term_months: '12', penalty_type: 'fixed', penalty_value: '1500.50', at_term_end: 'end' });
  assert.equal(body.one_time, null);
  assert.deepEqual([...body.recurring.retry_days], [1, 3, 5]);
  assert.equal(body.recurring.minimum_term.penalty_value, 150050);
  const once = toInput({ ...EMPTY_FORM, name: 'Pase', kind: 'one_time', validity_value: '10', allow_extra_days: 'yes' });
  assert.equal(once.recurring, null);
  assert.equal(once.one_time.allow_extra_days, true);
});

test('pago único: pide vigencia y si permite días extra; no pide reglas de fallas', () => {
  const errors = validatePolicy({ ...EMPTY_FORM, name: 'Pase', kind: 'one_time' });
  assert.deepEqual(Object.keys(errors).sort(), ['allow_extra_days', 'validity_unit', 'validity_value']);
});

test('editar conserva los valores guardados', () => {
  const body = toInput({ ...recurring, has_term: 'yes', term_months: '12', penalty_type: 'fixed', penalty_value: '1500', at_term_end: 'end' });
  const form = toForm({ id: 1, version: 1, plans_count: 0, updated_at: '', ...body });
  assert.equal(form.penalty_value, '1500');
  assert.equal(form.retry_days, '1, 3, 5');
});
