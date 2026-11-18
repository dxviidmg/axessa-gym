# Documento maestro — Reglas de negocio y decisiones

**Proyecto:** SaaS de gimnasios (app-gympartner + portal-gymadmin)
**Versión:** 1.0 · 16 de noviembre de 2026 · **Estado:** decisiones aprobadas por producto

> Este documento es la **fuente única de verdad** del negocio. Si otro documento (PLAN.md, DATABASE.md, Especificación backend, Requerimientos UI, MVP del portal) lo contradice, **manda este**. El detalle de qué cambia en cada documento está en `01-Registro-de-decisiones.md`.

Convenciones:
- **RN-xx** = regla de negocio. Cada una debe tener al menos una prueba automatizada.
- **⚙️ Configurable** = valor que define el owner (o el superadmin) desde el portal, no una constante en el código.
- **⏳ Pendiente** = decisión técnica abierta, sin impacto en las reglas de negocio.

---

## 1. Arquitectura base

| Tema | Decisión |
|---|---|
| Proyecto | Nuevo. No extiende Access-Web. |
| Frontends | Next.js: **app-gympartner** (socios y visitantes) y **portal-gymadmin** (staff, owner y superadmin). |
| Backend | Django REST Framework + PostgreSQL + Celery/Redis. Toda la lógica de negocio vive en el backend. |
| Identidad | **Clerk para todos los usuarios**: socios (Google, correo + contraseña o código por correo) y staff. Los roles y permisos viven en la base de datos propia, no en Clerk. |
| Pagos | **Stripe Connect**, una cuenta conectada por **organización**. Cobro recurrente automático desde el MVP. **Sin efectivo** en la fase 1. |
| Acceso físico | Gateway local por sucursal (mini PC). Lectores de QR y tarjetas MIFARE por TCP/IP. Tarjeta de control (relé). |
| Facturación CFDI | **Deuda técnica**. Ver `preguntas a cliente de facturacion.md`. |

### Glosario y jerarquía

```
Organización (tenant, cliente del SaaS)
 └── Sucursal (gym)              ← por ahora una sola; el modelo admite varias
      └── Punto de acceso        ← p. ej. 5 entradas: principal, alberca, etc.
```

| Término | Significado |
|---|---|
| Socio | Persona con una suscripción mensual. |
| Visitante | Persona que compra un pase de día. |
| Plan | Producto del catálogo: precio, inscripción, mantenimiento, plazo y puntos de acceso. |
| Suscripción | Contratación de un plan por un socio. Guarda las condiciones vigentes al contratar (versión de contrato). |
| Cargo (`Charge`) | Lo que se debe cobrar: inscripción, mensualidad, mantenimiento, penalización o tarjeta perdida. |
| Pago (`Payment`) | El intento o cobro real en Stripe para un cargo. |
| Check-in | **Uso autorizado de un punto de acceso.** No implica una salida. |
| Credencial | QR dinámico (socio) o tarjeta MIFARE (visitante con tarjeta). |

---

## 2. Roles y permisos

| Rol | Alcance | Puede |
|---|---|---|
| **Superadmin** | Toda la plataforma | Alta de organizaciones, dispositivos y gateways. Conectar Stripe. **Único que cambia el plazo forzoso y la penalización** una vez configurados. |
| **Owner** | Su organización | Precios de todo (planes, inscripción, mantenimiento, pase de día, **tarjeta perdida**), promociones, rangos de descuento del manager, puntos de acceso por plan, reglas de cobro, personal. Conectar Stripe. Configuración inicial del plazo forzoso y la penalización. |
| **Manager** | Su sucursal | Operación, reportes y cobranza de su sucursal. Descuentos dentro del rango que fija el owner, con motivo. **No** modifica precios. |
| **Recepción** | Su sucursal | Alta asistida, verificación de identidad, venta de pases, asignación de tarjetas, cancelaciones en mostrador, apertura remota y registro de entrada manual. |
| **Socio** | Su cuenta | Inscribirse, pagar, mostrar su QR, ver pagos, iniciar la cancelación. |
| **Visitante** | Su cuenta | Comprar un pase de día y ver su estado. |

- **RN-01.** Crear y editar precios es exclusivo del owner, incluido el monto de la tarjeta perdida.
- **RN-02.** Toda acción sensible queda en la auditoría: apertura remota, entrada manual, descuentos, cancelaciones, rechazo de identidad, cambios de precio y de contrato.
- **RN-03.** Los datos de una organización nunca son visibles para otra. El staff solo ve las sucursales que tiene asignadas.

---

## 3. Alta (inscripción)

### 3.1 Principio

Hay **dos canales con un mismo flujo**. El backend usa la misma máquina de estados; solo cambia quién captura cada paso.

> **Lo que le toca al cliente lo hace el cliente, en su propio dispositivo:** aceptar el aviso de privacidad, aceptar y firmar el contrato, y pagar.
> **Lo que le toca al gym lo hace el staff:** capturar y validar la INE y la foto.

| Paso | Autoregistro (web/móvil) | Alta asistida (mostrador) |
|---|---|---|
| 1. Cuenta | Clerk: Google o correo | El staff captura el correo y se envía un código. El cliente le dicta el código al staff. El backend crea al usuario en Clerk con el correo ya verificado. |
| 2. Datos personales | Formulario | El mismo formulario, lo llena el staff |
| 3. Plan y desglose | Inscripción + prorrateo (+ mantenimiento si aplica) | Igual |
| 4. Aviso de privacidad | Lo acepta en el flujo | Lo acepta el cliente **antes** de que se capturen su INE y su foto |
| 5. INE y foto | **Después del pago**, en mostrador | **Antes del pago**, la captura el staff |
| 6. Contrato + pago | Checkout de app-gympartner | **El mismo checkout.** El cliente lo abre en su celular con un QR en pantalla o con la liga que llega a su correo. La pantalla del staff se actualiza sola: "esperando pago…" → "pagado". |
| Resultado | Pagado; acceso bloqueado hasta verificar | Pagado; acceso habilitado al momento |

- **RN-04.** Después del alta asistida, el cliente recibe un correo de bienvenida para entrar con Google (si su correo es de Google, Clerk vincula la cuenta automáticamente) o crear su contraseña. No se obliga a crear la contraseña en mostrador.
- **RN-05.** El checkout del alta es una sola página para los dos canales. Se crea por socio, con caducidad de 24 h. Si caduca sin pago, el borrador se descarta.

### 3.2 Contrato y pago

- **RN-06.** El contrato **nace con la aceptación electrónica al pagar**. El servicio inicia en el momento del pago.
- **RN-07.** La validación de identidad en mostrador es un **filtro interno de seguridad** para el acceso, no una condición del contrato.
- **RN-08.** **No hay reembolsos.** La inscripción y el mantenimiento no son reembolsables.
- **RN-09.** El periodo prorrateado inicia **el día del pago**, siempre que la sucursal ya esté abierta. En preventa, inicia en la fecha de apertura.
- **RN-10.** Cada suscripción guarda la **versión del contrato** aceptada (texto, plazo forzoso, penalización y aviso anticipado), junto con la fecha, la IP y el canal (`self` / `assisted`) y, si aplica, el staff que hizo el alta.

### 3.3 Verificación de identidad

- **RN-11.** **Sin identidad verificada no se entra al gym**, ni con membresía ni con pase de día.
- **RN-12.** La verificación **vive en la cuenta del usuario dentro de la organización**, no en la suscripción ni en el pase. Si alguien regresa otro día o compra otro producto, no se vuelve a verificar.
- **RN-13.** Estados de identidad: `pending` → `verified` / `rejected`. Si la INE no se pudo capturar bien (está ilegible, por ejemplo), **no es un rechazo**: queda en `pending` para reintentar.
- **RN-14.** Si el socio pagó y no se verifica, **se le sigue cobrando hasta que cancele**, se verifique o no. La app le muestra: "Ve a mostrador para activar tu acceso".
- **RN-15.** Si la identidad se **rechaza** (no coincide, suplantación, etc.), la suscripción pasa a `suspended` con motivo `identidad_rechazada`. **No se generan cobros nuevos y no se cancela.** Si la persona real se presenta y se verifica, se reactiva.
- **RN-16.** Rechazar una identidad requiere manager u owner, con un motivo del catálogo.

---

## 4. Suscripción

### 4.1 Estados

Hay dos dimensiones independientes: el **estado comercial** (abajo) y el **estado de identidad** (sección 3.3). No existe el estado "congelada".

| Estado | Cuándo entra | Cuándo sale | ¿Cobra? | ¿Da acceso?* |
|---|---|---|---|---|
| `pending_payment` | Se creó el alta y el checkout está abierto | Paga → `active`. Caduca a las 24 h → se descarta. | — | No |
| `active` | Pagó y está al corriente | Falla un cobro → `past_due`. Inicia cancelación → `canceling` (al finalizar en mostrador). | Sí, cada corte | Sí |
| `past_due` | Falló la mensualidad y está dentro de la gracia | Paga → `active`. Termina la gracia → `suspended`. | Reintento diario | Sí |
| `suspended` | Gracia vencida, mantenimiento vencido, identidad rechazada o bloqueo administrativo (siempre con `suspension_reason`) | Se resuelve el motivo → `active` | No genera cargos nuevos | No |
| `canceling` | Cancelación finalizada en mostrador, sin adeudos | Termina el periodo pagado → `canceled` | No | Sí, hasta fin del periodo |
| `canceled` | Terminó | Es definitivo. Si regresa, es una suscripción nueva con inscripción. | No | No |

\* Siempre que también se cumpla la regla de acceso (RN-40).

Motivos de `suspended`: `pago_vencido`, `mantenimiento_vencido`, `identidad_rechazada`, `administrativa`.

### 4.2 Cobros (se mantienen las reglas de PLAN.md §5)

- **RN-17.** Día de corte fijo por sucursal (`billing_day`). Si se cambia, aplica solo a altas nuevas.
- **RN-18.** La mensualidad se cobra por adelantado el día de corte. El primer periodo se prorratea (RN-09).
- **RN-19.** La gracia aplica solo a la mensualidad: `grace_days` de 0 a 10 ⚙️. No hay recargos.
- **RN-20.** El mantenimiento es anual: se cobra en el alta + `maintenance_delay_months` ⚙️ y luego cada 12 meses. Si no se paga, se bloquea el acceso desde su vencimiento, sin gracia.
- **RN-21.** Si existe un cargo vencido más allá de la gracia, no se generan cargos nuevos.
- **RN-22.** Upgrade: aplica de inmediato con un cobro proporcional al ciclo. Downgrade: aplica desde el siguiente ciclo.
- **RN-23.** Descuentos personales y promociones según PLAN.md §5: no se suman, y el descuento personal anula la promoción.
- **RN-24.** Cambio de precio de un plan: el owner decide si aplica a los socios actuales (desde su siguiente cobro) o solo a las altas nuevas.

### 4.3 Plazo forzoso, penalización y cancelación

- **RN-25.** ⚙️ **Plazo forzoso** en meses (0 = mes a mes) y ⚙️ **penalización** por cancelación anticipada, en una de dos modalidades: **porcentaje del periodo restante** o **monto fijo**.
- **RN-26.** El owner configura el plazo y la penalización **una sola vez**. Después, solo el **superadmin** puede cambiarlos. Cada cambio crea una **nueva versión de contrato** que aplica **solo a las suscripciones nuevas**; los contratos vigentes se respetan.
- **RN-27.** ⚙️ Aviso anticipado de cancelación en días (0 = sin aviso). *Propuesta, por confirmar.*
- **RN-28.** La cancelación **se puede iniciar en la web o en mostrador, pero siempre se finaliza en mostrador**.
- **RN-29.** La **fecha de la solicitud** (web o mostrador) es la que cuenta para el aviso anticipado y como evidencia.
- **RN-30.** No se puede finalizar una cancelación con cargos pendientes (vencidos o fallidos). Solo el owner puede cancelar cargos pendientes.
- **RN-31.** Cancelación antes del plazo forzoso:
  1. Se calcula la penalización.
  2. Se cobra a la tarjeta guardada.
  3. Si el cobro pasa, se finaliza la cancelación.
  4. Si falla, se envía una liga de pago y la cancelación queda pendiente hasta que se pague.
- **RN-32.** Tras la cancelación, el socio conserva el acceso hasta el fin del periodo pagado (`canceling`).
- **RN-33.** Reactivación: una suscripción en `canceling` puede volver a `active` sin inscripción. Pasado el periodo pagado, el regreso es una suscripción nueva con inscripción.

---

## 5. Pase de día

- **RN-34.** Lo puede comprar **cualquier persona**, **en línea** o iniciado por el staff (liga al correo). Es válido por un día. Se eliminan los pases de semana y quincena.
- **RN-35.** Requiere **identidad verificada** (RN-11). Si el visitante ya fue verificado antes, no se repite (RN-12).
- **RN-36.** No se puede comprar si existe una suscripción viva en esa sucursal. No puede traslaparse con otro pase. Un pase sin pagar caduca a las 24 h.
- **RN-37.** El pase de día **no usa QR**. Tiene dos modalidades:

| | Con tarjeta MIFARE | Sin tarjeta |
|---|---|---|
| Entrada | La tarjeta abre la **entrada principal una sola vez** | El staff abre la entrada principal **de forma remota, una sola vez** |
| Accesos interiores | **Ilimitados ese día**, según los puntos de acceso que el owner configure para el pase | No; solo área principal |
| Checkout | **Guarda la tarjeta bancaria** para cobrar si no devuelve la MIFARE | Solo pago |
| Tarjeta perdida | Se cobra ⚙️ el monto que fija el owner a la tarjeta guardada | No aplica |

- **RN-38.** Si sale, **no puede volver a entrar** por la entrada principal: la segunda lectura o apertura se rechaza con "pase ya utilizado". Para volver a entrar debe pagar un pase nuevo.
- **RN-39.** Inventario de tarjetas MIFARE:
  - Estados: `disponible`, `asignada`, `no_devuelta`, `perdida`, `baja`.
  - Al terminar el día, la tarjeta se desasigna automáticamente. Si no se devolvió, pasa a `no_devuelta` y se genera el cargo.
  - La asignación debe llegar al gateway en segundos.
  - Riesgo aceptado: el número de una MIFARE Classic se puede clonar. Es aceptable para un pase de un día y un solo uso en la entrada principal.

---

## 6. Acceso

### 6.1 Regla de acceso

- **RN-40.** Se autoriza un acceso si se cumplen **todas** estas condiciones:

| # | Condición | Socio (QR) | Visitante (MIFARE / remoto) |
|---|---|---|---|
| 1 | Organización y sucursal activas | ✔ | ✔ |
| 2 | Dentro del horario de la sucursal | ✔ | ✔ |
| 3 | Identidad `verified` | ✔ | ✔ |
| 4 | Suscripción en `active`, `past_due` o `canceling` | ✔ | — |
| 5 | Mantenimiento al corriente | ✔ | — |
| 6 | Pase pagado y vigente hoy | — | ✔ |
| 7 | El plan o pase permite **este punto de acceso** ⚙️ | ✔ | ✔ |
| 8 | Entrada principal no usada hoy | — | ✔ |
| 9 | Menos de 99 check-ins hoy | ✔ | ✔ |
| 10 | Credencial válida: firma y vigencia del QR, o tarjeta asignada | ✔ | ✔ (con tarjeta) |

- **RN-41.** ⚙️ El owner define qué puntos de acceso habilita cada plan y el pase de día. Esto incluye el acceso a otras sucursales cuando existan.

### 6.2 QR dinámico (solo socios)

- **RN-42.** El socio **necesita internet** para obtener su QR. El servidor lo firma (Ed25519). El QR no se guarda (no tiene estado). Su vigencia es corta: ⏳ 30 s propuesto, configurable de 15 a 60.
- **RN-43.** El gateway verifica la firma con la llave pública, sin necesitar internet. Mantiene en memoria los QR usados durante su ventana de vigencia para impedir que una captura de pantalla se use dos veces. Hay un gateway por sucursal que atiende todos sus puntos de acceso.
- **RN-44.** **Un solo dispositivo activo por socio:**
  - Si inicia sesión en un teléfono nuevo, se le pregunta "¿Activar tu acceso en este teléfono? Se desactivará en [dispositivo anterior]". El cambio se confirma con un **código al correo**.
  - El dispositivo anterior deja de poder generar QR y muestra "Tu acceso está activo en otro dispositivo".
  - Límite: un cambio cada 24 h. Si alguien cambia más seguido, se envía una alerta al staff.

### 6.3 Gateway

- **RN-45.** **El gateway siempre decide localmente**, abre, y después envía el evento al servidor.
- **RN-46.** Mantiene una copia local de los permisos, sincronizada con el servidor. ⚙️ **Edad máxima de la copia: de 24 a 72 h.** Si la copia es más vieja, deja de abrir automáticamente y alerta al owner.
- **RN-47.** El gateway solo hace conexiones **de salida**. Mantiene una conexión permanente con el servidor (WebSocket o MQTT) para recibir cambios al instante, asignaciones de tarjetas y órdenes de apertura remota.

### 6.4 Apertura remota y entrada manual

- **RN-48.** La **apertura remota** desde el portal sirve para socios (por ejemplo, si falla su QR) y para el pase de día sin tarjeta. Requiere permiso y motivo, y **registra un check-in ligado al socio o al pase**.
- **RN-49.** Si el gateway no tiene internet o no confirma la apertura, el staff abre manualmente y **debe registrar una "entrada manual"** en el portal, ligada al socio o al pase y con motivo.

### 6.5 Check-in

- **RN-50.** Un check-in es el **uso autorizado de un punto de acceso**. Puede haber varios al día en distintos puntos. Las salidas no se registran.
- **RN-51.** Cada check-in guarda su origen (`credential_type`): `qr`, `mifare`, `remoto` o `manual`.
- **RN-52.** **Anti-rebote:** varias lecturas del mismo socio en el mismo punto de acceso dentro de 10–30 s cuentan como un solo check-in.
- **RN-53.** **Tope de 99 check-ins por persona al día.** Se guarda un contador diario por persona para definir más adelante el umbral de alerta.
- **RN-54.** Alerta, sin bloquear, si la misma persona entra por dos puntos de acceso distintos en menos de 1 minuto.
- **RN-55.** Un check-in es un evento inmutable. No se borra ni se modifica aunque después cambie el estado de pago.

---

## 7. Stripe y cobranza

- **RN-56.** **Stripe Connect** con una cuenta por organización. La conecta el owner o el superadmin con el botón "Conectar Stripe". **No se guardan keys.** Un solo webhook de Connect recibe los eventos de todas las organizaciones.
- **RN-57.** **Folio interno consecutivo por sucursal** (por ejemplo, `BW-CENTRO-000123`), generado cuando se confirma el pago. Junto al folio se guardan:
  - referencias de Stripe: `payment_intent`, `charge` y `receipt_url`
  - comisión y neto (`balance_transaction`)
  - depósito al banco (`payout`)
  - tipo de tarjeta (crédito o débito)
- **RN-58.** La pantalla de **Cobranza** del portal muestra: folio, socio, concepto, monto, comisión, neto, estado, referencia de Stripe, recibo y depósito. Esto permite conciliar contra el banco.
- **RN-59.** Los movimientos financieros nunca se borran.
- **RN-60.** Conceptos de cargo: `inscripcion`, `mensualidad`, `upgrade`, `mantenimiento`, `pase_dia`, `penalizacion`, `tarjeta_perdida`.

---

## 8. Pantallas

### app-gympartner (socio / visitante)

- Planes y precios con desglose: inscripción, mensualidad, mantenimiento, plazo forzoso y penalización.
- Registro (Clerk) y checkout único: contrato, firma y pago.
- **Estado de tu alta:** checklist de cuenta, pago y visita a mostrador pendiente.
- **Mi acceso:** QR dinámico, o el motivo del bloqueo.
- Membresía: próximo cobro, historial de pagos con folio y recibo, tarjeta y cambio de plan.
- Iniciar cancelación (se finaliza en mostrador).
- Compra de pase de día (con o sin tarjeta MIFARE).
- Seguridad: dispositivo activo, cambio de dispositivo y passkeys (Clerk).
- Documentos aceptados (contrato y aviso de privacidad, con su versión).

### portal-gymadmin

- **Recepción:**
  - **Cola de verificaciones pendientes** (pantalla principal del mostrador).
  - Alta asistida, captura de INE y foto.
  - Búsqueda de socios.
  - Accesos en vivo, apertura remota y entrada manual.
  - Venta de pases, asignación y devolución de tarjetas.
  - Cancelaciones en mostrador.
- **Manager:** cobranza y reportes de su sucursal, descuentos dentro del rango.
- **Owner:**
  - Dashboard.
  - Planes, precios y cuotas.
  - Puntos de acceso por plan y por pase.
  - Promociones.
  - Personal.
  - Reglas de cobro: corte, gracia, mantenimiento, plazo forzoso y penalización.
  - Inventario de tarjetas.
  - Conectar Stripe.
  - Reportes.
- **Superadmin:** organizaciones, gateways y dispositivos, versiones de contrato.

---

## 9. Pendientes

### Técnicos (no cambian reglas de negocio)

| # | Pendiente | Cuándo decidir |
|---|---|---|
| T1 | Motor de cobros propio o Stripe Billing | Antes de la fase de cobros |
| T2 | Prueba con Clerk del alta asistida: quién envía el código y cómo se crea el usuario ya verificado | Antes de la fase de identidad |
| T3 | Probar que el lector lea un QR firmado (~120 caracteres) y tarjetas MIFARE por TCP | Antes de la fase de acceso |
| T4 | Vigencia del QR (30 s propuesto) | Junto con T3 |
| T5 | WebSocket o MQTT entre gateway y servidor | Antes de la fase de acceso |
| T6 | Días de aviso anticipado por defecto (RN-27) | Antes de redactar el contrato |

### Legales (antes de producción)

- Revisión con un abogado del contrato de adhesión y el aviso de privacidad, incluyendo si aplica algún registro ante Profeco.
- Validar que se pueda exigir **cancelar solo en mostrador** cuando el alta fue en línea (RN-28).
- Validar que se pueda seguir cobrando a un socio no verificado (RN-14).
- Definir el tiempo de conservación y la eliminación de la INE y la foto.

### Deuda técnica

- **Facturación CFDI:** integración con N-Fact u otro proveedor. Ver `preguntas a cliente de facturacion.md`.
