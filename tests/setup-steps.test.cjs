const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/setup-steps.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {} };
vm.runInNewContext(compiled, context);
const { nextStep, stepHref, STEP_INFO } = context.exports;

const step = (key, status, required = true) => ({ key, status, required, skippable: key === 'payments', pending_reason: null, updated_at: null });

test('el siguiente paso es el primer obligatorio abierto', () => {
  const steps = [step('general', 'complete'), step('billing_policies', 'pending'), step('schedule', 'pending', false), step('staff', 'pending', false)];
  assert.equal(nextStep(steps).key, 'billing_policies');
});

test('horarios y áreas es recomendado: va después de los obligatorios', () => {
  const steps = [step('general', 'complete'), step('contract', 'complete'), step('staff', 'complete', false), step('schedule', 'pending', false)];
  assert.equal(nextStep(steps).key, 'schedule');
});

test('un paso por revisar también cuenta como siguiente', () => {
  const steps = [step('general', 'complete'), step('plans', 'needs_review')];
  assert.equal(nextStep(steps).key, 'plans');
});

test('pagos y lectores no son "siguiente": los configura Axessa', () => {
  const steps = [step('general', 'complete'), step('payments', 'pending'), step('staff', 'pending', false), step('devices', 'managed_by_axessa', false)];
  assert.equal(nextStep(steps).key, 'staff');
  assert.equal(nextStep([step('payments', 'pending'), step('devices', 'pending', false)]), null);
});

test('cada paso tiene destino coherente', () => {
  assert.equal(stepHref(STEP_INFO.plans.target, 7), '/admin/s/7/planes');
  assert.equal(stepHref(STEP_INFO.general.target, 7), '/admin/s/7/datos');
  assert.equal(stepHref(STEP_INFO.staff.target, 7), '/admin/organizacion/personal');
  assert.equal(STEP_INFO.payments.target, null);
});
