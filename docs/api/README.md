# Contratos de la API — índice para backend

Fecha: 14 de diciembre de 2026. Generado desde `docs/api/openapi.yaml`.

**El contrato es `openapi.yaml`.** Este índice solo resume qué falta, dónde se explica cada endpoint y su estado. Si algo no coincide, manda el OpenAPI. Los JSON de ejemplo de cada endpoint están en `mocks/fixtures/`, y `npm test` comprueba que cumplan el contrato.

## Estados

| Estado | Significa | Cuántos |
|---|---|---|
| 🟡 `propuesta` | Diseñado desde el front; **falta implementarlo en Django**. | 3 |
| 🟠 `cambiar` | Ya existe, pero el contrato agrega o cambia campos. | 0 |
| 🟢 `existe` | Implementado en Django. Mantenerlo compatible. | 119 |

**Verificación del 14 de diciembre de 2026.** Se corrió la suite del backend (477 pruebas) grabando cada respuesta real de `/api/` (836) y se validó contra el esquema de su operación: todas cumplen y todos los códigos de éxito están documentados. Las 3 `propuesta` que quedan son `billing-policies`, obsoletas por D-56: no se implementan.

## Endpoints por tema

### Sesión y perfil

Dónde se explica: [08](../08-Flujo-contract-first.md), [03](../03-Validacion-UI-UX.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/me/` | BE-002, BE-102 | Usuario autenticado, su rol de staff y el paquete de su organización |

### Sucursales y guía de configuración

Dónde se explica: [05](../05-Backlog-portal-gymadmin.md), [13](../13-Clases-reservas-y-sucursales-v1.md) (D-64).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/gyms/` | ADM-001, BE-104 | Sucursales que el staff puede administrar, con conteos |
| 🟢 existe | `POST` | `/api/staff/gyms/` | BE-103 | Crear una sucursal (nace en borrador) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/setup/` | BE-104, ADM-301, ADM-303, ADM-306 | Guía de configuración inicial de una sucursal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gym_id}/setup/{step}/skip/` | BE-104 | Omitir un paso que lo permite (por ahora solo `payments`) |
| 🟢 existe | `POST` | `/api/staff/gyms/{gym_id}/activate/` | BE-104 | Activar la sucursal (pasa de borrador a activa) |

### Planes, políticas y calendario de cobro

Dónde se explica: [09](../09-Planes-cobros-e-invitados-v1.2.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟡 propuesta | `GET` | `/api/staff/gyms/{gym_id}/billing-policies/` | BE-303, ADM-303 | Políticas de cobro de la sucursal |
| 🟡 propuesta | `POST` | `/api/staff/gyms/{gym_id}/billing-policies/` | BE-303, ADM-303 | Crear una política de cobro (solo owner) |
| 🟡 propuesta | `PUT` | `/api/staff/gyms/{gym_id}/billing-policies/{policy_id}/` | BE-303, ADM-303 | Guardar una nueva versión de la política (solo owner) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/plans/` | ADM-301, APP-INVITADOS | Planes de la sucursal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/plans/` | ADM-301, APP-INVITADOS | Crear plan con snapshot de cobros |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/plans/{planId}/` | ADM-301, APP-INVITADOS | Editar solo si no tiene socios inscritos; 409 si ya tiene |
| 🟢 existe | `PATCH` | `/api/staff/gyms/{gymId}/plans/{planId}/offering/` | ADM-301, APP-INVITADOS | Poner en venta o dejar de ofrecer, sin cambiar derechos existentes |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/plans/{planId}/price-changes/` | ADM-301, BE-302 | Programar un cambio de precio del plan (D-56) |
| 🟢 existe | `DELETE` | `/api/staff/gyms/{gymId}/plans/{planId}/price-changes/{changeId}/` | ADM-301, BE-302 | Cancelar un cambio de precio que aún no se aplica |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/billing-calendar/` | ADM-303, BE-303 | Calendario de cobro de la sucursal (D-56) |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/billing-calendar/` | ADM-303, BE-303 | Guardar el calendario de cobro (solo owner); aplica desde el siguiente ciclo |

### Estado de pagos por socio (portal)

Dónde se explica: [05](../05-Backlog-portal-gymadmin.md) ADM-001.

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/member-payment-statuses/` | ADM-001 | Estado de pago por socio, sin importes ni movimientos financieros |

### Socios y primera visita (portal)

Dónde se explica: [19](../19-Primera-visita-validacion-de-identidad-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `PATCH` | `/api/staff/members/{memberId}/` | ADM-201 | Confirmar o corregir los datos personales del socio en la primera visita (docs/19) |

### Clases: tiempos de reserva (portal)

Dónde se explica: [13](../13-Clases-reservas-y-sucursales-v1.md) §5.

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/class-settings/` | ADM-406, BE-705 | Tiempos de reserva de clases de la sucursal (D-64) |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/class-settings/` | ADM-406, BE-705 | Guardar los tiempos de reserva (solo owner); aplica a reservas nuevas |

### Contrato y privacidad (portal)

Dónde se explica: [10](../10-Contrato-privacidad-y-politicas-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/legal-documents/` | ADM-311, BE-306 | Aviso de privacidad, contrato con anexo y políticas de la sucursal (D-57) |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/legal-documents/` | ADM-311 | Agregar una política o reglamento |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/draft/` | ADM-311 | Guardar el borrador (uno por documento; se crea si no existe) |
| 🟢 existe | `DELETE` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/draft/` | ADM-311 | Descartar el borrador |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/draft/file/` | ADM-311, BE-306 | Subir el PDF del borrador (owner; superadmin como asistencia) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/files/{fileId}/` | ADM-311 | Descargar un PDF de un borrador o una versión (con token, sin URL pública) |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/legal-documents/{docId}/publish/` | ADM-311, BE-306 | Publicar el borrador como versión nueva (solo owner, con motivo) |

### Personal e invitaciones

Dónde se explica: [11](../11-Personal-invitaciones-y-accesos-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/team/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Personal de la organización, sucursales administrables y límites; solo owner |
| 🟢 existe | `POST` | `/api/staff/team/invitations/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Invitar por correo, reservar cupo durante 3 días; un rol y una sucursal por identidad |
| 🟢 existe | `PATCH` | `/api/staff/team/{staff_id}/access/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Reemplazar rol y única sucursal; no transferir propiedad |
| 🟢 existe | `POST` | `/api/staff/team/{staff_id}/resend/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: resend |
| 🟢 existe | `POST` | `/api/staff/team/{staff_id}/cancel/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: cancel |
| 🟢 existe | `POST` | `/api/staff/team/{staff_id}/deactivate/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: deactivate |
| 🟢 existe | `POST` | `/api/staff/team/{staff_id}/reinvite/` | ADM-701, ADM-702, BE-005, BE-007, BE-008 | Acción auditada de personal: reinvite |
| 🟢 existe | `GET` | `/api/staff-invitations/{token}/` | ADM-701 | Vista previa mínima de una invitación; no concede permisos |
| 🟢 existe | `POST` | `/api/staff-invitations/{token}/accept/` | ADM-701 | Aceptación autenticada; verificar correo Clerk, vigencia, organización, asignación única y cupo en transacción |

### Marca del portal

Dónde se explica: [16](../16-Tema-paleta-y-personalizacion-del-portal-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/staff/brand/` | ADM-711 | Colores de marca del portal de la organización (docs/16) |
| 🟢 existe | `PUT` | `/api/staff/brand/` | ADM-711 | Guardar los colores de marca (solo owner) |

### GymPartner: gimnasios, inscripción y acceso

Dónde se explica: [14 §13](../14-Modo-demo-local-sin-Clerk-v1.md), [18 §8](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/gyms/` | APP-101 | Gimnasios disponibles para el socio, con su membresía si la tiene (GymPartner) |
| 🟢 existe | `GET` | `/api/gyms/{gymId}/` | APP-101 | Detalle del gimnasio para el socio (planes, cuotas y membresía) |
| 🟢 existe | `POST` | `/api/gyms/{gymId}/enroll/` | APP-106 | Inicia la inscripción y devuelve la liga de pago (Stripe Checkout en modo setup) |
| 🟢 existe | `POST` | `/api/gyms/{gymId}/enroll/finish/` | APP-106, APP-108 | Al volver del pago, cobra y crea la membresía (queda por validar en mostrador) |
| 🟢 existe | `GET` | `/api/me/memberships/` | APP-201, APP-202 | Mis membresías y si puedo entrar ahora (regla de acceso, docs/06 §11) |
| 🟢 existe | `GET` | `/api/gyms/{gymId}/legal-documents/` | APP-105 | Contrato y aviso de privacidad vigentes, para leerlos antes de aceptar (GymPartner) |
| 🟢 existe | `POST` | `/api/plans/{planId}/quote/` | APP-102 | Desglose de lo que se paga hoy y de los siguientes cobros con fecha (docs/06 §16, docs/18 GP-UX-02) |
| 🟢 existe | `POST` | `/api/access/qr/` | APP-204 | Código QR de acceso de vida corta |

### GymPartner: pagos y tarjeta (bandera `NEXT_PUBLIC_GP_PAYMENT_RECOVERY`)

Dónde se explica: [18 §9](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/me/memberships/{memberId}/pending-charges/` | APP-201, APP-304 | Saldo que bloquea el acceso y que el socio puede pagar ahora (APP-304, docs/18 §9) |
| 🟢 existe | `POST` | `/api/me/memberships/{memberId}/pay/` | APP-304 | Liga de pago del saldo pendiente (Stripe Checkout en modo payment) |
| 🟢 existe | `POST` | `/api/me/memberships/{memberId}/pay/finish/` | APP-304 | Al volver del pago, aplica el cobro y devuelve la membresía con su acceso actualizado |
| 🟢 existe | `POST` | `/api/me/payment-method/` | APP-303 | Liga para guardar una tarjeta nueva (Stripe Checkout en modo setup, APP-303) |
| 🟢 existe | `POST` | `/api/me/payment-method/finish/` | APP-303 | Al volver de Stripe, confirma la tarjeta guardada |

### GymPartner: clases y reservas (bandera `NEXT_PUBLIC_GP_CLASS_BOOKING`)

Dónde se explica: [18 §14](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/gyms/{gymId}/sessions/` | APP-601, APP-603 | Clases de la sucursal para reservar (APP-601), en un rango de fechas |
| 🟢 existe | `POST` | `/api/sessions/{sessionId}/reservations/` | APP-602 | Reservar un lugar en la clase (APP-602) |
| 🟢 existe | `DELETE` | `/api/sessions/{sessionId}/reservations/` | APP-602 | Cancelar mi reserva; libera el lugar (APP-602) |

### GymPartner: invitados

Dónde se explica: [09](../09-Planes-cobros-e-invitados-v1.2.md), [18 §9](../18-Revision-UI-UX-GymPartner-Bellwort-v1.md).

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `GET` | `/api/me/guest-passes/` | ADM-301, APP-INVITADOS | Pases reservados; autorización independiente del saldo posterior del titular |
| 🟢 existe | `POST` | `/api/me/guest-passes/` | ADM-301, APP-INVITADOS | Reservar cupo atómicamente antes de registrar y validar invitado |
| 🟢 existe | `POST` | `/api/me/guest-passes/{passId}/qr/` | ADM-301, APP-INVITADOS | QR de pase autorizado y no consumido; no requiere saldo positivo del titular |

## Resto del contrato

Endpoints que no aparecen en los temas de arriba (personal del gimnasio, cobranza, accesos, clases, catálogos y consola). Detalle en `openapi.yaml`.

| Estado | Método | Ruta | Historias | Qué hace |
|---|---|---|---|---|
| 🟢 existe | `POST` | `/api/access/validate/` | BE-603, BE-604, BE-606 | El lector valida un QR y registra el check-in |
| 🟢 existe | `GET` | `/api/me/clerk/` |  | Datos crudos del usuario en Clerk (solo depuración) |
| 🟢 existe | `GET` | `/api/me/memberships/{memberId}/charges/` | APP-302, BE-403, BE-404 | Historial de cargos y pagos del socio (APP-302) |
| 🟢 existe | `GET` | `/api/me/memberships/{member_id}/extend/` | BE-310 | Oferta de días extra de un plan de pago único vencido |
| 🟢 existe | `POST` | `/api/me/memberships/{member_id}/extend/` | BE-310 | Comprar días extra; devuelve la URL de Checkout de Stripe |
| 🟢 existe | `GET` | `/api/me/memberships/{member_id}/legal-pending/` |  | Contrato y aviso vigentes que el socio aún no acepta |
| 🟢 existe | `POST` | `/api/me/memberships/{member_id}/legal-pending/` |  | Registrar la reaceptación de las versiones vigentes |
| 🟢 existe | `GET` | `/api/me/onboarding/` | BE-206, APP-108 | Checklist del alta del socio, una entrada por sucursal |
| 🟢 existe | `GET` | `/api/platform/devices/` | BE-609, ADM-802 | Dispositivos (lectores y gateways) de todas las organizaciones |
| 🟢 existe | `POST` | `/api/platform/devices/` | BE-609, ADM-802 | Dar de alta un dispositivo; devuelve su API key una sola vez |
| 🟢 existe | `POST` | `/api/platform/devices/{deviceId}/{action}/` | BE-609, ADM-802 | Revocar un dispositivo o rotar su API key |
| 🟢 existe | `GET` | `/api/platform/tenants/` | BE-107, ADM-801 | Organizaciones de la plataforma (consola del superadmin) |
| 🟢 existe | `POST` | `/api/platform/tenants/` | BE-107, ADM-801 | Dar de alta una organización e invitar a su owner |
| 🟢 existe | `PUT` | `/api/platform/tenants/{tenantId}/` | BE-107, ADM-801 | Editar nombre, límite de sucursales, estado, slug o dominio de una organización |
| 🟢 existe | `GET` | `/api/public/brand/` | BE-105 | Marca de la cadena por dominio o slug, sin autenticar |
| 🟢 existe | `GET` | `/api/public/brand/logo/` |  | Logo de la cadena por dominio o slug, sin autenticar |
| 🟢 existe | `GET` | `/api/staff/audit/` | BE-007, ADM-702 | Bitácora de la organización (solo owner) |
| 🟢 existe | `DELETE` | `/api/staff/brand/logo/` |  | Quitar el logo |
| 🟢 existe | `GET` | `/api/staff/brand/logo/` |  | Estado del logo de la organización |
| 🟢 existe | `PUT` | `/api/staff/brand/logo/` |  | Subir o reemplazar el logo |
| 🟢 existe | `POST` | `/api/staff/charges/{charge_id}/refund/` | BE-507, ADM-107 | Reembolsar un cargo pagado según un caso de reembolso |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/access-areas/` | BE-601 | Áreas de acceso de la sucursal con su horario por día |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/access-areas/` | BE-601 | Crear un área de acceso |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/access-areas/{areaId}/` | BE-601 | Reemplazar un área de acceso (horario y planes) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/activities/` | BE-701 | Actividades de la sucursal, ordenadas por nombre |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/activities/` | BE-701 | Crear una actividad |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/activities/{activityId}/` | BE-701 | Reemplazar una actividad |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/closures/` | BE-602 | Cierres programados de la sucursal, del más reciente al más antiguo |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/closures/` | BE-602 | Programar un cierre de un área o de toda la sucursal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/closures/{closureId}/cancel/` | BE-602 | Cancelar un cierre programado |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/members/` | ADM-201 | Socios de una sucursal con su estado de validación de identidad |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/rooms/` | BE-701 | Salones de la sucursal, ordenados por nombre |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/rooms/` | BE-701 | Crear un salón |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gymId}/rooms/{roomId}/` | BE-701 | Reemplazar un salón |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/sessions/` | BE-702 | Clases programadas de la sucursal en un rango de fechas |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/sessions/` | BE-702 | Programar una clase o una serie semanal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gymId}/sessions/{sessionId}/cancel/` | BE-702 | Cancelar una clase o esta y las siguientes de su serie |
| 🟢 existe | `GET` | `/api/staff/gyms/{gymId}/sessions/{sessionId}/reservations/` | BE-703 | Socios con reserva confirmada en una clase |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/billing/export/` | BE-802, ADM-504 | Pagos del mes con folio, base e IVA (factura global y CFDI) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/billing/risk/` | BE-801, ADM-502 | Socios en gracia o suspendidos por falta de pago |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/charge-concepts/` | BE-301, ADM-302 | Conceptos de cobro suelto de la sucursal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gym_id}/charge-concepts/` | BE-301, ADM-302 | Crear un concepto de cobro (solo owner) |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gym_id}/charge-concepts/{id}/` | BE-301, ADM-302 | Reemplazar un concepto de cobro (solo owner) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/check-ins/` | ADM-109, ADM-205, BE-606 | Bitácora de accesos de la sucursal (D-63) |
| 🟢 existe | `POST` | `/api/staff/gyms/{gym_id}/manual-entries/` | ADM-207, BE-608 | Registrar una entrada manual (RN-49) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/payments/` | BE-801, ADM-501 | Cobros de la sucursal en un periodo, con folio y datos de Stripe |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/reason-codes/` | BE-108, ADM-308 | Catálogo de motivos de la sucursal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gym_id}/reason-codes/` | BE-108, ADM-308 | Crear un motivo (solo owner) |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gym_id}/reason-codes/{id}/` | BE-108, ADM-308 | Reemplazar un motivo (solo owner) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/refund-cases/` | BE-305, ADM-305 | Casos de reembolso de la sucursal |
| 🟢 existe | `POST` | `/api/staff/gyms/{gym_id}/refund-cases/` | BE-305, ADM-305 | Crear un caso de reembolso (solo owner) |
| 🟢 existe | `PUT` | `/api/staff/gyms/{gym_id}/refund-cases/{id}/` | BE-305, ADM-305 | Reemplazar un caso de reembolso (solo owner) |
| 🟢 existe | `GET` | `/api/staff/gyms/{gym_id}/reports/` | BE-803, ADM-601 | Accesos, rechazos, altas e ingresos por día |
| 🟢 existe | `GET` | `/api/staff/members/{memberId}/` | ADM-201 | Detalle del socio para el staff (datos personales, estado de verificación y documentos) |
| 🟢 existe | `POST` | `/api/staff/members/{memberId}/documents/` | ADM-201 | Subir foto o identificación del socio (multipart) |
| 🟢 existe | `GET` | `/api/staff/members/{memberId}/documents/{documentId}/file/` | ADM-201 | Descargar el archivo de un documento del socio |
| 🟢 existe | `GET` | `/api/staff/members/{memberId}/profile/` | BE-510, ADM-101 | Ficha del socio para el staff (suscripción, cargos, visitas, contrato, invitados) |
| 🟢 existe | `POST` | `/api/staff/members/{memberId}/reject/` | ADM-201 | Rechazar la identidad del socio (solo gerente u owner) |
| 🟢 existe | `POST` | `/api/staff/members/{memberId}/rescind/` | BE-505, ADM-105 | Rescindir la membresía con motivo |
| 🟢 existe | `POST` | `/api/staff/members/{memberId}/restore/` | BE-505 | Levantar una suspensión administrativa, con motivo |
| 🟢 existe | `POST` | `/api/staff/members/{memberId}/suspend/` | BE-505 | Suspender la membresía administrativamente, con motivo |
| 🟢 existe | `POST` | `/api/staff/members/{memberId}/verify/` | ADM-201 | Validar la identidad del socio |
| 🟢 existe | `GET` | `/api/staff/tenant/stripe/` |  | Estado de la conexión con Stripe de la organización (solo owner) |
| 🟢 existe | `PUT` | `/api/staff/tenant/stripe/` |  | Guardar la llave secreta de Stripe y crear el webhook (solo owner) |

## Pedidos en `docs/06` §16 que aún no tienen contrato

- **Un solo dispositivo activo** (`/me/devices`, APP-205, RN-44): regla aprobada; falta diseñar cómo se identifica el teléfono y el código por correo.
- **Baja, revocación y reactivación** (APP-401 a 404, ADM-103, ADM-106): bloqueadas por el conflicto de RN-28 con el anexo y por los casos de reembolso del cliente.
- **Aviso de clase cancelada** (APP-604): depende de T6 (notificaciones).
- **Alta asistida en mostrador** (`staff/assisted-enrollment/*`, ADM-201): falta la prueba con Clerk (T2).
- **Apertura remota y accesos en vivo** (`staff/access/remote-open`, `live`): dependen del gateway (T5). La entrada manual y la bitácora ya existen (`manual-entries/`, `check-ins/`).
- **Venta de pase de día y tarjetas MIFARE** (ADM-208, APP-702): P2, depende del lector.

## Notas para quien implemente

- **Errores:** formato uniforme `{ "code", "message", "detail" }` (esquema `Error`), también en la inscripción de GymPartner (`enroll/`): el backend convierte todos los errores a este formato.
- **Reglas en el servidor:** el front no calcula reglas de negocio que decide el servidor. Por ejemplo, ventanas de reserva, cupo, cotización y fechas de cobro, permisos por rol y si un invitado puede reservar. El servidor las devuelve ya resueltas (`can_book`, `note`, `can_invite`, `reason`…).
- **Banderas:** los endpoints de pagos del socio y de clases se pueden publicar en cuanto existan; el front los muestra al encender su bandera (`lib/features.ts`).
- **Para probar sin backend:** `npm run dev:demo` levanta todas las pantallas con estos contratos simulados (docs/14).
