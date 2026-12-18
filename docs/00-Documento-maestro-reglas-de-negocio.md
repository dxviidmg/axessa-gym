# Documento maestro — Reglas de negocio y decisiones

**Proyecto:** SaaS de gimnasios (app-gympartner + portal-gymadmin)
**Versión:** 1.2 · 22 de noviembre de 2026 · **Estado:** aprobado por producto, con puntos ⚠️ pendientes de confirmar con el cliente

> Este documento es la **fuente única de verdad** del negocio. Si otro documento (PLAN.md, DATABASE.md, Especificación backend, Requerimientos UI, MVP del portal) lo contradice, **manda este**. El detalle de qué cambia en cada documento está en `01-Registro-de-decisiones.md`.

Convenciones:
- **RN-xx** = regla de negocio. Cada una debe tener al menos una prueba automatizada. **Los números no cambian entre versiones**: una regla que se modifica conserva su número y una nueva recibe el siguiente libre.
- **⚙️ Configurable** = valor que define el owner (o el superadmin) desde el portal, no una constante en el código.
- **⚠️ Por confirmar** = depende de una respuesta del cliente (`preguntas a cliente de membresias.md`). Se programa como configurable para no bloquear el desarrollo.
- **⏳ Pendiente** = decisión técnica abierta.

> **Actualización del 21 de noviembre de 2026:** Stripe Connect pasa a **pendiente de decisión** (D-51, RN-56, T7). No forma parte del trabajo listo para implementar.

### Cambios en la versión 1.1

Origen: el **Anexo técnico y de condiciones de prestación de servicios** de Wellness Center Bellwort (Operadora Bellwort S. de R.L. de C.V.) y las decisiones del 17 de noviembre.

- **Reglas modificadas:** RN-08 (reembolsos), RN-09 (prorrateo), RN-17 a RN-21 (cobro del 1 al 5, gracia, mantenimiento opcional, suspensión por fallas), RN-27 (aviso de 10 días), RN-28 (cancelación, en conflicto con el anexo), RN-33 (reactivación), RN-40 y RN-41 (regla de acceso con áreas), RN-50 (consumo de visitas) y RN-60 (conceptos).
- **Estados nuevos de la suscripción:** `overdue` (morosa) y `rescinded` (rescindida). Se define la reconexión. Se agregan los estados de los cargos.
- **Reglas nuevas, RN-61 a RN-81:**
  - renovación, revocación, reconexión y rescisión;
  - conceptos de cobro configurables, cupo máximo por plan;
  - plan por visitas (10 en 10 días) y día extra;
  - pases de invitado y huéspedes del hotel;
  - áreas de acceso con horario y cierres;
  - salones, actividades y reservas de clases;
  - derecho del socio a su CFDI.

---

## 1. Arquitectura base

| Tema | Decisión |
|---|---|
| Proyecto | Nuevo. No extiende Access-Web. |
| Frontends | Next.js: **app-gympartner** (socios, invitados y visitantes) y **portal-gymadmin** (staff, owner y superadmin). |
| Backend | Django REST Framework + PostgreSQL + Celery/Redis. Toda la lógica de negocio vive en el backend; el front **no calcula montos ni decide acceso**. |
| Identidad | **Clerk para todos los usuarios**: socios (Google, correo + contraseña o código por correo) y staff. Los roles y permisos viven en la base de datos propia, no en Clerk. |
| Pagos | **Stripe**. Cargo domiciliado recurrente desde el MVP. **Sin efectivo** en la fase 1. ⏳ **Stripe Connect queda pendiente de decisión** (D-51): no se implementa por ahora; se conserva la integración de Stripe que ya existe en el backend. |
| Acceso físico | Gateway local por sucursal (mini PC). Lectores de QR y tarjetas MIFARE por TCP/IP. Tarjeta de control (relé). |
| Facturación CFDI | Integración automática = **deuda técnica**. Desde el inicio debe existir un proceso, aunque sea manual (RN-80). |

### Primer cliente: Bellwort

El gimnasio es un **servicio extra de un hotel**. El contrato que firma el socio es un contrato de adhesión con el **Anexo técnico** de Bellwort. Las 14 instalaciones que lista el anexo (gym, gym al aire libre, business center, rooftop, vapor, regaderas, sauna, baño japonés, alberca de descanso, zona de clases, área de entrenamiento personal, jardín botánico, área recovery y salón sensorial) se modelan como **áreas de acceso** (RN-72).

### Glosario y jerarquía

```
Organización (tenant, cliente del SaaS)
 └── Sucursal (gym)                  ← por ahora una sola; el modelo admite varias
      ├── Área de acceso             ← Gym (24 h), Sauna (9–22 h), Alberca… cada una con horario
      │    └── Punto de acceso       ← lector / torniquete físico (un área puede no tener lector)
      └── Área de eventos (salón)    ← Salón 1, Salón 2… con aforo máximo
           └── Sesión de una actividad (clase)
```

| Término | Significado |
|---|---|
| Socio | Persona con una suscripción (mensual o por visitas). |
| Invitado | Persona registrada por un socio para usar uno de sus pases de invitado. |
| Visitante | Persona que compra un pase de día (producto opcional). |
| Plan | Producto del catálogo: tipo (mensual o por visitas), conceptos de cobro, cupo, áreas y clases permitidas. |
| Concepto de cobro | Definición configurable de algo que se cobra: inscripción, suscripción, mantenimiento, reconexión, extensión… (RN-66). |
| Suscripción | Contratación de un plan por un socio. Guarda la versión de contrato aceptada. |
| Cargo (`Charge`) | Lo que se debe cobrar, generado a partir de un concepto. |
| Pago (`Payment`) | El intento o cobro real en Stripe para un cargo. |
| Falla de cobro | Un intento de cargo domiciliado rechazado. |
| Check-in | **Uso autorizado de un punto de acceso.** No implica una salida. |
| Credencial | QR dinámico (socio, invitado) o tarjeta MIFARE (visitante con tarjeta). |
| Área de acceso | Instalación con horario propio a la que un plan puede dar acceso. |
| Área de eventos (salón) | Espacio con aforo donde se programan clases. |
| Actividad | Tipo de clase (por ejemplo "Yoga") con instructor, duración y cupo. |
| Sesión | Una clase concreta: actividad + salón + fecha y hora. |
| Reserva | Lugar apartado por un socio en una sesión. No se liga al acceso. |

---

## 2. Roles y permisos

| Rol | Alcance | Puede |
|---|---|---|
| **Superadmin** | Toda la plataforma | Alta de organizaciones, dispositivos y gateways. Configurar Stripe (el modelo de conexión está pendiente, D-51). Ya no publica contratos: los publica el owner (D-57); sus facultades excepcionales están pendientes una vez configurados. |
| **Owner** | Su organización | Precios y conceptos de cobro (incluida la **tarjeta perdida**), planes, cupos, reglas de cobro, promociones, rangos de descuento del manager, áreas de acceso y horarios, salones y actividades, personal. Configurar Stripe (pendiente, D-51). Configuración inicial del plazo forzoso y la penalización. |
| **Manager** | Su sucursal | Operación, reportes y cobranza. Descuentos dentro del rango del owner, con motivo. Programar sesiones de clases. Rescindir con motivo. **No** modifica precios. |
| **Recepción** | Su sucursal | Alta asistida, verificación de identidad, venta de planes y pases, asignación de tarjetas, cancelaciones en mostrador, reconexión, apertura remota y registro de entrada manual. |
| **Socio** | Su cuenta | Inscribirse, pagar, mostrar su QR y el de su invitado, ver pagos, actualizar tarjeta, iniciar la cancelación, reservar clases. |
| **Invitado** | Su cuenta | Registrarse y verificar su identidad. Su QR lo muestra el socio. |
| **Visitante** | Su cuenta | Comprar un pase de día y ver su estado. |

- **RN-01.** Crear y editar precios y conceptos de cobro es exclusivo del owner, incluido el monto de la tarjeta perdida.
- **RN-02.** Toda acción sensible queda en la auditoría: apertura remota, entrada manual, descuentos, cancelaciones, rechazo de identidad, rescisión, reembolsos, cambios de precio, de reglas y de contrato.
- **RN-03.** Los datos de una organización nunca son visibles para otra. **D-59:** cada persona de personal tiene un solo rol y una sola sucursal dentro de una organización; no puede trabajar en otras organizaciones. Solo el propietario administra personal. Límites por sucursal: 3 propietarios, 5 gerentes y 5 recepcionistas. Invitaciones por correo con vigencia de 3 días; en paquete único no se pregunta sucursal. No hay transferencia de propiedad. Horarios sin restricciones por ahora: `enforce_work_schedule=false` para todos, sin controles en frontend. Ver `11-Personal-invitaciones-y-accesos-v1.md` para separar asignación laboral de alcance administrativo y pendientes de integración.
- **RN-83.** **Alta integrada de planes (v1.3, D-55, D-56).** Pasos: tipo de plan (nombre, mensualidad o pago único con su duración, plazo forzoso solo en mensualidad) → qué incluye (visitas ilimitadas o N por mes/por vigencia, invitados, cupo) → cuánto cuesta (precio, inscripción, mantenimiento; reconexión en mensualidad; días extra en pago único) → qué pasa si no paga o se va (solo mensualidad: gracia, anulación al suspender, aviso y forma de baja) → revisión como la ve el socio. Estados: borrador, en venta, ya no se ofrece. Todos los campos empiezan vacíos y tienen un botón ⓘ con su explicación. Un socio tiene un plan a la vez.
- **RN-84.** *(nueva, 22 de noviembre de 2026)* **Días extra** (D-54). Solo en planes con política de **pago único** que lo permita. Se compran **solo cuando la vigencia ya terminó**, los días **corren desde el día del pago**, sin máximo y sin plazo límite para comprarlos. Es un pago único: si no se paga, no se extiende. El precio por día lo define cada plan.
- **RN-82.** **Guía de configuración (v1.2, D-55).** Datos generales → plan con sus cobros y reglas → contrato/privacidad → pagos. Después configurar áreas, accesos controlados y planes permitidos, y personal. Lectores a cargo de Axessa. No exigir áreas antes del plan. El servidor confirma los requisitos y la activación; se conserva la posibilidad de omitir pagos con motivo sin habilitar cobro en línea. La transición técnica puede conservar claves separadas de reglas/conceptos, dirigidas al mismo flujo de planes.

---

## 3. Alta (inscripción)

### 3.1 Principio

Hay **dos canales con un mismo flujo**. El backend usa la misma máquina de estados; solo cambia quién captura cada paso.

> **Lo que le toca al cliente lo hace el cliente, en su propio dispositivo:** aceptar el aviso de privacidad, aceptar y firmar el contrato con su anexo, y pagar.
> **Lo que le toca al gym lo hace el staff:** capturar y validar la identificación oficial (INE, pasaporte u otra) y la foto.

| Paso | Autoregistro (web/móvil) | Alta asistida (mostrador) |
|---|---|---|
| 1. Cuenta | Clerk: Google o correo | El staff captura el correo y se envía un código. El cliente le dicta el código al staff. El backend crea al usuario en Clerk con el correo ya verificado. |
| 2. Datos personales | Formulario | El mismo formulario, lo llena el staff |
| 3. Plan y desglose | Lo calcula el backend: conceptos aplicables + prorrateo | Igual |
| 4. Aviso de privacidad | Lo acepta en el flujo | Lo acepta el cliente **antes** de que se capturen su identificación y su foto |
| 5. Identificación y foto | **Después del pago**, en mostrador | **Antes del pago**, la captura el staff |
| 6. Contrato + anexo + pago | Checkout de app-gympartner | **El mismo checkout.** El cliente lo abre en su celular con un QR en pantalla o con la liga de su correo. La pantalla del staff se actualiza sola: "esperando pago…" → "pagado". |
| Resultado | Pagado; acceso bloqueado hasta verificar | Pagado; acceso habilitado al momento |

- **RN-04.** Después del alta asistida, el cliente recibe un correo de bienvenida para entrar con Google (si su correo es de Google, Clerk vincula la cuenta automáticamente) o crear su contraseña. No se obliga a crear la contraseña en mostrador.
- **RN-05.** El checkout del alta es una sola página para los dos canales. Se crea por socio, con caducidad de 24 h. Si caduca sin pago, el borrador se descarta y libera el cupo (RN-67).

### 3.2 Contrato y pago

- **RN-06.** El contrato **nace con la aceptación electrónica al pagar**. El servicio inicia en el momento del pago.
- **RN-07.** La validación de identidad en mostrador es un **filtro interno de seguridad** para el acceso, no una condición del contrato.
- **RN-08.** *(modificada en 1.1)* **Por defecto no hay reembolsos**, ni parciales ni totales. El owner puede definir ⚙️ **casos de reembolso**, y cada caso indica: qué conceptos se devuelven, con qué porcentaje cada uno, en qué plazo y quién lo autoriza. Un caso no definido no tiene reembolso. *(D-61)* El plazo se cuenta **desde el pago** del cobro, en días naturales o hábiles; recepción no autoriza reembolsos.
  - ⚠️ El anexo de Bellwort menciona dos casos: la **revocación** (RN-62) y un **cobro hecho después de una baja pedida a tiempo** (devolución en 15 días). El cliente debe definir los porcentajes.
- **RN-09.** *(modificada en 1.1)* El periodo prorrateado va **del día del pago al día anterior al siguiente día 1**, siempre que la sucursal ya esté abierta. En preventa, inicia en la fecha de apertura. El cálculo lo hace el backend.
- **RN-10.** Cada suscripción guarda la **versión del contrato y del anexo** aceptados (texto, plazo forzoso, penalización, aviso, renovación y casos de reembolso), junto con la fecha, la IP y el canal (`self` / `assisted`) y, si aplica, el staff que hizo el alta.
- **RN-10 bis.** **Documentos por sucursal (D-57).** Aviso de privacidad (se acepta antes de capturar identificación y foto), contrato con anexo (se acepta en el checkout) y políticas opcionales. El owner prepara un borrador por documento, lo previsualiza y lo publica con motivo; cada publicación es una versión nueva e inmutable para contrataciones nuevas. Publicar un aviso de privacidad nuevo pide a los usuarios actuales volver a aceptarlo (correo; aceptación en línea o firma del usuario en recepción), y notificar no equivale a aceptar. Cada cambio de precio programado lleva su contrato publicado. Sin aviso y contrato vigentes la sucursal no se activa ni vende. Cada documento se carga en PDF (archivo exacto con su huella) o por secciones; el superadmin puede subir un PDF como asistencia, pero publica el owner tras confirmar el archivo (D-58).

### 3.3 Verificación de identidad

- **RN-11.** **Sin identidad verificada no se entra al gym**: ni con membresía, ni como invitado, ni con pase de día.
- **RN-12.** La verificación **vive en la cuenta del usuario dentro de la organización**, no en la suscripción ni en el pase. Si alguien regresa otro día o compra otro producto, no se vuelve a verificar.
- **RN-13.** Estados de identidad: `pending` → `verified` / `rejected`. Si la identificación no se pudo capturar bien (ilegible, por ejemplo), **no es un rechazo**: queda en `pending` para reintentar. Identificaciones aceptadas: INE (frente y reverso), pasaporte u otra identificación oficial.
- **RN-14.** Si el socio pagó y no se verifica, **se le sigue cobrando hasta que cancele**. La app le muestra: "Ve a mostrador para activar tu acceso".
- **RN-15.** Si la identidad se **rechaza** (no coincide, suplantación, etc.), la suscripción pasa a `suspended` con motivo `identidad_rechazada`. **No se generan cobros nuevos y no se cancela.** Si la persona real se presenta y se verifica, se reactiva.
- **RN-16.** Rechazar una identidad requiere manager u owner, con un motivo del catálogo.

---

## 4. Suscripción

### 4.1 Estados de la suscripción

Hay dos dimensiones independientes: el **estado comercial** (abajo) y el **estado de identidad** (sección 3.3). No existe el estado "congelada".

| Estado | Cuándo entra | Cuándo sale | ¿Cobra? | ¿Da acceso?* |
|---|---|---|---|---|
| `pending_payment` | Se creó el alta y el checkout está abierto | Paga → `active`. Caduca a las 24 h → se descarta. | — | No |
| `active` | Pagó y está al corriente | Falla un cobro → `past_due`. Pide baja → `canceling`. | Sí, en cada ventana de cobro | Sí |
| `past_due` (en gracia) | Falló el cobro del periodo y está dentro de la gracia ⚙️ | Paga → `active`. Termina la gracia → `overdue`. Llega a N fallas → `suspended`. | Reintentos | Sí |
| `overdue` (morosa) *(nuevo)* | Terminó la gracia sin pago, sin llegar todavía a N fallas. ⚠️ Solo existe si las fallas se cuentan por meses distintos (RN-21). | Paga → `active`. Llega a N fallas → `suspended`. | Se intenta en la siguiente ventana | No |
| `suspended` | Llegó a **N fallas de cobro** ⚙️, identidad rechazada o bloqueo administrativo (siempre con `suspension_reason`) | Reconexión → `active` (RN-63). Vence la ventana de reconexión → `canceled`. Identidad verificada → `active`. | **No genera cargos** | No |
| `canceling` (baja programada) | Cancelación finalizada, sin adeudos | Termina el periodo pagado → `canceled`. Reactiva → `active`. | No | Sí, hasta fin del periodo |
| `canceled` | Terminó por baja o por vencer la ventana de reconexión | Es definitivo. Si regresa, es una suscripción nueva con inscripción. | No | No |
| `rescinded` (rescindida) *(nuevo)* | El gym rescindió el contrato por falta grave (RN-65) | Es definitivo. ⚠️ Si puede volver a inscribirse lo decide el cliente. | No | No |

\* Siempre que también se cumpla la regla de acceso (RN-40).

Motivos de `suspended`: `fallas_cobro`, `identidad_rechazada`, `administrativa`.

La **reconexión no es un estado**: es la transición `suspended → active` con su cargo (RN-63).

### 4.2 Estados de un cargo *(nuevo en 1.1)*

- **RN-81.** Un cargo tiene uno de estos estados:

| Estado | Significado |
|---|---|
| `scheduled` | Programado; se cobrará en su fecha |
| `paid` | Cobrado, con folio (RN-57) |
| `failed` | El último intento falló; se reintentará. Cuenta como falla para RN-21. |
| `requires_action` | El banco pidió autenticación (3D Secure); el socio debe confirmarla |
| `overdue` | Pasó su ventana de cobro sin pagarse |
| `voided` | Anulado sin cobrarse (por suspensión ⚠️ o por el owner) |
| `refunded` | Devuelto según un caso de RN-08 |

### 4.3 Cobros

- **RN-17.** **Calendario de cobro de la sucursal (v1.3, D-56).** Uno por sucursal para todas las mensualidades: lista de días de intento del 1 al 28. El primero es el **corte** (se genera el cargo; el alta entre cortes se prorratea hasta el día anterior al siguiente). Si un intento falla se reintenta en los siguientes días de la lista. Un cambio aplica desde el siguiente ciclo y pide motivo.
- **RN-18.** La mensualidad se cobra por adelantado en la ventana. El primer periodo se prorratea (RN-09).
- **RN-19.** **Gracia (v1.3, D-56).** De 0 a 10 días **después del último intento fallido**, por plan. Durante toda la ventana de intentos y la gracia el socio conserva el acceso. No hay recargos.
- **RN-20.** **Mantenimiento por plan (v1.3, D-56).** Pregunta Sí/No en mensualidad y en pago único; $0 es válido y distinto de No. Primer cargo: mensualidad → primer corte después del alta + X meses; pago único → fecha de alta + X meses. Se repite cada N meses mientras el plan esté vigente; al vencer deja de generarse, sin borrar adeudos.
- **RN-21.** **Suspensión (v1.3, D-56).** Se cuenta por intentos del mismo cargo: si falla el **último** día de intento del calendario, el socio se suspende al terminar su gracia. Ya no hay "número de fallas" configurable ni conteo por meses sin pagar (ningún gimnasio da meses de mora).
  - ⚠️ Falta que el cliente defina qué es una falla: (A) 3 intentos del mismo cargo dentro de la ventana del 1 al 5, o (B) 3 cargos fallidos en 3 meses distintos. El sistema soporta las dos ⚙️.
  - ⚠️ Falta definir si los cargos fallidos se **anulan** al suspender o se siguen debiendo.
  - La reconexión es opcional por plan: solo mostrar periodo y precio si se habilita. Puede costar cero (D-55).
- **RN-22.** Upgrade: aplica de inmediato con un cobro proporcional al ciclo. Downgrade: aplica desde el siguiente ciclo.
- **RN-23.** Descuentos personales y promociones según PLAN.md §5: no se suman, y el descuento personal anula la promoción.
- **RN-24.** **Plan bloqueado y cambio de precio (v1.3, D-56).** El plan se edita hasta que tiene su **primer socio inscrito** (aunque haya pagado $0); después sus condiciones no cambian: se duplica o se deja de ofrecer. **El precio sí puede cambiar con un cambio programado**: precio nuevo, fecha y alcance (solo ventas nuevas, o también socios actuales desde su siguiente cargo). Socios con plazo forzoso conservan su precio hasta cumplirlo. En pago único aplica solo a ventas nuevas. Se puede cancelar antes de aplicarse; aviso mínimo a socios por definir.

### 4.4 Conceptos de cobro *(nuevo en 1.1)*

- **RN-66.** El owner crea los **conceptos de cobro** ⚙️. Nada se cobra si no existe un concepto activo que lo defina.

| Campo | Ejemplo Bellwort |
|---|---|
| Tipo | `inscripcion` / `suscripcion` / `mantenimiento` / `reconexion` / `extension` / `pase` |
| Nombre | "Inscripción" |
| Monto (IVA incluido) | $2,500 |
| Recurrencia | Única / Mensual / Anual |
| Primer mantenimiento | Siguiente corte tras pago de inscripción + X meses del plan |
| Vigencia | 12 meses o año calendario (para la inscripción define la ventana de reconexión, RN-64) |
| Planes a los que aplica | Mensual, 10 visitas… |
| Activo | Sí / No |

Precios del anexo de Bellwort: **Mensual $2,800**, **10 días $1,000**, **Día extra $200**, **Inscripción $2,500**. El anexo no menciona mantenimiento ni reconexión.

### 4.5 Renovación, plazo forzoso, penalización y cancelación

- **RN-61.** *(modificada, D-54: la política recurrente define si al cumplir el plazo forzoso sigue mes a mes o termina; sin plazo, cobra hasta la baja)* ⚙️ **Renovación**: la suscripción puede ser **autorenovable** (se cobra cada periodo hasta la baja) o de **plazo fijo** (N meses y termina). ⚠️ El anexo indica fechas de inicio y término (cláusula SEGUNDA); el cliente debe confirmar la modalidad y cómo se continúa al terminar un plazo fijo.
- **RN-25.** *(modificada, D-54: el plazo es por política de cobro, no de la sucursal)* ⚙️ **Plazo forzoso** en meses (0 = sin plazo) y ⚙️ **penalización** por cancelación anticipada: porcentaje del periodo restante o monto fijo. Bellwort: sin plazo forzoso ni penalización (el anexo permite terminar en cualquier momento).
- **RN-26.** **Plazo por plan (v1.2, D-55).** El owner configura plazo y penalización al crear el plan y puede corregirlos antes de su primera venta pagada. Desde entonces quedan protegidos con el resto de condiciones. Para cambiar se crea otro plan; no se aplica a socios actuales. Reemplaza la propuesta de una única configuración editable solo por superadmin.
- **RN-27.** *(modificada en 1.1)* ⚙️ **Aviso anticipado de cancelación** en días. Bellwort: **10 días** (anexo, cláusula CUARTA 2).
- **RN-28.** *(modificada en 1.1)* La cancelación **se puede iniciar en la web o en mostrador, y se finaliza en mostrador**.
  - ⚠️ **Conflicto con el anexo:** dice que, una vez habilitada la app, "toda comunicación deberá ser desde la misma". Debe resolverse con el cliente y con un abogado. Mientras tanto se programa con ⚙️ "requiere finalizar en mostrador: sí/no".
- **RN-29.** La **fecha de la solicitud** (web o mostrador) es la que cuenta para el aviso anticipado y como evidencia.
- **RN-30.** No se puede finalizar una cancelación con cargos pendientes (vencidos o fallidos). Solo el owner puede cancelar cargos pendientes.
- **RN-31.** Cancelación antes del plazo forzoso:
  1. Se calcula la penalización.
  2. Se cobra a la tarjeta guardada.
  3. Si el cobro pasa, se finaliza la cancelación.
  4. Si falla, se envía una liga de pago y la cancelación queda pendiente.
- **RN-32.** Tras la cancelación, el socio conserva el acceso hasta el fin del periodo pagado (`canceling`). No se devuelve el tiempo no devengado (anexo).
- **RN-33.** *(modificada en 1.1)* Una suscripción en `canceling` puede volver a `active` sin cargo. Desde `suspended` se regresa por **reconexión** (RN-63). Desde `canceled`, el regreso es una suscripción nueva con inscripción.
- **RN-62.** *(nueva)* **Revocación** (anexo, cláusula CUARTA 1): dentro de ⚙️ **10 días hábiles** posteriores a la firma, el socio puede cancelar **sin penalización** siempre que **no haya usado el servicio**. El sistema lo comprueba con la ausencia de check-ins. El reembolso aplica según el caso que se configure en RN-08.

### 4.6 Reconexión y rescisión *(nuevo en 1.1)*

- **RN-63.** **Reconexión:** un socio en `suspended` por fallas de cobro que regresa **dentro de la ventana de reconexión** (RN-64):
  1. Paga el concepto de tipo `reconexion` si existe ⚠️. Si no existe, regresa sin pagar inscripción.
  2. Pasa a `active`.
  3. El cobro mensual sigue en la siguiente ventana.

  Fuera de la ventana, la suscripción pasa a `canceled` y el regreso paga inscripción.
  ⚠️ El anexo no menciona un costo de reconexión; el cliente debe confirmarlo.
- **RN-64.** ⚙️ **Ventana de reconexión**, con una de tres referencias: **año calendario** (enero a diciembre), **12 meses desde la inscripción** o **12 meses desde la suspensión**. ⚠️ El anexo dice "año natural", que se interpreta como enero a diciembre; el cliente debe confirmarlo.
- **RN-65.** **Rescisión por el gym** (anexo, cláusula CUARTA 3): la aplica manager u owner, con un motivo del catálogo, y la suscripción pasa a `rescinded`, sin reembolso. Catálogo inicial:
  - uso indebido de instalaciones;
  - drogas o sustancias nocivas;
  - agresión al personal o a otros usuarios;
  - ingreso de personas sin QR o sin pase autorizado;
  - uso de trípode, teléfonos pegados a espejos o iluminación para video;
  - desnudez en áreas comunes;
  - otro.

---

## 5. Planes y productos

### 5.1 Cupo máximo *(nuevo en 1.1)*

- **RN-67.** ⚙️ **Cupo máximo por plan y sucursal.**
  - **Ocupan lugar:** `active`, `past_due`, `overdue` y `canceling`.
  - **No ocupan lugar:** `suspended`, `canceled` ni `rescinded`.
  - Una inscripción en `pending_payment` **aparta el lugar** mientras su checkout está vigente (24 h).
  - Con el cupo lleno, el plan se muestra como **"Sin lugares disponibles"** y no se puede contratar.
  - No hay lista de espera.

### 5.2 Plan por visitas *(nuevo en 1.1)*

- **RN-68.** Plan de tipo **por visitas** ⚙️. Bellwort: **10 visitas que se pueden usar dentro de 10 días** desde la fecha de inicio.
  - Cada entrada por el **acceso principal** consume una visita. Las áreas interiores no consumen visitas.
  - Ejemplo: si entra 2 veces un día, le quedan 8 visitas para los días restantes.
  - Vence lo que ocurra primero: se agotan las visitas o termina la vigencia.
  - Usa QR.
  - ⚠️ El cliente debe confirmar si este plan paga inscripción.
- **RN-69.** **Días extra (v1.2, D-55):** solo pago único vencido, desde el pago, sin máximo, precio definido por plan. Amplían vigencia; NO agregan accesos del titular ni pases de invitado (RN-84).

### 5.3 Pases de invitado *(nuevo en 1.1)*

- **RN-70.** **Invitados por plan (v1.2, D-55).** El owner elige si incluye pases, cantidad y periodo compatible: vigencia o ciclo mensual. Al reservar se exige plan vigente, cupo de invitado y al menos un acceso del titular si es limitado. La reserva atómica permanece válida aunque el titular después agote sus accesos, incluso mientras el invitado completa registro o validación. El QR se habilita solo tras registro, validación en recepción y autorización del servidor. Al entrar se valida el pase, no saldo positivo posterior del titular. Consumirlo no vuelve a descontar al titular. El pase puede vencer o revocarse por seguridad. Pendientes vencimiento de reserva y devolución de cupo.
  - El invitado **crea su cuenta y verifica su identidad en mostrador** (RN-11, RN-12).
  - El QR del invitado **se genera desde la cuenta del socio**: al abrir su código, el socio ve **su QR y el de su invitado**.
  - El pase se consume con la primera entrada del invitado por el acceso principal; no descuenta accesos al titular. La caducidad de la reserva la debe devolver el servidor.
  - Los invitados **no reservan clases**.

### 5.4 Huéspedes del hotel *(nuevo en 1.1)*

- **RN-71.** Los huéspedes del hotel **se registran como cualquier usuario**, verifican su identidad, **pagan el plan por visitas** (10 días, el "promedio" de estancia) y entran con QR. ⚠️ El cliente debe confirmar que no hay cortesía ni cargo a la habitación.

### 5.5 Pase de día (producto opcional)

Este producto no está en el anexo de Bellwort; el owner lo activa si lo necesita.

- **RN-34.** Lo puede comprar **cualquier persona**, **en línea** o iniciado por el staff (liga al correo). Es válido por un día.
- **RN-35.** Requiere **identidad verificada** (RN-11). Si el visitante ya fue verificado antes, no se repite (RN-12).
- **RN-36.** No se puede comprar si existe una suscripción viva en esa sucursal. No puede traslaparse con otro pase. Un pase sin pagar caduca a las 24 h.
- **RN-37.** El pase de día **no usa QR**. Tiene dos modalidades:

| | Con tarjeta MIFARE | Sin tarjeta |
|---|---|---|
| Entrada | La tarjeta abre la **entrada principal una sola vez** | El staff abre la entrada principal **de forma remota, una sola vez** |
| Áreas interiores | **Ilimitadas ese día**, según las áreas que el owner configure | No; solo área principal |
| Checkout | **Guarda la tarjeta bancaria** para cobrar si no devuelve la MIFARE | Solo pago |
| Tarjeta perdida | Se cobra el monto ⚙️ del owner a la tarjeta guardada | No aplica |

- **RN-38.** Si sale, **no puede volver a entrar** por la entrada principal: la segunda lectura o apertura se rechaza con "pase ya utilizado".
- **RN-39.** Inventario de tarjetas MIFARE:
  - Estados: `disponible`, `asignada`, `no_devuelta`, `perdida`, `baja`.
  - Al terminar el día, la tarjeta se desasigna automáticamente. Si no se devolvió, pasa a `no_devuelta` y se genera el cargo.
  - La asignación debe llegar al gateway en segundos.
  - Riesgo aceptado: el número de una MIFARE Classic se puede clonar.

---

## 6. Áreas de acceso *(nuevo en 1.1)*

- **RN-72.** El owner define ⚙️ las **áreas de acceso** de cada sucursal. Cada área tiene:
  - su **horario por día de la semana**;
  - sus **puntos de acceso** (lectores), que pueden ser ninguno;
  - los **planes** que le dan acceso.

  Bellwort: el gym opera **24 h**. Gym al aire libre, business center, rooftop, vapor, sauna, baño japonés, alberca de descanso, área recovery y salón sensorial operan de **9:00 a 22:00, todos los días**.
- **RN-73.** **Cierres programados** ⚙️ por área o de toda la sucursal, por mantenimiento, reparaciones o días festivos. Se notifican a los socios con al menos **48 h** de anticipación ⚙️ (en la app y en recepción). Durante un cierre, el área rechaza accesos con el motivo "área cerrada".
- **RN-74.** **Compensación:** las horas o días de un cierre programado **no se compensan**, salvo que el cierre supere **7 días naturales continuos** ⚙️. En ese caso, la vigencia de las suscripciones afectadas se extiende por los días de cierre.

---

## 7. Acceso

### 7.1 Regla de acceso

- **RN-40.** *(modificada en 1.1)* Se autoriza un acceso si se cumplen **todas** estas condiciones:

| # | Condición | Socio (QR) | Invitado (QR) | Visitante (MIFARE / remoto) |
|---|---|---|---|---|
| 1 | Organización y sucursal activas | ✔ | ✔ | ✔ |
| 2 | El **área** del punto de acceso está dentro de su horario y sin cierre | ✔ | ✔ | ✔ |
| 3 | Identidad `verified` | ✔ | ✔ | ✔ |
| 4 | Suscripción en `active`, `past_due` o `canceling` | ✔ | ✔ (la del socio que invita) | — |
| 5 | Mantenimiento al corriente, si existe | ✔ | — | — |
| 6 | Plan por visitas: visitas disponibles y vigencia | ✔ (si aplica) | — | — |
| 7 | Pase de invitado o de día pagado y vigente hoy | — | ✔ | ✔ |
| 8 | El plan o pase permite **esta área** ⚙️ | ✔ | ✔ | ✔ |
| 9 | Entrada principal no usada hoy | — | ✔ | ✔ |
| 10 | Menos de 99 check-ins hoy | ✔ | ✔ | ✔ |
| 11 | Credencial válida: firma y vigencia del QR, o tarjeta asignada | ✔ | ✔ | ✔ (con tarjeta) |

- **RN-41.** *(modificada en 1.1)* ⚙️ El owner define qué **áreas de acceso** habilita cada plan, el pase de invitado y el pase de día, incluido el acceso a otras sucursales cuando existan.

### 7.2 QR dinámico (socios e invitados)

- **RN-42.** El socio **necesita internet** para obtener su QR. El servidor lo firma (Ed25519). El QR no se guarda (no tiene estado). Su vigencia es corta: ⏳ 30 s propuesto, configurable de 15 a 60.
- **RN-43.** El gateway verifica la firma con la llave pública, sin necesitar internet. Mantiene en memoria los QR usados durante su ventana de vigencia para impedir que una captura de pantalla se use dos veces. Hay un gateway por sucursal que atiende todos sus puntos de acceso.
- **RN-44.** **Un solo dispositivo activo por socio:**
  - Si inicia sesión en un teléfono nuevo, se le pregunta "¿Activar tu acceso en este teléfono? Se desactivará en [dispositivo anterior]". El cambio se confirma con un **código al correo**.
  - El dispositivo anterior deja de poder generar QR.
  - Límite: un cambio cada 24 h. Si alguien cambia más seguido, se envía una alerta al staff.

### 7.3 Gateway

- **RN-45.** **El gateway siempre decide localmente**, abre, y después envía el evento al servidor.
- **RN-46.** Mantiene una copia local de los permisos, incluidos los horarios y cierres de las áreas. ⚙️ **Edad máxima de la copia: de 24 a 72 h.** Si la copia es más vieja, deja de abrir automáticamente y alerta al owner.
- **RN-47.** El gateway solo hace conexiones **de salida**. Mantiene una conexión permanente con el servidor (WebSocket o MQTT) para recibir cambios al instante, asignaciones de tarjetas y órdenes de apertura remota.

### 7.4 Apertura remota y entrada manual

- **RN-48.** La **apertura remota** desde el portal sirve para socios (por ejemplo, si falla su QR) y para el pase de día sin tarjeta. Requiere permiso y motivo, y **registra un check-in ligado al socio o al pase**.
- **RN-49.** Si el gateway no tiene internet o no confirma la apertura, el staff abre manualmente y **debe registrar una "entrada manual"** en el portal, ligada al socio o al pase y con motivo.

### 7.5 Check-in

- **RN-50.** *(modificada en 1.1)* Un check-in es el **uso autorizado de un punto de acceso**. Puede haber varios al día en distintos puntos. Las salidas no se registran. En planes por visitas, solo el check-in del **acceso principal** consume una visita (RN-68).
- **RN-51.** Cada check-in guarda su origen (`credential_type`): `qr`, `qr_invitado`, `mifare`, `remoto` o `manual`.
- **RN-52.** **Anti-rebote:** varias lecturas de la misma persona en el mismo punto de acceso dentro de 10–30 s cuentan como un solo check-in.
- **RN-53.** **Tope de 99 check-ins por persona al día.** Se guarda un contador diario por persona para definir más adelante el umbral de alerta.
- **RN-54.** Alerta, sin bloquear, si la misma persona entra por dos puntos de acceso distintos en menos de 1 minuto.
- **RN-55.** Un check-in es un evento inmutable. No se borra ni se modifica aunque después cambie el estado de pago.

---

## 8. Clases y reservas *(nuevo en 1.1)*

- **RN-75.** **Áreas de eventos (salones)** ⚙️: el owner crea salones con **aforo máximo obligatorio** y horario disponible. **D-64:** salones y actividades empiezan vacíos, sin registros de ejemplo ni valores precargados.
- **RN-76.** **Actividades** ⚙️: se crean una vez y se reutilizan. Cada una tiene nombre ("Yoga"), **instructor**, duración, **cupo** (nunca mayor que el aforo del salón donde se programe) y los **planes que pueden reservarla**. Por defecto el owner puede permitir todos los planes.
- **RN-77.** **Programación de sesiones**, desde el calendario semanal del salón:
  1. Se elige la actividad, el día y la hora.
  2. Se elige la repetición: **una sola vez** (una fecha) o **cada semana** (días de la semana marcados, hasta una fecha final).
  3. El sistema genera cada sesión concreta.

  Una sesión **no puede empalmarse** con otra en el mismo salón.
- **RN-78.** **D-64:** estados comunes a todas las sucursales: **Programada, Cancelada y Concluida**, sin estados de retraso ni de posposición. El mecanismo automático de conclusión sigue propuesto, no confirmado. **Editar o cancelar una sesión** pregunta: "¿Solo esta sesión o esta y las siguientes?". Si se cancela una sesión con reservas, se notifica a los reservados.
- **RN-79.** **Reservas:**
  - Solo pueden reservar los socios cuyo plan lo permita. Los invitados no reservan.
  - **D-64:** cada sucursal configura tres tiempos para todas sus clases: anticipación de apertura, anticipación mínima para reservar y anticipación mínima para cancelar. No son valores globales ni por actividad. Sin valores precargados. Una cancelación permitida libera el lugar; otra persona puede reservarlo mientras la ventana siga abierta y cumpla los requisitos.
  - **No hay sanciones** por no presentarse ni **lista de espera**.
  - La reserva **no se liga al acceso** y no garantiza que la clase se imparta.

---

## 9. Stripe, cobranza y facturación

- **RN-56.** *(modificada el 21 de noviembre de 2026)* ⏳ **Pendiente de decisión.** La propuesta es **Stripe Connect** con una cuenta por organización (botón "Conectar Stripe", sin guardar keys y con un solo webhook), pero **no está aprobada para implementarse** (D-51). Mientras se decide, se conserva la integración de Stripe que ya existe en el backend (`staff/tenant/stripe/`) y no se construye la conexión con Connect.
- **RN-57.** **Folio interno consecutivo por sucursal** (por ejemplo, `BW-CENTRO-000123`), generado cuando se confirma el pago. Junto al folio se guardan:
  - referencias de Stripe: `payment_intent`, `charge` y `receipt_url`;
  - comisión y neto (`balance_transaction`);
  - depósito al banco (`payout`);
  - tipo de tarjeta (crédito o débito).
- **RN-58.** La pantalla de **Cobranza** muestra: folio, socio, concepto, monto, comisión, neto, estado, referencia de Stripe, recibo y depósito.
- **RN-59.** Los movimientos financieros nunca se borran.
- **RN-60.** *(modificada en 1.1)* Los tipos de cargo salen de los conceptos (RN-66): `inscripcion`, `suscripcion`, `upgrade`, `mantenimiento`, `reconexion`, `extension`, `pase_invitado`, `pase_dia`, `penalizacion`, `tarjeta_perdida`. *(D-61)* El **pase de día** es un plan de pago único (1 día, 1 visita), no un cobro suelto; **no existe el pase de invitado pagado** (los invitados vienen incluidos en el plan).
- **RN-80.** *(nueva)* El socio **tiene derecho a su CFDI** al pagar o dentro del mes fiscal en curso (anexo, cláusula TERCERA 4). Mientras la integración automática sea deuda técnica, debe existir un proceso, aunque sea manual (por ejemplo, el portal N-Fact del hotel con el folio interno). Lo no facturado entra en la factura global.

---

## 10. Pantallas

### app-gympartner (socio / invitado / visitante)

- Planes con desglose calculado por el backend: conceptos, prorrateo, cupo disponible, renovación, aviso de cancelación.
- Registro (Clerk) y checkout único: contrato + anexo + aviso de privacidad, firma y pago.
- **Estado de tu alta:** checklist de cuenta, pago y validación en mostrador.
- **Mi acceso:**
  - QR propio y del invitado;
  - motivo del bloqueo;
  - visitas restantes en planes por visitas.
- Membresía:
  - próximo cobro;
  - historial con folio y recibo;
  - actualizar tarjeta;
  - verificación bancaria;
  - reconexión;
  - compra de día extra.
- Cancelación (solicitud) y revocación.
- Pases de invitado.
- Clases: calendario, reservar, mis reservas.
- Seguridad: dispositivo activo.
- Documentos aceptados.
- Avisos de cierres.

### portal-gymadmin

- **Recepción:**
  - cola de verificaciones;
  - alta asistida;
  - ficha del socio con suscripción y cargos;
  - venta de planes y pases;
  - tarjetas MIFARE;
  - cancelaciones;
  - reconexión;
  - accesos en vivo, apertura remota y entrada manual;
  - lista de reservados por sesión.
- **Manager:** cobranza y reportes, descuentos, rescisión, programación de sesiones.
- **Owner:**
  - planes y cupos;
  - **conceptos de cobro**;
  - **políticas de cobro** por plan (ventana, gracia, N fallas, reconexión, plazo forzoso y penalización, aviso, vigencia y días extra; RN-83, RN-84), reembolsos y pases de invitado por plan;
  - **áreas de acceso**, horarios y cierres;
  - **salones y actividades**;
  - tarjetas;
  - Stripe;
  - personal;
  - reportes.
- **Superadmin:** organizaciones, gateways y dispositivos, versiones de contrato.

---

## 11. Pendientes

### Del cliente (⚠️, ver `preguntas a cliente de membresias.md`)

1. Definición de las 3 fallas: intentos del mismo cargo o cargos de meses distintos. Si se anulan los cargos fallidos.
2. Si es baja definitiva o suspensión con reconexión.
3. Costo de reconexión.
4. "Año natural" = enero a diciembre.
5. Si existe una pausa voluntaria.
6. Renovación automática o plazo fijo.
7. Casos y porcentajes de reembolso.
8. Si el plan de 10 días paga inscripción.
9. Si los huéspedes pagan el plan de 10 días.
10. Corregir "Domingo a Lunes" en el anexo.

Sin pregunta enviada: si el día extra suma una visita y si un rescindido puede volver.

### Técnicos

| # | Pendiente | Cuándo decidir |
|---|---|---|
| T1 | Motor de cobros propio o Stripe Billing | Antes de la fase de cobros |
| T2 | Prueba con Clerk del alta asistida | Antes de la fase de identidad |
| T3 | Probar el lector con QR firmado (~120 caracteres) y MIFARE por TCP | Antes de la fase de acceso |
| T4 | Vigencia del QR (30 s propuesto) | Junto con T3 |
| T5 | WebSocket o MQTT entre gateway y servidor | Antes de la fase de acceso |
| T6 | Notificaciones (correo y avisos en la app) para cierres y clases canceladas | Antes de la fase de áreas y clases |
| T7 | Stripe Connect o conservar la integración actual de Stripe (D-51) | Antes de dar de alta la segunda organización |

### Legales (antes de producción)

- Revisión con un abogado del contrato, el anexo y el aviso de privacidad.
- **Conflicto RN-28 vs. anexo** (cancelación en mostrador vs. en la app).
- Validar que se pueda seguir cobrando a un socio no verificado (RN-14).
- Definir el tiempo de conservación y la eliminación de las identificaciones y fotos.

### Deuda técnica

- Integración automática de CFDI (N-Fact u otro proveedor). Ver `preguntas a cliente de facturacion.md`.

## Aclaración D-64: consola y sucursal en borrador

El superadmin asiste a sucursales autorizadas desde `console.`, conservando los permisos de D-58. En borrador se impiden acciones de GymPartner (inscripción, compra, reserva y acceso); el staff autorizado puede preparar y editar la configuración de la sucursal. No supone bloquear todo el portal administrativo. Detalle y pendientes en [13](13-Clases-reservas-y-sucursales-v1.md).
