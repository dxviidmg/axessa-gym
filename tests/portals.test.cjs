const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../lib/portals.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, process: { env: { NEXT_PUBLIC_PORTAL_DOMAIN: 'axessa.example' } } };
vm.runInNewContext(compiled, context);
const { portalFromHost, canEnterPortal, pathAllowed, isPublicPath } = context.exports;

test('cada hostname selecciona su experiencia sin aceptar sufijos ajenos', () => {
  assert.equal(portalFromHost('app.localhost:3000'), 'partner');
  assert.equal(portalFromHost('ADMIN.LOCALHOST:3000'), 'staff');
  assert.equal(portalFromHost('console.localhost:3000'), 'platform');
  assert.equal(portalFromHost('console.axessa.example'), 'platform');
  assert.equal(portalFromHost('console.axessa.example.attacker.test'), 'legacy');
  assert.equal(portalFromHost('localhost:3000'), 'legacy');
});

test('ningún rol de gimnasio concede acceso a la consola', () => {
  for (const role of [undefined, 'owner', 'manager', 'receptionist', 'unknown']) {
    assert.equal(canEnterPortal('platform', role), false);
  }
  assert.equal(canEnterPortal('platform', 'superadmin'), true);
  for (const role of ['owner', 'manager', 'receptionist']) assert.equal(canEnterPortal('staff', role), true);
  assert.equal(canEnterPortal('staff', 'superadmin'), false);
  assert.equal(canEnterPortal('staff', undefined), false);
});

test('las rutas de los otros portales no se muestran en el hostname del socio', () => {
  assert.equal(pathAllowed('partner', '/admin'), false);
  assert.equal(pathAllowed('partner', '/platform'), false);
  assert.equal(pathAllowed('staff', '/platform'), false);
  assert.equal(pathAllowed('staff', '/gimnasios'), false);
  assert.equal(pathAllowed('partner', '/gimnasios/12'), true);
  for (const portal of ['partner', 'staff', 'platform']) {
    assert.equal(pathAllowed(portal, '/sign-in/sso-callback'), true);
    assert.equal(pathAllowed(portal, '/auth/callback'), true);
  }
});

test('la invitación de personal se abre sin sesión; el resto del portal no', () => {
  assert.equal(isPublicPath('/admin/invitacion'), true);
  assert.equal(pathAllowed('staff', '/admin/invitacion'), true);
  for (const path of ['/admin', '/admin/modulos/personal', '/admin/invitacion/otra', '/gimnasios']) assert.equal(isPublicPath(path), false, path);
  assert.equal(isPublicPath('/sign-in/sso-callback'), true);
});

test('solo el socio se registra por su cuenta; el personal usa su invitación', () => {
  assert.equal(isPublicPath('/sign-up'), true);
  assert.equal(pathAllowed('partner', '/sign-up'), true);
  assert.equal(pathAllowed('legacy', '/sign-up'), true);
  assert.equal(pathAllowed('staff', '/sign-up'), false);
  assert.equal(pathAllowed('platform', '/sign-up'), false);
});
