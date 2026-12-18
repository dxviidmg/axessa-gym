const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');

// Carga un módulo TS de lib/ con sus imports relativos de lib/.
function load(file, cache = {}) {
  if (cache[file]) return cache[file];
  const source = fs.readFileSync(path.join(__dirname, '..', 'lib', file + '.ts'), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const context = { exports: {}, process: { env: {} }, JSON, require: (name) => load(name.replace(/^\.\//, ''), cache) };
  vm.runInNewContext(compiled, context);
  return (cache[file] = context.exports);
}
const mode = load('demo-mode');
const profiles = load('demo-profiles');

const DEV = { LOCAL_REVIEW_MODE: 'true', NODE_ENV: 'development', NEXT_PUBLIC_API_MOCKING: 'enabled' };

test('sin la bandera no hay demo', () => {
  assert.equal(mode.demoSetup({ NODE_ENV: 'development' }).enabled, false);
  assert.equal(mode.demoSetup({ NODE_ENV: 'development' }).error, null);
  assert.equal(mode.isDemoRequest({ NODE_ENV: 'development', NEXT_PUBLIC_API_MOCKING: 'enabled' }, 'localhost:3000'), false);
});

test('en producción la bandera es un error, nunca acceso abierto', () => {
  const setup = mode.demoSetup({ ...DEV, NODE_ENV: 'production' });
  assert.equal(setup.enabled, false);
  assert.match(setup.error, /desarrollo/);
  assert.equal(mode.isDemoRequest({ ...DEV, NODE_ENV: 'production' }, 'localhost'), false);
});

test('configuración incompleta falla visible', () => {
  const setup = mode.demoSetup({ ...DEV, NEXT_PUBLIC_API_MOCKING: 'disabled' });
  assert.equal(setup.enabled, false);
  assert.match(setup.error, /NEXT_PUBLIC_API_MOCKING/);
});

test('solo hosts locales exactos', () => {
  for (const host of ['localhost:3000', '127.0.0.1:3100', 'admin.localhost:3000', 'console.localhost', 'app.localhost:3000']) assert.equal(mode.isDemoRequest(DEV, host), true, host);
  for (const host of ['app.bellwort.mx', 'admin.bellwort.mx', '192.168.100.3:3000', 'evil.localhost.example.com', 'localhost.evil.com']) assert.equal(mode.isDemoRequest(DEV, host), false, host);
});

test('el destino de regreso es una ruta local permitida', () => {
  assert.equal(profiles.safeNext('/admin/s/7/socios?tab=por-verificar', 'staff'), '/admin/s/7/socios?tab=por-verificar');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil', '/demo', '/platform', 'admin'])
    assert.equal(profiles.safeNext(bad, 'staff'), null, bad);
  assert.equal(profiles.safeNext('/platform', 'platform'), '/platform');
  assert.equal(profiles.safeNext('/gimnasios/7', 'partner'), '/gimnasios/7');
  assert.equal(profiles.safeNext('/admin', 'partner'), null);
});

test('la sesión guardada solo vale con perfil y escenario conocidos', () => {
  assert.equal(JSON.stringify(profiles.parseSession('{"profile":"manager","scenario":"activa"}')), JSON.stringify({ profile: 'manager', scenario: 'activa' }));
  assert.equal(profiles.parseSession('{"profile":"owner","scenario":"x"}'), null);
  assert.equal(profiles.parseSession('{"profile":"admin-total","scenario":"activa"}'), null);
  assert.equal(profiles.parseSession('no-json'), null);
});

test('restablecer borra solo claves de la demo; cambiar de perfil solo los escenarios', () => {
  assert.equal(profiles.isDemoKey('mock:plans:owner-multi:vendido:7'), true);
  assert.equal(profiles.isDemoKey('demo:profile:v1'), true);
  assert.equal(profiles.isDemoKey('admin-theme'), false);
  assert.equal(profiles.isDemoKey('__clerk_db_jwt'), false);
  assert.equal(profiles.isScenarioKey('mock:me'), true);
  assert.equal(profiles.isScenarioKey('mock:plans:owner-multi:vendido:7'), false);
});

test('hay seis perfiles, incluidos el gerente y el socio, y sus escenarios existen en los mocks', () => {
  const ids = profiles.DEMO_PROFILES.map((p) => p.id);
  assert.equal(JSON.stringify(ids), JSON.stringify(['owner-single', 'owner-multi', 'manager', 'receptionist', 'superadmin', 'member']));
  const scenarios = fs.readFileSync(path.join(__dirname, '..', 'mocks', 'scenarios.ts'), 'utf8');
  for (const profile of profiles.DEMO_PROFILES)
    for (const scenario of profile.scenarios)
      for (const [endpoint, name] of Object.entries(scenario.mocks)) {
        const known = ['sin-sesion', 'error-servidor'].includes(name) || new RegExp(`["']?${name}["']?\\s*:`).test(scenarios);
        assert.ok(known, `${profile.id}/${scenario.id}: ${endpoint}=${name}`);
      }
  assert.equal(profiles.findProfile('superadmin').portal, 'platform');
  assert.equal(profiles.findProfile('member').portal, 'partner');
});
