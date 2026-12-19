const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/legal-docs.ts'), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const context = { exports: {}, Date };
vm.runInNewContext(code, context);
const { draftForm, draftErrors, draftInput, pendingPriceChanges, missingRequired, pdfError, needsConfirmation } = context.exports;

const empty = require('../mocks/fixtures/legal-documents/vacio.json');
const live = require('../mocks/fixtures/legal-documents/vigentes.json');
const assisted = require('../mocks/fixtures/legal-documents/asistido.json');
const plans = require('../mocks/fixtures/plans/vendido.json');

test('sin versiones, privacidad y contrato faltan y el borrador empieza con una sección vacía', () => {
  assert.deepEqual(Array.from(missingRequired(empty), d => d.kind), ['privacy', 'contract']);
  assert.equal(missingRequired(live).length, 0);
  const form = draftForm(empty[0]);
  assert.equal(form.sections.length, 1);
  assert.equal(form.sections[0].heading, '');
  assert.equal(form.format, '');
  assert.ok(draftErrors(form, 'privacy').format);
});

test('el contrato exige días de revocación; privacidad no los envía', () => {
  const form = { format: 'sections', sections: [{ heading: 'Objeto', body: 'Texto' }], revocation: '', priceChange: '' };
  assert.ok(draftErrors(form, 'contract').revocation);
  assert.equal(draftErrors(form, 'privacy').revocation, undefined);
  assert.equal(draftInput({ ...form, revocation: '10' }, 'privacy').revocation_business_days, null);
  assert.equal(draftInput({ ...form, revocation: '10' }, 'contract').revocation_business_days, 10);
});

test('cada sección necesita título y texto', () => {
  const errors = draftErrors({ format: 'sections', sections: [{ heading: '', body: '' }], revocation: '', priceChange: '' }, 'policy');
  assert.ok(errors['heading-0'] && errors['body-0']);
});

test('preparar una versión nueva parte del borrador o de la vigente, y conserva el cambio de precio ligado', () => {
  const contract = live.find(d => d.kind === 'contract');
  const form = draftForm(contract);
  assert.equal(form.priceChange, '1:1');
  assert.equal(form.revocation, '10');
  assert.deepEqual(JSON.parse(JSON.stringify(draftInput(form, 'contract').price_change)), { plan_id: 1, change_id: 1 });
  assert.equal(draftForm(live.find(d => d.kind === 'privacy')).sections.length, 4);
});

test('los cambios de precio sin contrato publicado se listan para prepararlo', () => {
  assert.deepEqual(Array.from(pendingPriceChanges(plans), c => c.key), ['1:1']);
  const linked = plans.map(p => p.scheduled_price_change ? { ...p, scheduled_price_change: { ...p.scheduled_price_change, contract_version: 2 } } : p);
  assert.equal(pendingPriceChanges(linked).length, 0);
});

test('PDF: se elige el formato, se exige el archivo y no se envían secciones', () => {
  const form = { format: 'pdf', sections: [{ heading: 'x', body: 'y' }], revocation: '', priceChange: '' };
  assert.ok(draftErrors(form, 'privacy', false).file);
  assert.equal(draftErrors(form, 'privacy', true).file, undefined);
  assert.equal(draftErrors(form, 'privacy', true)['heading-0'], undefined);
  assert.equal(draftInput(form, 'privacy').sections.length, 0);
  assert.equal(draftForm(live.find(d => d.kind === 'policy')).format, 'pdf');
});

test('solo PDF de hasta 10 MB', () => {
  assert.equal(pdfError({ name: 'aviso.pdf', type: 'application/pdf', size: 2048 }), null);
  assert.match(pdfError({ name: 'aviso.docx', type: 'application/msword', size: 2048 }), /PDF/);
  assert.match(pdfError({ name: 'grande.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 }), /10 MB/);
  assert.match(pdfError({ name: 'vacio.pdf', type: 'application/pdf', size: 0 }), /vacío/);
});

test('lo que sube Axessa es una propuesta: el owner confirma el archivo antes de publicar', () => {
  for (const doc of assisted) {
    assert.equal(doc.draft.assisted, true);
    assert.equal(doc.current, null);
    assert.equal(needsConfirmation(doc.draft, doc.draft.format), true);
  }
  assert.equal(needsConfirmation({ format: 'sections', assisted: false }, 'sections'), false);
  assert.equal(assisted[1].draft.file.text_searchable, false);
});
