const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/navigation.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, URLSearchParams };
vm.runInNewContext(compiled, context);
const { placeOf, switchBranchHref, moduleHref, branchSections, orgSections, branchHref } = context.exports;
const ids = (list) => JSON.stringify(list.map((s) => s.id));

test('la ruta dice si estás en una sucursal, en la organización o en otra parte', () => {
  assert.equal(JSON.stringify(placeOf('/admin/s/7/planes')), JSON.stringify({ scope: 'branch', gymId: 7, section: 'planes' }));
  assert.equal(JSON.stringify(placeOf('/admin/s/7')), JSON.stringify({ scope: 'branch', gymId: 7, section: null }));
  assert.equal(JSON.stringify(placeOf('/admin/organizacion/personal')), JSON.stringify({ scope: 'org', section: 'personal' }));
  assert.equal(placeOf('/admin/cadena').scope, 'org');
  assert.equal(placeOf('/admin').scope, 'other');
});

test('al cambiar de sucursal se conserva la sección y la pestaña', () => {
  assert.equal(switchBranchHref('/admin/s/7/planes', 'tab=reembolsos', 9, 'owner'), '/admin/s/9/planes?tab=reembolsos');
  assert.equal(switchBranchHref('/admin/s/7/socios', '', 9, 'owner'), '/admin/s/9/socios');
});

test('si la sección no existe para el rol, el cambio lleva al Inicio', () => {
  assert.equal(switchBranchHref('/admin/s/7/planes', '', 9, 'superadmin'), '/admin/s/9');
  assert.equal(switchBranchHref('/admin/organizacion/personal', '', 9, 'owner'), '/admin/s/9');
  assert.equal(switchBranchHref('/admin/s/7/estado-de-cuenta', 'tab=inexistente', 9, 'manager'), '/admin/s/9/estado-de-cuenta');
});

test('los módulos anteriores se redirigen a su sección nueva', () => {
  assert.equal(moduleHref('planes', 7), '/admin/s/7/planes');
  assert.equal(moduleHref('conceptos', 7), '/admin/s/7/planes?tab=cobros-sueltos');
  assert.equal(moduleHref('riesgo', 7), '/admin/s/7/estado-de-cuenta?tab=en-riesgo');
  assert.equal(moduleHref('personal', 7), '/admin/organizacion/personal');
  assert.equal(moduleHref('tarjetas', 7), '/admin/s/7/bitacora?tab=tarjetas');
  assert.equal(moduleHref('stripe', 7), '/admin/organizacion/pagos');
  assert.equal(moduleHref('organizaciones', 7), null);
});

test('recepción solo opera; el owner además configura', () => {
  assert.equal(ids(branchSections('receptionist')), JSON.stringify(['socios', 'bitacora', 'clases']));
  const owner = branchSections('owner').map((s) => s.group);
  assert.ok(owner.includes('configure') && owner.includes('reports'));
  assert.ok(branchSections('manager').some((s) => s.id === 'planes'));
  const plans = branchSections('manager').find((s) => s.id === 'planes');
  assert.equal(JSON.stringify(context.exports.visibleTabs(plans, 'manager').map(t => t.id)), JSON.stringify(['planes']));
});

test('lo de la organización es del owner; reportes de cadena solo con varias sucursales', () => {
  assert.equal(orgSections('receptionist', false).length, 0);
  assert.ok(!orgSections('owner', false).some((s) => s.id === 'reportes'));
  assert.ok(orgSections('owner', true).some((s) => s.id === 'reportes'));
  assert.equal(ids(orgSections('superadmin', true)), JSON.stringify(['pagos']));
});

test('enlace de sucursal con sección y pestaña', () => {
  assert.equal(branchHref(3), '/admin/s/3');
  assert.equal(branchHref(3, 'horarios', 'cierres'), '/admin/s/3/horarios?tab=cierres');
});

test('Socios junta la lista, los pendientes de verificar y el alta en mostrador', () => {
  assert.equal(moduleHref('recepcion', 7), '/admin/s/7/socios?tab=alta');
  assert.equal(switchBranchHref('/admin/s/7/socios', 'tab=por-verificar', 9, 'receptionist'), '/admin/s/9/socios?tab=por-verificar');
  assert.equal(switchBranchHref('/admin/s/7/socios', 'tab=por-verificar', 9, 'superadmin'), '/admin/s/9/socios');
});

test('las secciones con nombre anterior conservan su lugar al cambiar de sucursal', () => {
  assert.equal(switchBranchHref('/admin/s/7/cobranza', '', 9, 'owner'), '/admin/s/9/estado-de-cuenta');
  assert.equal(switchBranchHref('/admin/s/7/verificaciones', '', 9, 'owner'), '/admin/s/9/socios');
});

test('al cambiar de sucursal el directorio conserva el filtro de identidad, no la búsqueda (NAV-04)', () => {
  assert.equal(switchBranchHref('/admin/s/7/socios', 'estado=pending&q=ana', 9, 'owner'), '/admin/s/9/socios?estado=pending');
  assert.equal(switchBranchHref('/admin/s/7/socios', 'estado=raro', 9, 'owner'), '/admin/s/9/socios');
  assert.equal(switchBranchHref('/admin/s/7/socios', 'tab=pagos&estado=pending', 9, 'owner'), '/admin/s/9/socios?tab=pagos');
});

