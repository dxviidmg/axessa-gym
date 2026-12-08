# Contratos de la API — índice para backend

Fecha: 7 de diciembre de 2026. Generado desde `docs/api/openapi.yaml`.

**El contrato es `openapi.yaml`.** Este índice solo resume qué falta, dónde se explica cada endpoint y su estado. Si algo no coincide, manda el OpenAPI. Los JSON de ejemplo de cada endpoint están en `mocks/fixtures/`, y `npm test` comprueba que cumplan el contrato.

## Estados

| Estado | Significa | Cuántos |
|---|---|---|
| 🟡 `propuesta` | Diseñado desde el front; **falta implementarlo en Django**. | 50 |
| 🟠 `cambiar` | Ya existe, pero el contrato agrega o cambia campos. | 1 |
| 🟢 `existe` | Implementado; el front ya lo consume. Mantenerlo compatible. | 7 |

## Endpoints por tema

### Sesión y perfil

Dónde se explica: [08](../08-Flujo-contract-first.md), [03](../03-Validacion-UI-UX.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟠 cambiar | `GET` | `/api/me/` | BE-002, BE-102 | Usuario autenticado, su rol de staff y el paquete de su organización |

### Sucursales y guía de configuración

Dónde se explica: [05](../05-Backlog-portal-gymadmin.md), [13](../13-Clases-reservas-y-sucursales-v1.md) (D-64).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/gyms/` | ADM-001, BE-104 | Sucursales que el staff puede administrar, con conteos |
| 🟡 propuesta | `POST` | `/api/staff/gyms/` | BE-103 | Crear una sucursal (nace en borrador) |
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gym_id}/setup/` | BE-104, ADM-301, ADM-303, ADM-306 | Guía de configuración inicial de una sucursal |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gym_id}/setup/{step}/skip/` | BE-104 | Omitir un paso que lo permite (por ahora solo `payments`) |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gym_id}/activate/` | BE-104 | Activar la sucursal (pasa de borrador a activa) |

### Planes, políticas y calendario de cobro

Dónde se explica: [09](../09-Planes-cobros-e-invitados-v1.2.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gym_id}/billing-policies/` | BE-303, ADM-303 | Políticas de cobro de la sucursal |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gym_id}/billing-policies/` | BE-303, ADM-303 | Crear una política de cobro (solo owner) |
| 🟡 propuesta | `PUT` | `/api/staff/gyms/{gym_id}/billing-policies/{policy_id}/` | BE-303, ADM-303 | Guardar una nueva versión de la política (solo owner) |
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gymId}/plans/` | ADM-301, APP-INVITADOS | Planes de la sucursal |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gymId}/plans/` | ADM-301, APP-INVITADOS | Crear plan con snapshot de cobros |
| 🟡 propuesta | `PUT` | `/api/staff/gyms/{gymId}/plans/{planId}/` | ADM-301, APP-INVITADOS | Editar solo si no tiene socios inscritos; 409 si ya tiene |
| 🟡 propuesta | `PATCH` | `/api/staff/gyms/{gymId}/plans/{planId}/offering/` | ADM-301, APP-INVITADOS | Poner en venta o dejar de ofrecer, sin cambiar derechos existentes |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gymId}/plans/{planId}/price-changes/` | ADM-301, BE-302 | Programar un cambio de precio del plan (D-56) |
| 🟡 propuesta | `DELETE` | `/api/staff/gyms/{gymId}/plans/{planId}/price-changes/{changeId}/` | ADM-301, BE-302 | Cancelar un cambio de precio que aún no se aplica |
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gymId}/billing-calendar/` | ADM-303, BE-303 | Calendario de cobro de la sucursal (D-56) |
| 🟡 propuesta | `PUT` | `/api/staff/gyms/{gymId}/billing-calendar/` | ADM-303, BE-303 | Guardar el calendario de cobro (solo owner); aplica desde el siguiente ciclo |

### Estado de pagos por socio (portal)

Dónde se explica: [05](../05-Backlog-portal-gymadmin.md) ADM-001.

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gymId}/member-payment-statuses/` | ADM-001 | Estado de pago por socio, sin importes ni movimientos financieros |

### Socios y primera visita (portal)

Dónde se explica: [19](../19-Primera-visita-validacion-de-identidad-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `PATCH` | `/api/staff/members/{memberId}/` | ADM-201 | Confirmar o corregir los datos personales del socio en la primera visita (docs/19) |

### Clases: tiempos de reserva (portal)

Dónde se explica: [13](../13-Clases-reservas-y-sucursales-v1.md) §5.

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gymId}/class-settings/` | ADM-406, BE-705 | Tiempos de reserva de clases de la sucursal (D-64) |
| 🟡 propuesta | `PUT` | `/api/staff/gyms/{gymId}/class-settings/` | ADM-406, BE-705 | Guardar los tiempos de reserva (solo owner); aplica a reservas nuevas |

### Contrato y privacidad (portal)

Dónde se explica: [10](../10-Contrato-privacidad-y-politicas-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gymId}/legal-documents/` | ADM-311, BE-306 | Aviso de privacidad, contrato con anexo y políticas de la sucursal (D-57) |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gymId}/legal-documents/` | ADM-311 | Agregar una política o reglamento |
| 🟡 propuesta | `PUT` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/draft/` | ADM-311 | Guardar el borrador (uno por documento; se crea si no existe) |
| 🟡 propuesta | `DELETE` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/draft/` | ADM-311 | Descartar el borrador |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/draft/file/` | ADM-311, BE-306 | Subir el PDF del borrador (owner; superadmin como asistencia) |
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/files/{fileId}/` | ADM-311 | Descargar un PDF de un borrador o una versión (con token, sin URL pública) |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/publish/` | ADM-311, BE-306 | Publicar el borrador como versión nueva (solo owner, con motivo) |

### Personal e invitaciones

Dónde se explica: [11](../11-Personal-invitaciones-y-accesos-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/team/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Personal de la organización, sucursales administrables y límites; solo owner |
| 🟡 propuesta | `POST` | `/api/staff/team/invitations/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Invitar por correo, reservar cupo durante 3 días; un rol y una sucursal por identidad |
| 🟡 propuesta | `PATCH` | `/api/staff/team/{staff_id}/access/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Reemplazar rol y única sucursal; no transferir propiedad |
| 🟡 propuesta | `POST` | `/api/staff/team/{staff_id}/resend/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: resend |
| 🟡 propuesta | `POST` | `/api/staff/team/{staff_id}/cancel/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: cancel |
| 🟡 propuesta | `POST` | `/api/staff/team/{staff_id}/deactivate/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: deactivate |
| 🟡 propuesta | `POST` | `/api/staff/team/{staff_id}/reinvite/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: reinvite |
| 🟡 propuesta | `GET` | `/api/staff-invitations/{token}/` | ADM-701 | Vista previa mínima de una invitación; no concede permisos |
| 🟡 propuesta | `POST` | `/api/staff-invitations/{token}/accept/` | ADM-701 | Aceptación autenticada; verificar correo Clerk, vigencia, organización, asignación única y cupo en transacción |

### Marca del portal

Dónde se explica: [16](../16-Tema-paleta-y-personalizacion-del-portal-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/brand/` | ADM-711 | Colores de marca del portal de la organización (docs/16) |
| 🟡 propuesta | `PUT` | `/api/staff/brand/` | ADM-711 | Guardar los colores de marca (solo owner) |

### GymPartner: gimnasios, inscripción y acceso

Dónde se explica: [14 §13](../14-Modo-demo-local-sin-Clerk-v1.md), [18 §8](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/gyms/` | APP-101 | Gimnasios disponibles para el socio, con su membresía si la tiene (GymPartner) |
| 🟢 existe | `GET` | `/api/gyms/{gymId}/` | APP-101 | Detalle del gimnasio para el socio (planes, cuotas y membresía) |
| 🟢 existe | `POST` | `/api/gyms/{gymId}/enroll/` | APP-106 | Inicia la inscripción y devuelve la liga de pago (Stripe Checkout en modo setup) |
| 🟢 existe | `POST` | `/api/gyms/{gymId}/enroll/finish/` | APP-106, APP-108 | Al volver del pago, cobra y crea la membresía (queda por validar en mostrador) |
| 🟢 existe | `GET` | `/api/me/memberships/` | APP-201, APP-202 | Mis membresías y si puedo entrar ahora (regla de acceso, docs/06 §11) |
| 🟡 propuesta | `GET` | `/api/gyms/{gymId}/legal-documents/` | APP-105 | Contrato y aviso de privacidad vigentes, para leerlos antes de aceptar (GymPartner) |
| 🟡 propuesta | `POST` | `/api/plans/{planId}/quote/` | APP-102 | Desglose de lo que se paga hoy y de los siguientes cobros con fecha (docs/06 §16, docs/18 GP-UX-02) |
| 🟢 existe | `POST` | `/api/access/qr/` | APP-204 | Código QR de acceso de vida corta |

### GymPartner: pagos y tarjeta (bandera `NEXT_PUBLIC_GP_PAYMENT_RECOVERY`)

Dónde se explica: [18 §9](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/me/memberships/{memberId}/pending-charges/` | APP-201, APP-304 | Saldo que bloquea el acceso y que el socio puede pagar ahora (APP-304, docs/18 §9) |
| 🟡 propuesta | `POST` | `/api/me/memberships/{memberId}/pay/` | APP-304 | Liga de pago del saldo pendiente (Stripe Checkout en modo payment) |
| 🟡 propuesta | `POST` | `/api/me/memberships/{memberId}/pay/finish/` | APP-304 | Al volver del pago, aplica el cobro y devuelve la membresía con su acceso actualizado |
| 🟡 propuesta | `POST` | `/api/me/payment-method/` | APP-303 | Liga para guardar una tarjeta nueva (Stripe Checkout en modo setup, APP-303) |
| 🟡 propuesta | `POST` | `/api/me/payment-method/finish/` | APP-303 | Al volver de Stripe, confirma la tarjeta guardada |

### GymPartner: clases y reservas (bandera `NEXT_PUBLIC_GP_CLASS_BOOKING`)

Dónde se explica: [18 §14](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/gyms/{gymId}/sessions/` | APP-601, APP-603 | Clases de la sucursal para reservar (APP-601), en un rango de fechas |
| 🟡 propuesta | `POST` | `/api/sessions/{sessionId}/reservations/` | APP-602 | Reservar un lugar en la clase (APP-602) |
| 🟡 propuesta | `DELETE` | `/api/sessions/{sessionId}/reservations/` | APP-602 | Cancelar mi reserva; libera el lugar (APP-602) |

### GymPartner: invitados

Dónde se explica: [09](../09-Planes-cobros-e-invitados-v1.2.md), [18 §9](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/me/guest-passes/` | ADM-301, APP-INVITADOS | Pases reservados; autorización independiente del saldo posterior del titular |
| 🟡 propuesta | `POST` | `/api/me/guest-passes/` | ADM-301, APP-INVITADOS | Reservar cupo atómicamente antes de registrar y validar invitado |
| 🟡 propuesta | `POST` | `/api/me/guest-passes/{passId}/qr/` | ADM-301, APP-INVITADOS | QR de pase autorizado y no consumido; no requiere saldo positivo del titular |

## Existen en Django pero no están en el OpenAPI

Los usa el portal hoy (`docs/07` §2). Falta describirlos en el contrato.

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/api/staff/gyms/{id}/members/` | Socios de la sucursal (`?verification=pending` para la cola) |
| `GET` | `/api/staff/members/{id}/` | Ficha del socio. Debe agregar `first_name`, `last_name` y `birth_date` (docs/19). |
| `POST` | `/api/staff/members/{id}/documents/` | Subir INE, pasaporte o fotografía (multipart) |
| `GET` | `/api/staff/members/{id}/documents/{docId}/file/` | Ver el documento, con token |
| `POST` | `/api/staff/members/{id}/verify/` | Validar identidad |
| `POST` | `/api/staff/members/{id}/reject/` | Rechazar identidad con motivo (gerente o propietario) |

## Pedidos en `docs/06` §16 que aún no tienen contrato

Faltan diseñarlos en el OpenAPI antes de implementarlos:

- **GymPartner:**
  - `GET /me/onboarding` (APP-108).
  - `GET/POST /me/devices` (APP-205).
  - `GET /subscriptions/{id}/charges` (APP-302).
  - `POST /subscriptions/{id}/extend` (APP-305).
  - Baja, revocación y reactivación (APP-401 a 404).
  - Aviso de clase cancelada (APP-604).
- **Portal:**
  - CRUD de `charge-concepts`, `refund-cases`, `access-areas`, `access-points`, `closures`, `rooms`, `activities` y `session-series`.
  - `staff/subscriptions/{id}`: `cancel-finish`, `rescind`, `reconnect` y `refund`.
  - `staff/assisted-enrollment/*` (inscripción en mostrador).
  - `staff/access/remote-open`, `manual-entry` y `live`.
  - `staff/payments` y `staff/billing/*`.

## Notas para quien implemente

- **Errores:** formato uniforme `{ "code", "message", "detail" }` (esquema `Error`). Excepciones heredadas: la inscripción de GymPartner (`enroll/`) responde 400 como objeto campo → mensaje y 409/402 con `{detail}`, a migrar.
- **Reglas en el servidor:** el front no calcula reglas de negocio que decide el servidor. Por ejemplo, ventanas de reserva, cupo, cotización y fechas de cobro, permisos por rol y si un invitado puede reservar. El servidor las devuelve ya resueltas (`can_book`, `note`, `can_invite`, `reason`…).
- **Banderas:** los endpoints de pagos del socio y de clases se pueden publicar en cuanto existan; el front los muestra al encender su bandera (`lib/features.ts`).
- **Para probar sin backend:** `npm run dev:demo` levanta todas las pantallas con estos contratos simulados (docs/14).
