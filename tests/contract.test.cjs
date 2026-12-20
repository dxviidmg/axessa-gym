// Prueba de contrato: cada JSON de mocks/fixtures cumple su esquema de docs/api/openapi.yaml.
// Si el contrato cambia y un fixture ya no lo cumple (o al revés), esta prueba falla.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const YAML = require('yaml');
const Ajv2020 = require('ajv/dist/2020').default;

const root = path.join(__dirname, '..');
const spec = YAML.parse(fs.readFileSync(path.join(root, 'docs/api/openapi.yaml'), 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
ajv.addFormat('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
ajv.addSchema({ $id: 'openapi', components: spec.components });

const schema = (name) => ({ $ref: `openapi#/components/schemas/${name}` });
// Carpeta de fixtures → esquema que deben cumplir.
const CONTRACTS = {
  'member-payment-statuses': { type: 'array', items: schema('MemberPaymentStatus') },
  'team-invitation': schema('TeamInvitationPreview'),
  team: schema('Team'),
  plans: {type: 'array', items: schema('Plan')},
  'billing-calendar': schema('BillingCalendar'),
  'class-settings': schema('ClassSettings'),
  brand: schema('Brand'),
  'member-gyms': { type: 'array', items: schema('MemberGym') },
  'member-app': { type: 'array', items: schema('Membership') },
  'member-legal': { type: 'array', items: schema('MemberLegalDocument') },
  'enroll-quote': schema('EnrollQuote'),
  'pending-charges': schema('PendingCharges'),
  'member-sessions': schema('MemberSessions'),
  'legal-documents': { type: 'array', items: schema('LegalDocument') },
  'guest-passes': schema('GuestPasses'),
  'guest-qr': schema('GuestQr'),
  me: schema('Me'),
  'staff-gyms': { type: 'array', items: schema('StaffGym') },
  errors: schema('Error'),
  'brand-logo': schema('BrandLogo'),
  'class-rooms': { type: 'array', items: schema('ClassRoom') },
  'class-activities': { type: 'array', items: schema('ClassActivity') },
  'staff-sessions': { type: 'array', items: schema('StaffClassSession') },
  'session-cancel': schema('StaffClassSessionCancelResult'),
  'session-reservations': { type: 'array', items: schema('StaffSessionReservation') },
  'access-areas': { type: 'array', items: schema('AccessArea') },
  'access-closures': { type: 'array', items: schema('AccessClosure') },
  'access-validate': schema('AccessDecision'),
  'refund-result': schema('RefundResult'),
  'billing-risk': { type: 'array', items: schema('BillingRiskRow') },
  'billing-terminated': { type: 'array', items: schema('TerminatedRow') },
  'staff-payments': schema('StaffPayments'),
  'invoice-export': schema('InvoiceExport'),
  'daily-reports': { type: 'array', items: schema('DailyReportRow') },
  audit: schema('AuditPage'),
  'charge-concepts': { type: 'array', items: schema('ChargeConcept') },
  'refund-cases': { type: 'array', items: schema('RefundCase') },
  'reason-codes': { type: 'array', items: schema('ReasonCode') },
  'tenant-stripe': schema('TenantStripe'),
  'extension-offer': schema('ExtensionOffer'),
  onboarding: { type: 'array', items: schema('Onboarding') },
  'legal-pending': { type: 'array', items: schema('MemberLegalDocument') },
  'public-brand': schema('PublicBrand'),
  'staff-members': { type: 'array', items: schema('StaffMember') },
  'staff-member-profile': schema('StaffMemberProfile'),
  'staff-member-verify-conflict': schema('StaffMemberVerifyConflict'),
  'staff-member-field-errors': schema('StaffMemberFieldErrors'),
  'platform-tenants': { type: 'array', items: schema('PlatformTenant') },
  'platform-devices': { type: 'array', items: schema('PlatformDevice') },
  'platform-device': schema('PlatformDevice'),
  'gym-setup': schema('GymSetup'),
  'gym-create': schema('GymCreate'),
  'billing-policies': { type: 'array', items: schema('BillingPolicy') },
  'check-ins': schema('CheckInLog'),
  'gym-details': schema('GymDetails'),
  cancellation: schema('CancellationStatus'),
  'desk-enrollment': schema('DeskEnrollment'),
  'app-icon': schema('AppIcon'),
  'public-gym-app': schema('PublicGymApp'),
  'contract-rules': schema('ContractRules'),
  'manual-entry': schema('ManualEntry'),
  'member-charges': schema('MemberCharges'),
};

const fixturesDir = path.join(root, 'mocks/fixtures');

test('cada carpeta de fixtures tiene un esquema asignado', () => {
  for (const dir of fs.readdirSync(fixturesDir)) {
    assert.ok(CONTRACTS[dir], `Agrega mocks/fixtures/${dir} a CONTRACTS en tests/contract.test.cjs`);
  }
});

for (const [dir, contract] of Object.entries(CONTRACTS)) {
  const validate = ajv.compile(contract);
  for (const file of fs.readdirSync(path.join(fixturesDir, dir))) {
    test(`fixture ${dir}/${file} cumple el contrato`, () => {
      const data = JSON.parse(fs.readFileSync(path.join(fixturesDir, dir, file), 'utf8'));
      const valid = validate(data);
      assert.ok(valid, JSON.stringify(validate.errors, null, 2));
    });
  }
}

test('los ejemplos del OpenAPI apuntan a fixtures que existen', () => {
  const docDir = path.join(root, 'docs/api');
  for (const operation of Object.values(spec.paths).flatMap((item) => Object.values(item))) {
    for (const response of Object.values(operation.responses ?? {})) {
      for (const media of Object.values(response.content ?? {})) {
        for (const example of Object.values(media.examples ?? {})) {
          if (example.externalValue) assert.ok(fs.existsSync(path.join(docDir, example.externalValue)), example.externalValue);
        }
      }
    }
  }
});

test('un fixture que rompe el contrato se detecta', () => {
  const validate = ajv.compile(schema('Me'));
  assert.equal(validate({ id: 1, first_name: 'A', last_name: 'B', email: 'a@b.mx', tenant: { gym_limit: 0 } }), false);
});
