const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../lib/gym-experience.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {} };
vm.runInNewContext(compiled, context);
const { gymExperience } = context.exports;

const tenant = (over) => ({ gym_limit: 1, gym_count: 0, gym_management_mode: 'single', primary_gym_id: null, can_create_gym: true, ...over });

test('sin paquete del backend no se infiere el modo ni el permiso de crear', () => {
  const result = gymExperience(undefined, [{ id: 1 }]);
  assert.equal(result.mode, 'unknown');
  assert.equal(result.canCreate, false);
  assert.equal(result.home, '/admin/gimnasios');
});

test('paquete de un gym sin sucursales lleva a crear la primera', () => {
  const result = gymExperience(tenant(), []);
  assert.equal(result.mode, 'single');
  assert.equal(result.home, '/admin/gimnasios/nuevo');
  assert.equal(result.canCreate, true);
});

test('paquete de un gym con su sucursal abre directo su configuración', () => {
  const result = gymExperience(tenant({ gym_count: 1, primary_gym_id: 7, can_create_gym: false }), [{ id: 7 }]);
  assert.equal(result.mode, 'single');
  assert.equal(result.home, '/admin/gimnasios/7');
  assert.equal(result.canCreate, false);
});

test('paquete de un gym con dos sucursales es una discrepancia, no se elige una', () => {
  const result = gymExperience(tenant({ gym_count: 2, primary_gym_id: 7, can_create_gym: false }), [{ id: 7 }, { id: 8 }]);
  assert.equal(result.mode, 'invalid');
  assert.equal(result.canCreate, false);
});

test('el gym principal debe estar entre los asignados', () => {
  const result = gymExperience(tenant({ gym_count: 1, primary_gym_id: 9, can_create_gym: false }), [{ id: 7 }]);
  assert.equal(result.mode, 'invalid');
});

test('multi con un solo gym conserva el listado de la cadena', () => {
  const result = gymExperience(tenant({ gym_management_mode: 'multi', gym_limit: 3, gym_count: 1 }), [{ id: 7 }]);
  assert.equal(result.mode, 'multi');
  assert.equal(result.home, '/admin/gimnasios');
  assert.equal(result.canCreate, true);
});

test('multi en su límite no permite crear', () => {
  const result = gymExperience(tenant({ gym_management_mode: 'multi', gym_limit: 3, gym_count: 3 }), [{ id: 1 }, { id: 2 }, { id: 3 }]);
  assert.equal(result.mode, 'multi');
  assert.equal(result.canCreate, false);
});

test('multi sin límite respeta can_create_gym del servidor', () => {
  assert.equal(gymExperience(tenant({ gym_management_mode: 'multi', gym_limit: null, gym_count: 5, can_create_gym: false }), []).canCreate, false);
  assert.equal(gymExperience(tenant({ gym_management_mode: 'multi', gym_limit: null, gym_count: 5 }), []).canCreate, true);
});

test('valores inválidos del paquete no se interpretan', () => {
  assert.equal(gymExperience(tenant({ gym_management_mode: 'multi', gym_limit: 1 }), []).mode, 'invalid');
  assert.equal(gymExperience(tenant({ gym_count: -1 }), []).mode, 'invalid');
  assert.equal(gymExperience(tenant({ gym_management_mode: 'otro' }), []).mode, 'invalid');
});
