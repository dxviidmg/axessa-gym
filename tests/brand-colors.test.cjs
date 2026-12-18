const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/brand-colors.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, Math, Number, parseInt };
vm.runInNewContext(compiled, context);
const { contrast, inkOn, legibleOn, checkBrand, brandVars, isHex, DEFAULT_BRAND } = context.exports;

test('contraste WCAG de referencia', () => {
  assert.equal(Math.round(contrast('#000000', '#FFFFFF')), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
});

test('el texto del botón siempre se lee (≥ 4.5:1) con marca negra, blanca, clara o saturada', () => {
  for (const c of ['#000000', '#FFFFFF', '#FDE68A', '#7C3AED', '#22C55E', '#EF4444', '#FACC15', '#0EA5E9'])
    assert.ok(contrast(c, inkOn(c)) >= 4.5, c);
});

test('una marca casi blanca recibe aviso y una sugerencia legible, sin cambiar el color elegido', () => {
  const checks = checkBrand('#FAFAFA');
  const warn = checks.find((c) => c.level === 'warning');
  assert.ok(warn && warn.suggestion);
  assert.ok(contrast(warn.suggestion, '#FFFFFF') >= 3);
  assert.equal(brandVars('#FAFAFA')['--a-brand-l'], '#FAFAFA');
  assert.ok(contrast(brandVars('#FAFAFA')['--a-brand-edge-l'], '#FFFFFF') >= 3);
});

test('una marca negra en modo oscuro usa una variante más clara', () => {
  const vars = brandVars('#000000');
  assert.ok(contrast(vars['--a-brand-d'], '#1A1A1A') >= 3);
  assert.ok(checkBrand('#000000').some((c) => /modo oscuro/.test(c.message)));
});

test('colores parecidos al rojo o al verde semánticos se advierten', () => {
  assert.ok(checkBrand('#DC2626').some((c) => /rojo de error/.test(c.message)));
  assert.ok(checkBrand('#16A34A').some((c) => /verde de éxito/.test(c.message)));
  assert.equal(checkBrand('#1D4ED8').filter((c) => c.level === 'warning').length, 0);
});

test('sin color personalizado se usa la marca de Axessa', () => {
  assert.equal(brandVars(null)['--a-brand-l'], DEFAULT_BRAND);
  assert.equal(isHex('#12ab3C'), true);
  assert.equal(isHex('red'), false);
  assert.equal(legibleOn('#000000', '#FFFFFF'), '#000000');
});
