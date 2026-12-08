# Registro de decisiones

**Versión:** 1.1 · 17 de noviembre de 2026 (se agregan D-32 a D-50)

Cada decisión resuelve una contradicción entre los documentos anteriores. El detalle de cada regla está en `00-Documento-maestro-reglas-de-negocio.md`. Cuando una decisión cambie, se agrega una nueva entrada que reemplaza a la anterior; las entradas existentes no se editan.

## Decisiones

| ID | Tema | Decisión | Reemplaza a |
|---|---|---|---|
| D-01 | Proyecto | Proyecto nuevo. Next.js para los dos frontends; Django REST para el backend. | Especificación backend §2 (extensión de Access-Web). MVP portal §12 (mención de Next.js o Vite). |
| D-02 | Identidad | Clerk para todos los usuarios, socios y staff. Roles y permisos en la base de datos propia. Se elimina simplejwt. | PLAN §2–3 (simplejwt para staff). Especificación backend §5–7 (autenticación propia con cookies y Argon2). Requerimientos UI (Google en fase 2). |
| D-03 | Vincular cuentas | En el alta asistida el correo se verifica con un código. El usuario se crea en Clerk con el correo ya verificado y Clerk vincula Google por ese correo. | PLAN §3 (usuario sin `clerk_user_id`). Especificación RF-19 (no fusionar por correo). |
| D-04 | Jerarquía | Organización → Sucursal → Punto de acceso. Por ahora una sola sucursal. Sin "zonas". | DATABASE (Tenant/Gym sin puntos de acceso). MVP §5 (Zone). Especificación §12 (Site). |
| D-05 | Accesos por plan | El owner configura qué puntos de acceso habilita cada plan y el pase de día, incluido el acceso a varias sucursales. | — (nuevo) |
| D-06 | Canales de alta | Autoregistro y alta asistida con un mismo flujo y un mismo checkout. | PLAN §5 (el staff crea y queda `pending_card`). Requerimientos UI §10 / UI-24 (no autoactivar). |
| D-07 | Orden del alta | Se cobra antes de verificar la identidad. El contrato nace con el pago. | — |
| D-08 | Identidad y acceso | Sin identidad verificada no se entra, tampoco con pase de día. La verificación vive en la cuenta. | DATABASE `Member` (sin estado de identidad). PLAN §5 Acceso. Especificación RF-37. |
| D-09 | Reembolsos | No hay reembolsos. | Propuesta anterior de reembolso por identidad rechazada. |
| D-10 | No verificado | Se le sigue cobrando hasta que cancele. | Propuesta anterior de suspender al llegar el corte. |
| D-11 | Identidad rechazada | `suspended` con motivo `identidad_rechazada`: sin cobros nuevos y sin cancelar. Se reactiva si la persona real se verifica. | — |
| D-12 | Prorrateo | Inicia el día del pago; en preventa, en la fecha de apertura. | — |
| D-13 | Estados de suscripción | `pending_payment`, `active`, `past_due`, `suspended` (con motivo), `canceling`, `canceled`. Sin `frozen`. | PLAN (3 estados). MVP §4 (7 estados). |
| D-14 | Plazo forzoso y penalización | Configurables por el owner una sola vez. Los cambios los hace el superadmin y crean una versión de contrato que solo aplica a altas nuevas. La penalización puede ser un porcentaje del periodo restante o un monto fijo. | — (nuevo) |
| D-15 | Cancelación | Se inicia en la web o en mostrador y se finaliza siempre en mostrador. La fecha de solicitud cuenta para el aviso. | — |
| D-16 | Cobros | Cobro recurrente automático con Stripe en el MVP. Sin efectivo en la fase 1. Motor propio o Stripe Billing: pendiente. | MVP §7 (cobro recurrente fuera del MVP, pagos manuales). Especificación §1 (sin cobros). |
| D-17 | Stripe | Stripe Connect, una cuenta por organización. La conecta el owner o el superadmin. Sin keys guardadas. Un solo webhook. | PLAN §7 (keys por tenant con Fernet y webhook por tenant). MVP M12 (claves solo para el superadmin). |
| D-18 | Folios | Folio interno consecutivo por sucursal al confirmar el pago, más las referencias de Stripe, comisión, neto y depósito. | MVP §9 (ticket con folio, sin definir el origen). |
| D-19 | CFDI | Deuda técnica. | — |
| D-20 | QR | Sin estado, firmado por el servidor. El socio necesita internet para obtenerlo. | Especificación §10 (`AccessAttempt` / `IssuedCredential` con estado). |
| D-21 | Dispositivo | Un dispositivo activo por socio. El cambio se confirma con un código al correo y se permite uno cada 24 h. | — (nuevo) |
| D-22 | Decisión de acceso | El gateway siempre decide localmente y después envía el evento al servidor. | PLAN §6 (validación online contra el backend en cada lectura). |
| D-23 | Copia local del gateway | Edad máxima configurable de 24 a 72 h. | Especificación RF-54 (15 minutos). PLAN §6 (máximo sin valor definido). |
| D-24 | Conexión del gateway | Solo de salida, con una conexión permanente (WebSocket o MQTT) para cambios, tarjetas y apertura remota. | MVP §13 vs PLAN §6 (cómo llega la apertura remota). |
| D-25 | Check-in | Es un uso autorizado de un punto de acceso. Varios al día; sin salidas; anti-rebote; tope de 99 por día con contador. | PLAN (`CheckIn` como "entró"). Especificación RF-50 (autorizado / paso). |
| D-26 | Pase de día | Lo compra cualquiera, en línea o por liga. Solo de un día; se eliminan semana y quincena. Requiere identidad. Sin QR. | PLAN §5 Pases (visita, semana y quincena con QR). MVP `GuestPass` (invitados de socios). |
| D-27 | Pase con o sin tarjeta | Con MIFARE: una entrada principal y accesos interiores ilimitados, guarda la tarjeta bancaria, cargo por pérdida que fija el owner. Sin tarjeta: el staff abre la entrada principal una vez. | — (nuevo) |
| D-28 | Reingreso del pase | Un segundo ingreso por la entrada principal se rechaza; debe pagar otro pase. | — |
| D-29 | Apertura remota | Para socios y para el pase sin tarjeta. Con permiso y motivo, y registra un check-in. | — |
| D-30 | Entrada manual | Si el gateway no confirma la apertura, el staff abre manualmente y la registra en el portal. | — |
| D-31 | Roles | Superadmin, owner, manager, recepción, socio, visitante. | MVP §2 (sin manager). Especificación RF-06. |

## Decisiones de la versión 1.1 (17 de noviembre de 2026)

Origen: el Anexo técnico de Bellwort y las decisiones de producto del día. ⚠️ = pendiente de confirmar con el cliente; se programa como configurable.

| ID | Tema | Decisión | Reemplaza a |
|---|---|---|---|
| D-32 | Primer cliente | Bellwort: el gimnasio es un servicio extra del hotel. El anexo técnico es parte del contrato que se acepta y se versiona. | — |
| D-33 | Reembolsos | Por defecto no hay reembolsos. Los casos de reembolso son configurables (conceptos, porcentaje, plazo, quién autoriza). ⚠️ Casos de Bellwort. | D-09 |
| D-34 | Ventana de cobro | Cobro mensual dentro de una ventana configurable (Bellwort: día 1 al 5). Prorrateo hasta el siguiente día 1. | `billing_day` único de PLAN §5. D-12 (complemento). |
| D-35 | Suspensión | N fallas de cobro configurables (Bellwort: 3) → `suspended`, sin generar más cargos. ⚠️ Definición de "falla" y si se anulan los cargos. | D-13 (parcial). Regla "no generar cargos si hay vencidos". |
| D-36 | Estados nuevos | Se agregan `overdue` (morosa) y `rescinded`. La reconexión es una transición, no un estado. Se definen los estados de los cargos. | D-13 (amplía) |
| D-37 | Reconexión | Desde `suspended`, dentro de una ventana configurable (año calendario / 12 meses desde la inscripción / 12 meses desde la suspensión), se regresa pagando el concepto de reconexión sin inscripción. ⚠️ Costo y referencia. | Regla de reactivación de PLAN §5 |
| D-38 | Rescisión | Catálogo de faltas graves del anexo. La aplica manager u owner, sin reembolso. Estado `rescinded`. | — |
| D-39 | Conceptos de cobro | Todo cargo sale de un concepto configurable por el owner: tipo, nombre, monto, recurrencia, primer cobro, vigencia y planes. El mantenimiento es opcional. | Cuotas fijas del gym (`enrollment_fee`, `maintenance_fee`) |
| D-40 | Renovación | Configurable: autorenovable o plazo fijo. ⚠️ Modalidad de Bellwort. | — |
| D-41 | Revocación | 10 días hábiles sin uso (sin check-ins) → cancelación sin penalización. El reembolso depende de D-33. | — |
| D-42 | Aviso y cancelación | Aviso de 10 días para Bellwort. Se mantiene "finalizar en mostrador" como configurable. ⚠️ Conflicto con el anexo, que pide que todo sea por la app. | D-15 (queda condicionada) |
| D-43 | Cupo máximo | Cupo por plan. Ocupan lugar los estados active, past_due, overdue y canceling, y pending_payment mientras su checkout está vigente. Sin lista de espera. | — |
| D-44 | Plan por visitas | 10 visitas en 10 días. Solo el acceso principal consume visitas. Usa QR. El día extra suma 1 día de vigencia y se puede repetir. ⚠️ Inscripción y si el día extra suma visita. | D-26 (los pases cortos vuelven como plan) |
| D-45 | Pases de invitado | 2 al mes por socio, no acumulables. El invitado se registra y verifica su identidad. Su QR se muestra en la app del socio. Se consume con la primera entrada del día. | Eliminación de `GuestPass` en D-26 |
| D-46 | Huéspedes del hotel | Se registran, verifican su identidad y pagan el plan por visitas. ⚠️ Confirmar con el cliente. | — |
| D-47 | Pase de día MIFARE | Queda como producto opcional; no está en el anexo de Bellwort. | D-26, D-27 (siguen válidas como producto opcional) |
| D-48 | Áreas de acceso | Plan → Áreas de acceso (horario propio) → Puntos de acceso. Cierres programados con 48 h de aviso. Compensación solo si el cierre supera 7 días continuos. | D-04, D-05 (amplía la jerarquía) |
| D-49 | Clases | Salones con aforo. Actividades con instructor, cupo y planes. Sesiones únicas o semanales hasta una fecha. Reservas sin sanciones ni lista de espera, sin ligarse al acceso. Los invitados no reservan. | MVP §7 (clases y reservas fuera de alcance) |
| D-50 | CFDI | El socio tiene derecho a su CFDI dentro del mes. Desde el inicio debe existir un proceso, aunque sea manual. La integración automática sigue como deuda técnica. | D-19 (parcial) |

## Decisiones posteriores

| ID | Tema | Decisión | Reemplaza a |
|---|---|---|---|
| D-54 | Políticas de cobro por plan | (22 de noviembre de 2026) Las reglas de cobro pasan de la sucursal a **políticas de cobro con nombre**; cada plan usa una. Tipos: **recurrente** (con **plazo forzoso opcional por política**: un plan puede ser forzoso y otro no) y **pago único** (vigencia y **días extra**). Editar crea una **versión** que aplica solo a altas nuevas. **Días extra**: solo planes de pago único, solo al vencer, corren desde el pago, sin máximo ni límite. Un socio tiene un plan a la vez. Fuera de la política: invitados por mes (va en el plan), aviso de cierres, compensación y apertura de reservas (configuración de la sucursal), días de revocación (contrato). Reemplaza el `BillingRules` único y cambia RN-25, RN-26 y RN-61. | RN-17 a RN-28, RN-61 |
| D-64 | Asistencia, borrador y reservas por sucursal | (25 de noviembre de 2026) Asistencia de superadmin desde `console.`. En borrador se bloquean acciones de GymPartner, pero el staff autorizado puede configurar la sucursal. Salones y actividades vacíos; aforo obligatorio y sin lista de espera. Estados comunes: Programada, Cancelada y Concluida. Cada sucursal configura apertura, cierre de reservas y límite de cancelación para todas sus clases. Cancelar libera lugar, reservable mientras siga abierta la ventana. Ver [13](13-Clases-reservas-y-sucursales-v1.md). Front con mocks el 25 de noviembre (doc 13 §7); backend pendiente. | Aclara D-60/D-62 y sustituye cancelación hasta el inicio de RN-79 |
| D-63 | Menú Operar | (25 de noviembre de 2026) Operar queda en cuatro secciones: **Socios** (pestañas Todos y Por verificar, con contador, y el botón **Alta de socio** a la derecha; ya no hay "Recepción" ni "Verificaciones" en el menú), **Bitácora de accesos** (Entradas y Tarjetas), **Clases** y **Estado de cuenta** (Pagos y Socios en riesgo; owner y gerente). Recepción ve Socios, Bitácora y Clases. Las direcciones anteriores (`recepcion`, `verificaciones`, `accesos`, `cobranza`) redirigen. | Secciones Recepción, Verificaciones, Accesos y Cobranza (D-60) |
| D-62 | Clases, salones, actividades y áreas en el portal | (25 de noviembre de 2026) **Clases** (Operar) se programan eligiendo una **actividad** y un **salón** ya creados; si falta alguno, la pantalla muestra qué crear y lleva a Configurar › Salones y actividades (manager y recepción ven "pídele al propietario"). La hora de fin sale de la duración; el cupo propuesto es el menor entre el de la actividad y el aforo, y nunca lo supera. La clase debe caber en el horario del salón y no empalmarse en el mismo salón. Semanal: días marcados hasta una fecha, con resumen de cuántas clases se crean (máximo 199 por serie en la vista previa). Cancelar pide motivo y "solo esta / esta y las siguientes". **Salones**: aforo y horario disponible (desde–hasta, igual todos los días en esta versión). **Actividades**: instructor, duración, cupo y quién puede reservar (todos o algunos planes). **Áreas de acceso**: horario 24 h, mismo horario diario o distinto por día, y quién puede entrar (todos o algunos planes); los lectores los vincula Axessa. **Tarjetas** pasa a Operar › Accesos (recepción las entrega y recibe). | Campos de texto libre para salón, actividad y aforo al programar; Tarjetas en Configurar |
| D-61 | Cobros sueltos y reembolsos | (25 de noviembre de 2026) **Cobros sueltos** = lo que se cobra aparte de un plan (tarjeta perdida u otro), con nombre, tipo, precio y estado; los cobra recepción y quedan en Cobranza. Inscripción, mensualidad, mantenimiento, reconexión, penalización y días extra viven en el plan. **Pase de día** = plan de pago único de 1 día y 1 visita. **Sin pase de invitado pagado.** **Reembolsos**: cada caso indica la situación, el porcentaje por cobro (inscripción, mensualidad, pago único, mantenimiento, cobros sueltos; al menos uno > 0), el plazo **desde el pago** en días naturales o hábiles y quién autoriza (propietario o gerente). Forma parte del contrato: aplica a contratos firmados después. | Tipos "Pase de invitado", "Penalización" y "Reconexión" en cobros sueltos |
| D-60 | Navegación: sucursal primero, cadena aparte | (24 de noviembre de 2026) Un solo menú según el contexto (docs/12). La **sucursal** es el contexto: `/admin/s/{id}/{sección}?tab=` con grupos Operar, Configurar y Reportes. Lo de la **organización** (personal, marca, pagos, auditoría, paquete) vive en `/admin/organizacion/{sección}`. Con **una sucursal** no hay selector y la organización va al final del menú ("Tu organización"). Con **varias**, el owner (y el superadmin) tiene un selector en la barra superior con "Toda la cadena" (`/admin/cadena`); al cambiar de sucursal conserva sección y pestaña. Manager y recepción: una sucursal, sin selector; recepción sin encabezados de grupo. Sucursal en **borrador**: las secciones de Operar se ven atenuadas con aviso "Disponible al activar la sucursal". Pagos: cuenta de la cadena con opción de cuenta propia por sucursal. Reportes de cadena: comparativo por sucursal (§7.1, pendiente). Las rutas anteriores (`/admin/modulos/*`, `/admin/gimnasios/*`, `/admin/socios`, `/admin/verificaciones`) redirigen. | Menú por módulos (ADM-001) y menú interno de la ficha de sucursal |
| D-58 | Documentos en PDF y asistencia de Axessa | (24 de noviembre de 2026) Cada documento —aviso, contrato y también **reglamento y políticas**— se carga **en PDF o por secciones**, a elección del owner; una política nueva se agrega con su PDF de una vez. El PDF se sube en la tarjeta del documento, así que su asignación es explícita; máximo 10 MB; el servidor guarda el archivo exacto con su `sha256`, y las aceptaciones apuntan a ese archivo. Se avisa si parece escaneado. Para publicar un PDF el owner confirma que corresponde al documento. **El superadmin puede subir un PDF como asistencia** (borrador `assisted`), incluso agregar una política con su PDF, pero solo el owner lo revisa, confirma y publica; la responsabilidad del contenido sigue siendo del gimnasio (D-57). | RN-10 bis |
| D-59 | Personal: un rol y una sucursal | (24 de noviembre de 2026) Solo el propietario administra personal. Una persona/correo tiene un rol y una sucursal; no trabaja en varias organizaciones. Límites por gym: 3 propietarios, 5 gerentes, 5 recepcionistas. Invitar solo con correo, rol y sucursal cuando el paquete es múltiple, con motivo; vigencia 3 días. Sin transferencia de propiedad ni filtro de inactividad. Horarios futuros mediante `enforce_work_schedule`, false para todos y sin controles en frontend. Ver [11](11-Personal-invitaciones-y-accesos-v1.md). | RN-02, RN-03, ADM-701/702 |
| D-57 | Contrato, privacidad y políticas por sucursal | (24 de noviembre de 2026) El gimnasio y su abogado entregan los documentos; Axessa los publica y registra aceptaciones, sin redactarlos ni revisarlos. Por sucursal. **Publica el owner** (sin aprobación de Axessa/superadmin): preparar → vista previa → publicar con motivo. Un borrador por documento. Versiones inmutables; los checkouts abiertos conservan lo presentado. Cambio de privacidad: correo a usuarios actuales y nueva aceptación en línea o firmada en recepción, contadas aparte de la notificación. Cada cambio de precio programado lleva su contrato. Reglamento y políticas: el owner decide cuáles actualiza. Retiro excepcional: propuesta pendiente, no implementada. Detalle en [10](10-Contrato-privacidad-y-politicas-v1.md). | RN-10, RN-26, RN-62 |
| D-56 | Planes v1.3: calendario, cobros por tipo y cambio de precio | (24 de noviembre de 2026) **Calendario de cobro de la sucursal**: solo días de intento (1–28); el primero es el corte; falla del último intento → suspensión al terminar la gracia. Se eliminan "fallas para suspender" y el conteo por meses. **Gracia** = días después del último intento fallido (todo el mes con acceso). **Forma de pago**: mensualidad o pago único; ambos pueden limitar visitas (por mes o por vigencia); el periodo de invitados se deduce. **Inscripción y mantenimiento** Sí/No en ambos tipos; $0 válido y distinto de No. Reconexión y plazo forzoso solo mensualidad; días extra solo pago único. Mantenimiento: primer corte después del alta + X meses (mensualidad) o alta + X meses (pago único). **Bloqueo** con el primer socio inscrito, aunque pague $0. Estados: borrador, en venta, en venta · bloqueado, ya no se ofrece. **Cambio de precio programado**: solo el precio; ventas nuevas o también actuales desde su siguiente cargo; con plazo forzoso conservan su precio hasta cumplirlo; pago único solo ventas nuevas. Campos vacíos con botón ⓘ de ayuda. Reemplaza en D-55 la duplicación como única vía para subir precio y el ancla de mantenimiento en la inscripción. | RN-17, RN-19 a RN-21, RN-24, RN-70, RN-83 |
| D-55 | Planes e invitados v1.2 | (22 de noviembre de 2026) Alta integrada; plan inmutable tras primera venta pagada, duplicación para ventas futuras y retiro de oferta permitido. Mantenimiento desde siguiente corte tras inscripción + X meses, termina al vencer el plan. Gracia prevalece sobre fallas para acceso. Invitados con reserva independiente del saldo posterior del titular; QR tras registro y validación. Días extra no reponen accesos ni invitados. Reconexión opcional, precio cero válido. Reemplaza D-54 donde permitía alterar planes vendidos mediante versiones. Ver [especificación v1.2](09-Planes-cobros-e-invitados-v1.2.md). | RN-19 a RN-26, RN-69, RN-70, RN-82 a RN-84 |
| D-53 | Configuración en blanco | **Sin plantillas ni valores precargados** (22 de noviembre de 2026). Una sucursal nueva empieza con áreas, reglas de cobro, conceptos y planes vacíos; el owner captura todo. Los valores del anexo de Bellwort son la referencia para configurar a ese cliente, no un valor por defecto del sistema. | Propuesta de plantillas; "valores de Bellwort por defecto" en 06 y 07 |
| D-52 | Guía de configuración inicial | Una sucursal nueva queda en **borrador** (no vende ni abre puertas) hasta activarla. Pasos obligatorios (6): datos generales, reglas de cobro, conceptos, planes, contrato y pagos. **Horarios y áreas pasó a recomendado** (paso 8; personal es el 7). **Pagos se puede omitir con motivo**: las llaves de Stripe las carga Axessa desde Django y el owner solo vuelve a verificar. Personal es recomendado; lectores los configura Axessa. **La activa el owner**; el servidor calcula qué falta. | — (nuevo) |
| D-51 | Stripe Connect | **Pendiente de decisión** (21 de noviembre de 2026). No se implementa por ahora. Mientras se decide, se conserva la integración de Stripe que ya existe en el backend (`staff/tenant/stripe/`). | D-17 (queda suspendida, no se elimina) |

## Cambios necesarios en los documentos existentes

### PLAN.md
- §2 Stack: Clerk para todos los usuarios, frontends en Next.js. Stripe Connect queda pendiente (D-51).
- §3 Usuarios: eliminar simplejwt y aplicar D-03.
- §5 Reglas: alta en dos canales (D-06), identidad (D-08), sin reembolsos (D-09), plazo forzoso y penalización (D-14), cancelación (D-15).
- §5 Pases: solo pase de día con tarjeta o sin tarjeta (D-26 a D-28).
- §5 Acceso: usar la tabla RN-40 del documento maestro.
- §6 Hardware: decisión local (D-22), conexión permanente (D-24), edad máxima (D-23), lector MIFARE.
- §7 Stripe: folios (D-18). Connect pendiente de decisión (D-51).

### DATABASE.md
Se agregan o cambian:

| Modelo | Cambio |
|---|---|
| `Organization` | `stripe_account_id` solo si se aprueba Connect (pendiente, D-51). |
| `AccessPoint` (nuevo) | `gym`, nombre, `is_main`, lector, dispositivo. |
| `PlanAccessPoint` / `PassTypeAccessPoint` (nuevos) | Relación muchos a muchos. |
| `IdentityVerification` (nuevo, por usuario y organización) | `status`, documentos, retrato, `verified_by`, `verified_at`, `rejection_reason`. |
| `ContractVersion` (nuevo) | Texto, `forced_term_months`, `penalty_type`, `penalty_value`, `notice_days`, `created_by` (superadmin). |
| `Consent` (nuevo) | Usuario, tipo (privacidad o contrato), versión, fecha, IP, canal. |
| `Subscription` | Nuevos estados (D-13), `suspension_reason`, `contract_version`, `onboarding_channel`, `onboarded_by`, `cancel_requested_at`. |
| `Charge` | Nuevos conceptos (RN-60). |
| `Payment` | `folio`, `payment_intent`, `charge`, `receipt_url`, `fee`, `net`, `payout`, `card_funding`. |
| `MemberDevice` (nuevo) | Dispositivo activo, `activated_at`, `revoked_at`. |
| `AccessCard` (nuevo) | `uid`, `gym`, estado (RN-39). |
| `CardAssignment` (nuevo) | Tarjeta, pase, asignada, devuelta. |
| `AccessPass` | Modalidad `with_card` / `without_card`. Se eliminan semana y quincena. |
| `CheckIn` | `access_point`, `credential_type`, `opened_by` y `reason` (para remoto y manual). |
| `DailyCheckInCounter` (nuevo) | Persona, fecha, conteo. |

#### Agregados de la versión 1.1

| Modelo | Cambio |
|---|---|
| `ChargeConcept` (nuevo) | `type`, `name`, `amount`, `recurrence`, `first_charge_rule`, `validity`, planes, `active` |
| `BillingRules` (nuevo, por sucursal) | `window_start_day`, `window_end_day`, `retry_policy`, `grace_days`, `max_failures`, `failure_mode` (`same_charge` / `distinct_months`), `void_on_suspend`, `reconnection_reference`, `renewal_mode`, `term_months`, `notice_days`, `finish_cancel_at_desk`, `revocation_business_days`, `guest_passes_per_month`, `closure_notice_hours`, `compensation_after_days` |
| `RefundCase` (nuevo) | Caso, conceptos, porcentaje por concepto, plazo y rol que autoriza |
| `Plan` | `type` (`monthly` / `visits`), `visits`, `validity_days`, `max_members`, áreas y actividades permitidas |
| `Subscription` | Estados `overdue` y `rescinded`, `failure_count`, `suspended_at`, `visits_remaining`, `valid_until`, `rescission_reason` |
| `Charge` | Estados de RN-81, `concept` |
| `AccessArea` (nuevo) | Sucursal, nombre, horario semanal, puntos de acceso |
| `AreaClosure` (nuevo) | Área o sucursal, inicio, fin, motivo, `notified_at` |
| `GuestPass` (nuevo) | Socio, invitado, mes, `used_at` |
| `EventRoom` (nuevo) | Sucursal, nombre, aforo, horario |
| `Activity` (nuevo) | Nombre, instructor, duración, cupo, planes |
| `SessionSeries` / `ClassSession` (nuevos) | Repetición (única o semanal + días + fecha final), salón, actividad, hora, estado |
| `Reservation` (nuevo) | Sesión, socio, estado |

### Especificación backend Axessa-Bellwort
Marcarla como **reemplazada** por el documento maestro. Se conservan como referencia:
- requisitos de seguridad del QR firmado (RF-40 a RF-46, RF-55 y RF-56);
- manejo de fallas de apertura (RF-49 y RF-50);
- historias de passkeys (HU-08), ahora implementadas con Clerk.

### Requerimientos UI
- §10 Alta: reemplazar por D-06.
- Google ya no es fase 2.

### MVP Portal de Administración
- §4: eliminar el estado "congelada".
- §5: eliminar `Zone` y cambiar `GuestPass` por pase de día.
- §7: el cobro recurrente sí entra al MVP.
- §2: agregar el rol de manager.
- §10: decisiones pendientes resueltas por este registro.
