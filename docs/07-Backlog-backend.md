# Backlog — backend (Django, `axessa_gym`)

**Base:** `00-Documento-maestro-reglas-de-negocio.md` v1.1 · `06-Contexto-backend-v1.1.md` · **Fecha:** 21 de noviembre de 2026
**Reemplaza a:** `axessa_gym/TASKS.md` como lista de trabajo. TASKS.md conserva fases de antes de la v1.1 (ver §1).
**Contrato de la API:** los endpoints diseñados desde el front están en `docs/api/openapi.yaml` (flujo en `08-Flujo-contract-first.md`). Implementa contra ese contrato; si necesitas otro formato, cámbialo primero ahí.
**Relación con el front:** cada historia indica qué pantalla la espera (`APP-xxx` en `04-Backlog-app-gympartner.md`, `ADM-xxx` en `05-Backlog-portal-gymadmin.md`).

## Cómo leer este backlog

| Prioridad | Significado |
|---|---|
| **P0** | Necesario para abrir Bellwort |
| **P1** | Poco después de abrir |
| **P2** | Después; opcional para Bellwort |
| **—** | Pendiente de decisión: no implementar todavía |

| Estado | Significado |
|---|---|
| **Existe** | El front ya lo consume; mantenerlo compatible |
| **Cambiar** | Existe, pero debe ajustarse a la v1.1 |
| **Nuevo** | No existe |
| **⏳ Decisión** | Bloqueado por una decisión técnica o de producto |
| **⚠️ Cliente** | Se programa configurable; lo que capture Bellwort depende de las respuestas del cliente |

Reglas transversales (detalle en `06-Contexto-backend-v1.1.md` §1):

- Toda la lógica vive en el backend; el front no calcula montos ni decide acceso.
- Lo que depende del cliente se programa como configuración.
- Toda acción sensible pide motivo y va a auditoría.
- Pagos y check-ins nunca se borran.
- Fechas en la zona de la sucursal (`America/Mexico_City`), guardadas en UTC.
- Todas las tareas programadas y los webhooks son idempotentes.

---

## 1. Correcciones a `TASKS.md`

| TASKS.md dice | Se reemplaza por | Historia |
|---|---|---|
| JWT propio del staff (simplejwt) | Clerk para todos, también el staff (D-02) | BE-001 |
| Keys de Stripe por tenant cifradas con Fernet y webhook por tenant | **Pendiente de decisión** (D-51). Mientras tanto se conserva la integración actual (`staff/tenant/stripe/`) | BE-408 |
| Pases Visita, Semana y Quincena | Plan por visitas (10 en 10 días) + día extra + pase de invitado. El pase de día con MIFARE queda opcional | BE-508, BE-207, BE-609 |
| `billing_day` único | Ventana de cobro (Bellwort: día 1 al 5) con reintentos | BE-401 |
| Suscripción con 3 estados | 8 estados + reconexión, rescisión, revocación y renovación | BE-501 a BE-506 |
| Alta de gyms solo por el superadmin | El owner crea sucursales dentro del límite de su paquete | BE-103 |
| Horario único por gym (`GymHours`) | Horario por **área de acceso**, con 24/7 explícito | BE-104, BE-601 |
| No contempla | Conceptos de cobro, cupo por plan, cierres, clases y reservas, paquete del tenant, personal, consola | Varias |

---

## 2. Endpoints que ya existen (mantener compatibles)

Los consume el front hoy. Cualquier cambio debe acordarse antes:

- `GET /api/me/` (con `staff: { role, gyms }`)
- `GET /api/gyms/`, `GET /api/gyms/{id}/`
- `POST /api/gyms/{id}/enroll/`, `POST /api/gyms/{id}/enroll/finish/`
- `GET /api/me/memberships/`, `POST /api/access/qr/`
- `GET /api/staff/gyms/`, `GET /api/staff/gyms/{id}/members/`
- `GET /api/staff/members/{id}/`, `POST .../verify/`, `POST .../reject/`, `POST .../documents/`, `GET .../documents/{id}/file/`

---

## E0. Base, seguridad y plataforma

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-001 | **Clerk para todos los usuarios.** Validar el JWT contra el JWKS en cada petición, crear o enlazar el `User` por `clerk_user_id`. Eliminar simplejwt. Roles y permisos en la base propia. | D-02, D-03 | P0 | Todo | Cambiar |
| BE-002 | **Paquete en `/api/me/`.** Contrato listo en `openapi.yaml` (`TenantCapabilities`). Agregar `tenant` con `gym_limit`, `gym_count`, `gym_management_mode` (`single`/`multi`), `primary_gym_id` y `can_create_gym`, calculados en servidor. No romper el formato actual. | 03-Validación | P0 | Paquete de un gimnasio (ya implementado, espera estos datos) | Nuevo |
| BE-003 | **Portales por subdominio** (`app.`, `admin.`, `console.`): orígenes permitidos y CORS. El subdominio nunca concede un rol: cada operación valida identidad, organización, rol y sucursal. | 03-Validación | P0 | Login y portales | Nuevo |
| BE-004 | **Formato uniforme de errores** `{ code, message, detail }` con los códigos de la regla de acceso y `PLAN_FULL`, `CLASS_FULL`, `HAS_PENDING_CHARGES`, `OUTSIDE_RECONNECTION_WINDOW`, `REVOCATION_EXPIRED`, `SERVICE_ALREADY_USED`, `GYM_LIMIT_REACHED`. | 06 §16 | P0 | Todo | Nuevo |
| BE-005 | **Matriz de permisos por acción** igual a `lib/staff.ts`: precios solo owner, rescindir manager u owner, apertura remota recepción/manager/owner, programar clases manager u owner, anular cargos solo owner, reembolso según el rol del caso. | RN-01, RN-16, RN-30, RN-65 | P0 | ADM-002 | Nuevo |
| BE-006 | **Permiso explícito para ver identificaciones y fotos.** El superadmin no las ve por omisión. Registrar cada consulta en auditoría. | 03-Validación | P0 | Ficha del socio | Cambiar |
| BE-007 | **Auditoría** de solo inserción para acciones sensibles (quién, cuándo, qué, motivo, sucursal) y `GET /api/staff/audit/` con filtros. | RN-02 | P0 registro / P1 consulta | ADM-702 | Nuevo |
| BE-008 | **Pruebas de aislamiento**: una organización no ve datos de otra; el staff solo ve sus sucursales. | RN-03 | P0 | — | Nuevo |

## E1. Organización, sucursales y personal

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-101 | **Jerarquía** Organización → Sucursal → Área de acceso → Punto de acceso, más Área de eventos (salón). Migración desde Tenant/Gym. | D-04, D-48 | P0 | Todo | Cambiar |
| BE-102 | **Paquete de la organización**: límite de sucursales, modo y módulos habilitados. Discrepancias explícitas (paquete single con más de un gym), sin elegir uno al azar ni borrar datos. | 03-Validación | P0 | Paquete de un gimnasio | Nuevo |
| BE-103 | **`POST /api/staff/gyms/`**: el owner crea una sucursal dentro de su límite. Organización resuelta en servidor, validación concurrente del límite, idempotencia (no duplicar si se repite) y errores por campo. | 03-Validación | P0 | Crear sucursal (contrato listo: `GymCreate`, 201 `StaffGym`, 400 `VALIDATION_ERROR`, 409 `GYM_LIMIT_REACHED`, header `Idempotency-Key`) | Nuevo |
| BE-104 | **Guía de configuración inicial**: contrato listo en `openapi.yaml` (`GymSetup`: `GET .../setup/`, `POST .../setup/{step}/skip/`, `POST .../activate/`). El servidor calcula el estado de cada paso y si se puede activar (D-52). Obligatorios: `general`, `billing_policies`, `charge_concepts`, `plans`, `contract`, `payments` (omitible); `schedule` y `staff` son recomendados (`required: false`). **`GET/PATCH /api/staff/gyms/{id}/`**: datos administrativos (dirección, contacto), horarios con **24/7 explícito** (booleano, no `00:00–23:59`) y horario nocturno, y **estado de configuración** (qué falta para operar). Creación atómica: no dejar una sucursal a medias si falla un horario. | 03-Validación | P0 | Ficha de configuración de sucursal | Nuevo |
| BE-105 | **Branding público por cadena** (nombre y logo) resuelto por dominio o slug, sin dar permisos. | 03-Validación | P1 | Login y encabezados | Nuevo |
| BE-106 | **Personal**: invitar por correo (Clerk), asignar rol y sucursales, desactivar. Definir si hay varios owners por organización. | RN-03 | P0 | ADM-701 | Nuevo |
| BE-107 | **Consola del superadmin**: organizaciones, invitación del owner, paquete y módulos, estado del servicio. | — | P1 | ADM-801 | Nuevo |
| BE-108 | **Catálogos de motivos**: rechazo de identidad, rescisión (anexo), apertura remota y entrada manual. | RN-16, RN-65 | P1 | ADM-308 | Nuevo |

## E2. Alta, contrato e identidad

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-201 | **Alta asistida**: código al correo dictado por el cliente, datos, aceptación del aviso de privacidad **antes** de la captura, captura de identificación, elección de plan y checkout. Estado del pago consultable en vivo por recepción. | 3.1, RN-04 | P0 | ADM-201 | Nuevo (⏳ T2: prueba con Clerk) |
| BE-202 | **Checkout único** para los dos canales: por socio, caduca a las 24 h, aparta el cupo. Reemplaza el flujo actual de `enroll` sin romperlo de golpe. | RN-05, RN-67 | P0 | APP-106 | Cambiar |
| BE-203 | **Contrato y anexo versionados**: `GET /api/contracts/current/`, `ContractVersion`, `Consent` (versión, fecha, IP, canal, staff). | RN-06, RN-10 | P0 | APP-105 | Nuevo |
| BE-204 | **Identidad**: ampliar el catálogo a **pasaporte y otra identificación oficial**, además de INE. Mantener verify/reject. | RN-11 a RN-16 | P0 | Validación | Cambiar |
| BE-205 | **Correo "valida tu identidad en mostrador"** al confirmar el pago: tarea idempotente por pago, sin duplicados por webhooks repetidos y sin enviarlo si ya está validado. Plantilla en `axessa-gym/emails/validacion-pendiente.txt`. | 03-Validación | P0 | Pago confirmado | Nuevo |
| BE-206 | **`GET /api/me/onboarding/`**: checklist de cuenta, pago y validación. | RN-14 | P0 | APP-108 | Nuevo |
| BE-207 | **Pases de invitado**: 2 al mes por suscripción (configurable), invitado con cuenta propia y verificación; aparece en la cola de verificaciones marcado como invitado. | RN-70 | P0 | APP-501 a APP-504, ADM-203 | Nuevo |

## E3. Catálogo y reglas de cobro

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-301 | **Conceptos de cobro** (CRUD, solo owner). El precio aplicado se guarda en cada cargo. Al cambiar un precio, aplicar a socios actuales o solo a altas nuevas. | RN-24, RN-66 | P0 | ADM-302 | Nuevo |
| BE-302 | **Planes**: tipo mensual o por visitas, **cupo máximo** (ocupación con `select_for_update`), áreas y actividades permitidas, conceptos. Catálogo con `available`/`occupied`. | RN-41, RN-67, RN-68 | P0 | ADM-301, APP-101, APP-103 | Cambiar |
| BE-303 | **Calendario de cobro y reglas por plan** (D-56). Contrato listo: `GET/PUT /api/staff/gyms/{id}/billing-calendar/` (`attempt_days`, aplica desde el siguiente ciclo, motivo si ya existía) y `PlanBillingRules` dentro del plan (gracia después del último intento, anulación, reconexión, aviso, baja, plazo forzoso). Suspensión al fallar el último intento + gracia. Las políticas con nombre (`billing-policies/`) quedan obsoletas. | RN-17, RN-19, RN-21 | P0 | ADM-303 | Nuevo |
| BE-311 | **Plan bloqueado y cambio de precio** (D-56, RN-24): `enrolled_count` > 0 bloquea PUT (409 `PLAN_LOCKED`); estados `draft`/`on_sale`/`retired` vía `PATCH offering/`; `POST/DELETE plans/{id}/price-changes/` con historial de precios, aplicación en la fecha (job), aviso a socios, excepción de plazo forzoso e impacto calculado. | RN-24 | P0 | ADM-301 | Nuevo |
| BE-310 | **Días extra** (RN-84): venta de N días a una suscripción de pago único ya vencida, si su política lo permite. Corren desde el pago, sin máximo. Precio por día del plan, guardado en el cargo. | RN-84 | P1 | ADM, APP por definir | Nuevo |
| BE-304 | **`POST /api/plans/{id}/quote/`**: desglose con prorrateo calculado en servidor. | RN-09 | P0 | APP-102 | Nuevo |
| BE-305 | **Casos de reembolso** (vacíos por defecto). | RN-08 | P1 | ADM-305 | Nuevo (⚠️ Cliente) |
| BE-306 | **Documentos legales por sucursal** (D-57). Contrato listo: `GET/POST staff/gyms/{id}/legal-documents/`, `PUT/DELETE .../{docId}/draft/`, `POST .../{docId}/publish/`. Versiones inmutables, un borrador por documento, auditoría con motivo, aceptaciones con versión exacta y evidencia (`Consent`). Privacidad: solicitud de nueva aceptación, correo y conteo separado (notificados, en línea, firmados en recepción, pendientes). Contrato ligado a cambio de precio (`PriceChange.contract_version`). Los checkouts abiertos conservan lo presentado. **PDF (D-58):** `POST .../{docId}/draft/file/` (multipart, solo PDF ≤ 10 MB, `sha256`, páginas, detección de escaneado, almacenamiento privado), `GET .../files/{fileId}/` con token; borrador `assisted` si lo sube el superadmin; publicar exige `file_confirmed`. | RN-10, RN-10 bis, RN-62 | P0 | ADM-311 | Nuevo |

## E4. Motor de cobros y Stripe

**Bloqueado por T1:** decidir motor propio o Stripe Billing antes de empezar. Este backlog asume motor propio.

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-401 | **Generación de cargos** en la ventana de cobro, según conceptos y renovación. | RN-17, RN-18 | P0 | — | ⏳ T1 |
| BE-402 | **Reintentos y fallas**: `retry_days`, gracia, `overdue`, suspensión por N fallas en los dos modos, `void_on_suspend`. | RN-19, RN-21 | P0 | APP-201, ADM-503 | ⏳ T1 |
| BE-403 | **Estados del cargo** (RN-81) y webhooks idempotentes. | RN-81 | P0 | APP-302 | ⏳ T1 |
| BE-404 | **Folio consecutivo por sucursal** con referencias de Stripe, comisión, neto, depósito y tipo de tarjeta. | RN-57 | P0 | APP-302, ADM-501 | Nuevo |
| BE-405 | **Actualizar tarjeta** (SetupIntent) y completar la verificación bancaria (`requires_action`). | RN-81 | P0 | APP-303 | Nuevo |
| BE-406 | **Tareas programadas** idempotentes (06 §15): cargos, reintentos, fin de gracia, reconexión vencida, fin de baja, checkouts vencidos, vencimiento del plan por visitas. | 06 §15 | P0 | — | ⏳ T1 |
| BE-407 | **Mantenimiento opcional** y otros conceptos anuales. | RN-20 | P1 | — | Nuevo |
| BE-408 | ⏳ **Stripe Connect**: pendiente de decisión. **No implementar.** Mientras tanto se conserva la integración actual (`staff/tenant/stripe/`). | D-51, RN-56 | — | ADM-309 | ⏳ Decisión |

## E5. Ciclo de vida de la suscripción

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-501 | **Máquina de estados**: `pending_payment`, `active`, `past_due`, `overdue`, `suspended` (con motivo), `canceling`, `canceled`, `rescinded`. | 4.1 | P0 | APP-201, ADM-101 | Cambiar |
| BE-502 | **Baja**: solicitud desde app o mostrador, aviso configurable (Bellwort 10 días) que decide si se genera el siguiente cargo, `finish_cancel_at_desk` configurable, sin adeudos. | RN-27 a RN-32 | P0 | APP-401, APP-402, ADM-103 | Nuevo (⚠️ conflicto con el anexo) |
| BE-503 | **Reconexión** dentro de la ventana configurable, con cargo de reconexión si existe. Vencimiento → `canceled`. | RN-63, RN-64 | P0 | APP-304, ADM-104 | Nuevo (⚠️ Cliente) |
| BE-504 | **Revocación** en días hábiles (con calendario de festivos) y sin check-ins. | RN-62 | P1 | APP-403, ADM-106 | Nuevo |
| BE-505 | **Rescisión** con motivo: anula cargos programados y revoca el acceso de inmediato (también en el gateway). | RN-65 | P0 | ADM-105 | Nuevo |
| BE-506 | **Renovación** automática o plazo fijo. | RN-61 | P1 | APP-104 | Nuevo (⚠️ Cliente) |
| BE-507 | **Reembolso** según el caso configurado (Refund de Stripe). | RN-08 | P1 | ADM-107 | Nuevo (⚠️ Cliente) |
| BE-508 | **Plan por visitas**: `visits_remaining`, `valid_until`, solo el acceso principal consume, **día extra** suma un día. | RN-68, RN-69 | P0 | APP-203, APP-305, ADM-204 | Nuevo (⚠️ visita extra) |
| BE-509 | Upgrade, downgrade, descuentos y promociones (reglas de PLAN.md §5). | RN-22, RN-23 | P1 | — | Cambiar |
| BE-510 | **Ficha del socio para staff**: suscripción, cargos, fallas, visitas, contrato e invitados en un solo endpoint de lectura. | — | P0 | ADM-101 a ADM-109 | Nuevo |

## E6. Acceso físico

**Bloqueado parcialmente por T3 y T5:** probar el lector (QR firmado y MIFARE por TCP) y decidir WebSocket o MQTT.

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-601 | **Áreas de acceso** con horario semanal (24/7 explícito), puntos de acceso y relación plan ↔ área. Sin plantillas: el owner crea sus áreas desde cero (D-53). | RN-41, RN-72 | P0 | ADM-306, APP-202 | Nuevo |
| BE-602 | **Cierres programados** con aviso mínimo de 48 h (emergencia con motivo) y compensación para cierres de más de 7 días. | RN-73, RN-74 | P1 | ADM-307 | Nuevo (⏳ compensación mensual) |
| BE-603 | **Regla de acceso única** con códigos de motivo, usada por Mi acceso, emisión de QR y gateway. | RN-40 | P0 | APP-201 | Cambiar |
| BE-604 | **QR firmado** (Ed25519) para socios e invitados. | RN-42, RN-43, RN-70 | P0 | APP-204 | Cambiar (⏳ T3/T4) |
| BE-605 | **Un solo dispositivo activo**: cambio con código al correo, uno cada 24 h, alerta al staff. | RN-44 | P1 | APP-205 | Nuevo |
| BE-606 | **Check-in**: área, punto, `credential_type`, anti-rebote, contador diario, tope de 99, alertas. | RN-50 a RN-55 | P0 | ADM-109, ADM-602 | Cambiar |
| BE-607 | **Gateway**: snapshot y deltas, edad máxima de la copia (24 a 72 h), eventos idempotentes, conexión permanente de salida. | RN-45 a RN-47 | P0 | — | Nuevo (⏳ T3, T5) |
| BE-608 | **Apertura remota y entrada manual** con estados (aceptada, confirmada por el gateway, sin respuesta), sin reintentos automáticos y con motivo. | RN-48, RN-49 | P0 | ADM-206, ADM-207 | Nuevo (⏳ T5) |
| BE-609 | **Gateways y dispositivos** para el superadmin: alta, última conexión y edad de la copia local. | RN-46 | P1 | ADM-802 | Nuevo |
| BE-610 | **Pase de día con tarjeta MIFARE** e inventario de tarjetas (producto opcional). | RN-34 a RN-39 | P2 | ADM-208, APP-702 | Nuevo |

## E7. Clases y reservas

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-701 | **Salones y actividades** (CRUD). | RN-75, RN-76 | P1 | ADM-401, ADM-402 | Nuevo |
| BE-702 | **Series y sesiones**: generar sesiones hasta la fecha final, impedir empalmes (restricción de exclusión), editar o cancelar "solo esta" o "esta y las siguientes". | RN-77, RN-78 | P1 | ADM-403, ADM-404 | Nuevo |
| BE-703 | **Reservas** atómicas por cupo (sin sobrecupo con reservas simultáneas), solo planes permitidos, dentro de la ventana de la sucursal (BE-705); cancelar libera el lugar. Sucursal en preparación: rechazar reserva, inscripción, compra y acceso (D-64). | RN-79 | P1 | APP-601 a APP-603, ADM-405 | Nuevo |
| BE-705 | **Tiempos de reserva por sucursal** (D-64). Contrato propuesto: `GET/PUT /api/staff/gyms/{id}/class-settings/` (`open_before`, `close_before`, `cancel_before` con valor y unidad; `null` = sin configurar; motivo si ya existía). Reglas: apertura de 1 h a 60 días; cierre menor que la apertura; cancelación de 0 a 7 días; reservar si `inicio − open_before ≤ ahora < inicio − close_before`; cancelar si `ahora < inicio − cancel_before`. Solo owner escribe. | RN-79 | P1 | ADM-406 | Nuevo |
| BE-704 | **Avisos** de sesión cancelada y de cierres (correo y app). | RN-73, RN-78 | P1 | APP-604 | Nuevo (⏳ T6) |

## E8. Cobranza, facturación y reportes

| ID | Historia | RN / Dec. | Prio | Front | Estado |
|---|---|---|---|---|---|
| BE-801 | **`staff/payments`, `staff/billing/period`, `staff/billing/risk`**. | RN-57, RN-58 | P0 | ADM-501 a ADM-503 | Nuevo |
| BE-802 | **Export mensual para CFDI**: folio, socio, concepto, total, base, IVA y forma de pago. Integración automática = deuda técnica. | RN-80 | P0 | ADM-504, APP-307 | Nuevo |
| BE-803 | **Reportes**: ingresos, socios por estado, cupo por plan, accesos por área, ocupación de clases. | — | P1 | ADM-601 a ADM-603 | Nuevo |

---

## Orden sugerido

1. **Base y organización:** BE-001 a BE-008, BE-101 a BE-104 y BE-106. Desbloquea el paquete de un gimnasio, la creación y configuración de sucursales y el personal, que el front ya tiene en vista previa.
2. **Alta y catálogo:** E2 y E3. Permite vender con el flujo correcto.
3. **Decidir T1** y luego E4 y E5 (cobros y ciclo de vida).
4. **Pruebas de hardware (T3, T5)** y luego E6.
5. E7 y el resto de E8.

## Decisiones que bloquean trabajo

| Decisión | Bloquea |
|---|---|
| T1 — Motor de cobros propio o Stripe Billing | E4, BE-501 a BE-503 |
| T2 — Alta asistida con Clerk | BE-201 |
| T3, T4 — Lector con QR firmado y MIFARE | BE-604, BE-607 |
| T5 — WebSocket o MQTT con el gateway | BE-607, BE-608 |
| T6 — Notificaciones | BE-704 |
| D-51 — Stripe Connect | BE-408 |
| Preguntas del cliente (`preguntas a cliente de membresias.md`) | Lo que Bellwort capture en BE-303, BE-502, BE-503, BE-506, BE-507, BE-508 |

### Personal e invitaciones — D-59 (24 de noviembre de 2026)

Frontend y contratos de demostración de ADM-701/702 en `modulos/personal`: correo, rol, sucursal única según paquete, límites 3/5/5, invitaciones de 3 días, detalle e historial, cambio de acceso y baja con motivo. Liga de aceptación con Clerk fuera del layout de staff. Sin horarios visibles ni transferencia. Backend y correo reales pendientes; ver [11](11-Personal-invitaciones-y-accesos-v1.md).
