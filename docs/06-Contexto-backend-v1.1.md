# Contexto para backend — Cambios de la versión 1.1

> Actualización v1.2 (D-55): [Planes, cobros e invitados](09-Planes-cobros-e-invitados-v1.2.md). Prevalece sobre las propuestas previas de cambiar planes vendidos, mes calendario obligatorio, pérdida del invitado por saldo del titular o suspensión antes de agotar gracia. Frontend y mocks disponibles; endpoints nuevos siguen propuestos.
**Para:** desarrollo backend (Django, `axessa_gym`)
**Fecha:** 18 de noviembre de 2026
**Fuente de verdad:** `00-Documento-maestro-reglas-de-negocio.md` v1.1. Las reglas se citan como **RN-xx**. Las tareas del front que dependen de esto están en `04-Backlog-app-gympartner.md` y `05-Backlog-portal-gymadmin.md`.

---

## 0. Por qué cambió

Recibimos el **Anexo técnico de Bellwort**, que es el contrato real que firma el socio. Bellwort es el primer cliente: un **hotel** en Guadalajara que ofrece su *wellness center* como servicio extra. El anexo trae reglas que no teníamos:

- cobro entre el día 1 y el 5;
- suspensión por 3 fallas de cobro;
- reactivación sin pagar inscripción dentro del "año natural";
- revocación en 10 días hábiles;
- aviso de 10 días para cancelar;
- causas de rescisión;
- 14 áreas con horarios distintos;
- plan de 10 días con día extra;
- 2 pases de invitado al mes;
- derecho a CFDI.

Producto agregó además cupo máximo por plan, conceptos de cobro configurables y clases con reservas.

Varias reglas **todavía dependen de respuestas del cliente** (marcadas con ⚠️).

## 1. Principios que no cambian

1. **Toda la lógica vive en el backend.** El front no calcula montos, prorrateos ni si alguien puede entrar: muestra lo que responde la API.
2. **Si una regla depende del cliente, se programa como configuración** (⚙️), sin valores precargados: una sucursal nueva empieza en blanco y el owner captura todo (D-53). No se fija en el código.
3. **Los estados son fijos en el código; sus reglas son configurables.** El owner no inventa estados.
4. **Toda acción sensible requiere motivo y va a auditoría** (RN-02).
5. **Los movimientos financieros y los check-ins nunca se borran** (RN-55, RN-59).
6. **Los números RN no cambian entre versiones.** Las reglas nuevas van de RN-61 a RN-81.
7. Zona horaria de la sucursal: `America/Mexico_City`. Todas las fechas límite (día 1–5, días hábiles, vigencias) se calculan en la zona de la sucursal y se guardan en UTC.

---

## 2. Configuración por sucursal (`BillingRules`)

> **Cambia con D-54 (22 de noviembre de 2026).** Estos campos ya no son un registro único de la sucursal. Los de cobro (ventana, reintentos, gracia, fallas, conteo, anulación, reconexión, aviso, baja en mostrador, plazo forzoso y penalización) viven en cada **política de cobro** (`BillingPolicy`, versionada) que usa cada plan; las de pago único añaden vigencia y días extra (RN-83, RN-84). `guest_passes_per_month` pasa al plan; `closure_notice_hours`, `compensation_after_days` y `reservation_open_days` quedan en la sucursal; `revocation_business_days` en el contrato. El contrato está en `docs/api/openapi.yaml`. La tabla sigue sirviendo como referencia de cada campo.

Es el modelo central de esta versión. Casi todas las reglas nuevas leen de aquí. Lo edita el owner (ADM-303). Algunos campos son de solo lectura para el owner después de configurarlos (RN-26).

**Empieza en blanco (D-53):** una sucursal nueva no tiene reglas y no puede activarse hasta que el owner las capture. La columna "Valor Bellwort" es lo que se capturará para ese cliente, no un valor por defecto del sistema.

| Campo | Qué controla | Valor Bellwort | Estado |
|---|---|---|---|
| `window_start_day` / `window_end_day` | Ventana de cobro mensual (RN-17) | 1 / 5 | Confirmado (anexo) |
| `retry_days` | Días de la ventana en que se reintenta | 1, 3, 5 | ⚠️ propuesta |
| `grace_days` | Días con acceso después de la primera falla (RN-19) | 0–10 | ⚠️ por definir |
| `max_failures` | Fallas para suspender (RN-21) | 3 | Confirmado (anexo) |
| `failure_mode` | `same_charge` (3 intentos del mismo cargo) o `distinct_months` (3 cargos de meses distintos) | — | ⚠️ cliente |
| `void_on_suspend` | ¿Se anulan los cargos fallidos al suspender? | — | ⚠️ cliente |
| `reconnection_reference` | `calendar_year`, `from_enrollment` o `from_suspension` (RN-64) | `calendar_year` | ⚠️ cliente confirma |
| `renewal_mode` | `auto` o `fixed_term` (RN-61) | — | ⚠️ cliente |
| `term_months` | Plazo forzoso, 0 = sin plazo (RN-25) | 0 | Confirmado (anexo) |
| `penalty_type` / `penalty_value` | `percent_remaining` o `fixed` | — | No aplica a Bellwort |
| `notice_days` | Aviso para cancelar (RN-27) | 10 | Confirmado (anexo) |
| `finish_cancel_at_desk` | ¿La baja se finaliza en mostrador? (RN-28) | `true` | ⚠️ en conflicto con el anexo |
| `revocation_business_days` | Días hábiles de revocación (RN-62) | 10 | Confirmado (anexo) |
| `guest_passes_per_month` | Pases de invitado al mes (RN-70) | 2 | Confirmado (anexo) |
| `closure_notice_hours` | Aviso mínimo de cierres (RN-73) | 48 | Confirmado (anexo) |
| `compensation_after_days` | Días de cierre continuo a partir de los cuales se compensa (RN-74) | 7 | Confirmado (anexo) |
| `reservation_open_days` | ~~Con cuántos días se abren las reservas~~ → **D-64:** tres tiempos por sucursal (`ClassSettings`: abrir, cerrar y límite para cancelar) | — | Aprobado el modelo; unidades y límites **propuestos** (doc 13 §7) |

`term_months`, `penalty_*` y la versión del contrato los fija el owner **una sola vez**. Después solo los cambia el superadmin, y cada cambio crea un `ContractVersion` nuevo que solo aplica a las altas nuevas (RN-26). Cada `Subscription` guarda la versión que aceptó, incluido el anexo (RN-10).

---

## 3. Conceptos de cobro (`ChargeConcept`) — RN-66

**Ya no existen cuotas fijas del gym** (`enrollment_fee`, `maintenance_fee`). Todo cargo nace de un concepto que define el owner.

| Campo | Valores |
|---|---|
| `type` | `inscripcion`, `suscripcion`, `mantenimiento`, `reconexion`, `extension`, `pase_invitado`, `pase_dia`, `penalizacion`, `tarjeta_perdida` |
| `name`, `amount` | Monto **con IVA incluido** |
| `recurrence` | `once`, `monthly`, `yearly` |
| `first_charge_rule` | `on_enrollment`, `after_n_months` (con N), `fixed_date` |
| `validity` | Por ejemplo 12 meses o año calendario. Para la inscripción define la ventana de reconexión. |
| `plans` | Relación muchos a muchos |
| `active` | bool |

Bellwort, según el anexo:

| Concepto | Tipo | Monto | Recurrencia | Planes |
|---|---|---|---|---|
| Inscripción | `inscripcion` | $2,500 | `once` | Mensual (⚠️ ¿también 10 días?) |
| Mensualidad | `suscripcion` | $2,800 | `monthly` | Mensual |
| Plan 10 días | `suscripcion` | $1,000 | `once` | 10 días |
| Día extra | `extension` | $200 | `once` (se repite) | 10 días |
| Reconexión | `reconexion` | ⚠️ | `once` | Mensual |
| Mantenimiento | — | **No existe** en Bellwort | — | — |

- **El mantenimiento es opcional** (RN-20). Si no hay un concepto `mantenimiento` activo, no se genera nada y la condición de acceso "mantenimiento al corriente" se considera cumplida.
- **Cambio de precio** (RN-24): al editar el monto, el owner elige si aplica a los socios actuales (desde su siguiente cargo) o solo a las altas nuevas. Guardar el precio aplicado en cada `Charge`, no leerlo del concepto al momento de cobrar.
- Para la factura (RN-80): `base = total / 1.16` e `IVA = total − base`. Redondear a centavos y cuadrar contra el total.

---

## 4. Ciclo de cobro — RN-09, RN-17 a RN-21

### 4.1 Alta y prorrateo

- El primer cargo cubre **del día del pago al último día del mes** (RN-09). El cálculo es `mensualidad × días_restantes / días_del_mes`.
  - Ejemplo: paga el 15 de noviembre → 16/30 × $2,800 = $1,493.33, más la inscripción. El 1 de diciembre se cobra el mes completo.
- Si la sucursal aún no abre, el prorrateo inicia en la fecha de apertura.
- La respuesta de "desglose del plan" (APP-102) debe traer cada concepto con su monto y el total. **El front no suma nada.**

### 4.2 Ventana mensual (tarea diaria de Celery)

Para cada suscripción mensual en `active`, `past_due` u `overdue` con renovación vigente:

1. El día `window_start_day` se crea el `Charge` del periodo en `scheduled`.
2. En cada día de `retry_days` se intenta cobrar off-session con la tarjeta guardada.
3. El resultado llega por webhook:
   - `payment_intent.succeeded` → `paid`, se genera el folio (RN-57) y se reinicia `failure_count`.
   - `payment_intent.payment_failed` → `failed`, y cuenta la falla según `failure_mode`.
   - `requires_action` → `requires_action`, y se avisa al socio para que complete la verificación bancaria.
4. Si termina la ventana sin pago, el cargo pasa a `overdue`.

### 4.3 Fallas y suspensión (RN-21) — los dos modos

**`failure_mode = same_charge`:** cada **intento** fallido del mismo cargo suma una falla.

```
Día 1  intento → falla (1)   past_due (con acceso durante grace_days)
Día 3  intento → falla (2)
Día 5  intento → falla (3)   → suspended (fallas_cobro). No se generan más cargos.
```

**`failure_mode = distinct_months`:** cada **cargo mensual** que termina su ventana sin pagarse suma una falla.

```
Enero    cargo no pagado → falla 1 → past_due → al terminar la gracia: overdue (sin acceso)
Febrero  se genera el cargo de febrero, no se paga → falla 2 (sigue overdue)
Marzo    se genera el cargo de marzo, no se paga → falla 3 → suspended. No se genera abril.
```

En los dos modos:

- Al suspender, si `void_on_suspend = true`, los cargos `failed` y `overdue` pasan a `voided`. Si es `false`, se siguen debiendo y hay que pagarlos para reconectarse.
- Un pago exitoso en cualquier momento antes de suspender regresa la suscripción a `active` y reinicia `failure_count`.
- `overdue` (morosa) **solo ocurre en el modo `distinct_months`**.

### 4.4 Gracia (RN-19)

- Cuenta desde la **primera falla del periodo**.
- Durante la gracia, `past_due` **tiene acceso**.
- Al terminar la gracia sin pago, la suscripción pasa a `overdue`, sin acceso.
- No hay recargos.

---

## 5. Máquina de estados de la suscripción

```
pending_payment ──pago──▶ active ◀──────────────────────────────┐
      │ 24 h sin pago        │ falla                              │ pago
      ▼                      ▼                                    │
  (descartada)          past_due ──fin de gracia──▶ overdue ──────┤
                             │  N fallas                │ N fallas │
                             └──────────▶ suspended ◀───┘          │
                                            │ reconexión dentro    │
                                            │ de la ventana ───────┘
                                            │ vence la ventana
                                            ▼
active ──baja──▶ canceling ──fin del periodo──▶ canceled
active / cualquier estado vivo ──rescisión──▶ rescinded
```

| Transición | Disparador |
|---|---|
| `pending_payment → active` | Webhook de pago del checkout |
| `pending_payment →` descartada | Tarea: 24 h sin pago (libera el cupo) |
| `active → past_due` | Webhook de falla |
| `past_due → overdue` | Tarea: fin de la gracia (solo en `distinct_months`) |
| `past_due/overdue → suspended` | `failure_count >= max_failures` |
| `suspended → active` | Pago de la reconexión (RN-63) o identidad verificada (si el motivo era `identidad_rechazada`) |
| `suspended → canceled` | Tarea: vence la ventana de reconexión (RN-64) |
| `active → canceling` | Baja finalizada (RN-28, ver §7) |
| `canceling → active` | El socio reactiva antes del fin del periodo (RN-33) |
| `canceling → canceled` | Tarea: fin del periodo pagado |
| `* → rescinded` | Staff (manager u owner) con motivo (RN-65) |

Motivos de `suspended` (`suspension_reason`): `fallas_cobro`, `identidad_rechazada`, `administrativa`.

**Estados del cargo** (RN-81): `scheduled`, `paid`, `failed`, `requires_action`, `overdue`, `voided`, `refunded`.

---

## 6. Reconexión — RN-63, RN-64

Aplica a suscripciones en `suspended` por `fallas_cobro`.

**Fecha límite de la ventana**, según `reconnection_reference`:

| Valor | Fecha límite |
|---|---|
| `calendar_year` | 31 de diciembre del año en que se suspendió |
| `from_enrollment` | Fecha de inscripción + 12 meses |
| `from_suspension` | `suspended_at` + 12 meses |

**Dentro de la ventana:**

1. Se genera el cargo de tipo `reconexion` si existe un concepto activo. Si no existe, no se cobra nada.
2. Si `void_on_suspend = false`, también hay que pagar los cargos pendientes.
3. Al pagar: la suscripción pasa a `active`, el acceso se habilita de inmediato y el siguiente cargo mensual se genera en la siguiente ventana. **No se cobra inscripción.**

**Fuera de la ventana:** una tarea diaria pasa la suscripción a `canceled`. Si regresa, es una suscripción nueva con inscripción.

El anexo dice que, si reactiva dentro del año natural, *"no se volverá a aplicar el cobro"* de la inscripción, pero no menciona un costo de reconexión. ⚠️ Pendiente que el cliente confirme ese costo y el sentido de "año natural".

---

## 7. Renovación, cancelación, revocación y rescisión

### 7.1 Renovación — RN-61

| Modo | Comportamiento |
|---|---|
| `auto` | Se genera un cargo cada ventana hasta la baja |
| `fixed_term` | Se generan `term_months` cargos. Al terminar, la suscripción pasa a `canceled` con motivo `fin_de_plazo`. ⚠️ Falta definir cómo continúa (contrato nuevo, inscripción). |

### 7.2 Solicitud de baja — RN-27 a RN-32

`POST /subscriptions/{id}/cancel-request` (app o mostrador):

1. Guardar `cancel_requested_at`. **Esta fecha es la evidencia** (RN-29).
2. Calcular el último periodo que se cobra:
   - Si `cancel_requested_at + notice_days <= inicio de la siguiente ventana`, **no se genera el siguiente cargo**.
   - Si no, se cobra un periodo más.
3. Validar que no haya cargos `failed` ni `overdue` (RN-30). Si los hay, se rechaza con el motivo y el monto.
4. Según `finish_cancel_at_desk`:
   - `false`: la suscripción pasa directo a `canceling`.
   - `true`: sigue `active` con la solicitud registrada. El staff la finaliza con `POST .../cancel-finish` y pasa a `canceling`. **La fecha que cuenta sigue siendo la de la solicitud.**
5. Si hay plazo forzoso vigente, al finalizar se cobra la penalización (RN-31). No aplica a Bellwort.
6. Con `canceling`, el socio tiene acceso hasta el fin del periodo pagado. No se devuelve el tiempo no devengado.

El anexo dice que, si se cobró **a pesar de que la baja se pidió a tiempo**, se devuelve ese cargo en 15 días. Con el cálculo del paso 2 ese cobro no debería ocurrir, pero el caso de reembolso existe (§8).

### 7.3 Revocación — RN-62

`POST /subscriptions/{id}/revoke`:

- Solo dentro de `revocation_business_days` **días hábiles** desde la firma: lunes a viernes, sin días festivos oficiales. Conviene un calendario de festivos configurable.
- Solo si **no hay ningún check-in** de esa persona en la suscripción.
- Resultado: la suscripción pasa a `canceled` (motivo `revocacion`), sin penalización. El reembolso solo aplica si existe un `RefundCase` de revocación (§8).

### 7.4 Rescisión — RN-65

`POST /subscriptions/{id}/rescind` (solo manager u owner), con un motivo del catálogo:

- uso indebido de instalaciones;
- drogas o sustancias nocivas;
- agresión;
- ingreso de personas sin QR o sin pase autorizado;
- trípode, teléfonos pegados a espejos o iluminación para video;
- desnudez en áreas comunes;
- otro.

Efecto:

- la suscripción pasa a `rescinded`;
- los cargos `scheduled` se anulan;
- el acceso se revoca **de inmediato**, incluida la sincronización al gateway;
- no hay reembolso;
- queda en auditoría.

⚠️ Pendiente si una persona rescindida puede volver a inscribirse. Por ahora, bloquear una nueva alta en esa organización salvo que el owner lo autorice.

---

## 8. Reembolsos — RN-08

- **Por defecto no hay reembolsos**, ni parciales ni totales. La tabla `RefundCase` empieza vacía.
- Cada `RefundCase` define:
  - caso: `revocacion`, `cobro_post_baja` u otro;
  - conceptos que se devuelven;
  - **porcentaje por concepto**;
  - plazo en días;
  - rol que autoriza.
- Ejecución: `Refund` en Stripe sobre el `PaymentIntent` por el monto calculado. Se crea el registro `Refund` y el cargo pasa a `refunded`, con el monto devuelto guardado. Va a auditoría.
- ⚠️ El cliente debe llenar los casos de Bellwort. Nuestra recomendación es no hacer reembolsos.

---

## 9. Planes, cupo e invitados

### 9.1 Cupo máximo — RN-67

`Plan.max_members` (nulo = sin límite).

- **Ocupan lugar:** suscripciones en `active`, `past_due`, `overdue` y `canceling`, más las `pending_payment` con checkout vigente.
- **Evitar sobreventa:** al crear el `pending_payment`, bloquear la fila del plan (`select_for_update`), contar y rechazar con `PLAN_FULL` si no hay lugar. La tarea de 24 h libera el lugar.
- La API del catálogo devuelve `available` y `occupied` por plan.

### 9.2 Plan por visitas — RN-68, RN-69

| Campo | Valor Bellwort |
|---|---|
| `Plan.type` | `visits` |
| `Plan.visits` | 10 |
| `Plan.validity_days` | 10 |

En la `Subscription`:

- `visits_remaining` se inicia con 10.
- `valid_until` es la fecha de inicio + 9 días, hasta las 23:59 locales.

Reglas:

- **Solo un check-in en un punto de acceso con `is_main = true` resta una visita.** Las áreas interiores no restan. El anti-rebote evita que se resten dos visitas por una sola entrada (RN-52).
- Vence cuando `visits_remaining = 0` o al pasar `valid_until`, lo que ocurra primero.
- **Día extra:** cada compra del concepto `extension` hace `valid_until += 1 día`. Se puede repetir. ⚠️ Pendiente si también suma 1 visita.
- No tiene cobro recurrente ni entra en la lógica de fallas.

### 9.3 Pases de invitado — RN-70

- Hay `guest_passes_per_month` pases por suscripción y **mes calendario**, no acumulables.
- `GuestPass`: socio, invitado (`User`), fecha de uso planeada, `used_at`.
- El invitado tiene **su propia cuenta** y **debe verificar su identidad** (RN-11). Aparece en la cola de verificaciones marcado como invitado.
- **QR del invitado:** cuando el socio pide su QR (`POST /access/qr`), la respuesta incluye además un token firmado por cada pase de invitado de hoy cuyo invitado esté verificado. El token lleva `guest_user_id`, `guest_pass_id` y `host_subscription_id`.
- La validez del invitado depende de que la suscripción del socio esté en un estado con acceso.
- El pase se consume con el **primer check-in del invitado en el acceso principal**. Desde ahí, una nueva entrada principal ese día se rechaza (`GUEST_PASS_USED`). Las áreas interiores siguen según el plan.
- Los invitados no reservan clases.

### 9.4 Huéspedes del hotel — RN-71

No hay un flujo especial: se registran, verifican su identidad y compran el plan por visitas. ⚠️ El cliente debe confirmar que no hay cortesía ni cargo a la habitación.

### 9.5 Pase de día MIFARE

Sin cambios respecto a la v1.0. Queda como **producto opcional** (no está en el anexo); es prioridad baja.

---

## 10. Áreas de acceso, horarios y cierres — RN-72 a RN-74

### Modelo

```
Gym ─┬─ AccessArea (nombre, horario semanal) ─── AccessPoint (lector, is_main)
     │        ▲ muchos a muchos
     └─ Plan ─┘
```

- **Horario semanal por área:** rangos por día de la semana, con soporte para 24 h. Bellwort: gym 24 h. Gym al aire libre, business center, rooftop, vapor, sauna, baño japonés, alberca de descanso, recovery y salón sensorial de **9:00 a 22:00, todos los días** (referencia para capturar a Bellwort; el sistema no precarga áreas, D-53).
- Un área puede **no tener lector**. Existe por contrato y por horario.
- **Reemplaza** la validación de horario por sucursal (`GymHours`): ahora se valida el horario del **área del punto de acceso**.

### Cierres (`AreaClosure`)

- Campos: área (o toda la sucursal), inicio, fin, motivo.
- Validar que el inicio sea al menos `closure_notice_hours` (48 h) después de crearlo. Un cierre de emergencia con menos aviso se permite, pero exige motivo y va a auditoría.
- Al crearlo: notificar a los socios con acceso a esa área (pendiente técnico T6: correo y aviso en la app).
- Durante el cierre, el acceso se rechaza con `AREA_CLOSED`.

### Compensación (RN-74)

- Si un cierre continuo supera `compensation_after_days` (7), las suscripciones con acceso al área se compensan por los días de cierre.
- ⏳ **Falta definir cómo se compensa una suscripción mensual con ventana fija.** Opciones: (a) descuento proporcional en el siguiente cargo, o (b) recorrer la fecha del siguiente cargo. Proponer y validar con producto antes de implementar.
- En planes por visitas, sumar los días a `valid_until`.

### Sincronización con el gateway

La copia local debe incluir: áreas, horarios, cierres vigentes y próximos, la relación plan ↔ área, visitas restantes, pases de invitado del día y el estado de acceso de cada persona.

---

## 11. Regla de acceso y códigos de motivo — RN-40

La misma evaluación se usa en tres lugares: la API de "Mi acceso", la emisión del QR y el gateway. Se evalúa en este orden y se devuelve el **primer** motivo que falle; el front muestra un texto por cada código.

| # | Condición | Código si falla |
|---|---|---|
| 1 | Organización y sucursal activas | `ORG_INACTIVE` |
| 2 | Área abierta: horario y sin cierre | `OUTSIDE_HOURS` / `AREA_CLOSED` |
| 3 | Identidad verificada | `IDENTITY_PENDING` / `IDENTITY_REJECTED` |
| 4 | Suscripción en `active`, `past_due` o `canceling` (para invitados, la del socio que invita) | `PAYMENT_PENDING` / `OVERDUE` / `SUSPENDED` / `CANCELED` / `RESCINDED` |
| 5 | Mantenimiento al corriente, si existe el concepto | `MAINTENANCE_UNPAID` |
| 6 | Plan por visitas: le quedan visitas y está vigente | `NO_VISITS_LEFT` / `PLAN_EXPIRED` |
| 7 | Pase de invitado o de día vigente hoy | `PASS_INVALID` |
| 8 | El plan o pase permite esta área | `AREA_NOT_ALLOWED` |
| 9 | Invitado o pase de día: entrada principal no usada hoy | `GUEST_PASS_USED` / `PASS_USED` |
| 10 | Menos de 99 check-ins hoy | `DAILY_LIMIT` |
| 11 | Credencial válida (firma, vigencia, dispositivo activo) | `INVALID_CREDENTIAL` / `DEVICE_NOT_ACTIVE` |

Para "Mi acceso", devolver además el detalle útil: la fecha de fin de acceso si está en `canceling`, las visitas restantes, las fallas acumuladas, la fecha límite de reconexión y las áreas abiertas ahora.

---

## 12. Check-in — RN-50 a RN-55

- `CheckIn` agrega: `access_point`, `area`, `credential_type` (`qr`, `qr_invitado`, `mifare`, `remoto`, `manual`), `opened_by` y `reason` (para remoto y manual), y `guest_pass` si aplica.
- **Anti-rebote** (RN-52): misma persona y mismo punto de acceso dentro de 10–30 s = un solo check-in.
- **Contador diario por persona** (RN-53): tope de 99. Guardarlo en una tabla aparte para reportes.
- Alerta (sin bloquear) si la misma persona usa dos puntos de acceso distintos en menos de 1 minuto (RN-54).
- Un check-in con `is_main` descuenta una visita (§9.2) y consume el pase de invitado (§9.3).

---

## 13. Clases y reservas — RN-75 a RN-79

### Modelos

| Modelo | Campos |
|---|---|
| `EventRoom` | Sucursal, nombre, **aforo**, horario disponible |
| `Activity` | Nombre, instructor, duración, **cupo** (≤ aforo del salón donde se programe), planes permitidos (con la opción "todos") |
| `SessionSeries` | Actividad, salón, hora de inicio, repetición (`once` o `weekly`), días de la semana, fecha de inicio y **fecha final** (obligatoria; con un máximo razonable, por ejemplo 12 meses) |
| `ClassSession` | Serie, fecha, inicio, fin, cupo, estado (`scheduled` / `canceled` / `concluded`, D-64; la conclusión automática al terminar es **propuesta**) |
| `Reservation` | Sesión, socio, estado (`confirmed`, `canceled_by_member`, `class_canceled`) |

### Reglas

- **Programar** (RN-77): al crear una serie se **generan todas las sesiones** hasta la fecha final. Una sesión de una sola vez es una serie con una fecha.
- **Sin empalmes:** dos sesiones activas no pueden ocupar el mismo salón al mismo tiempo. Se recomienda una restricción de exclusión en PostgreSQL (`btree_gist` sobre salón + rango de tiempo, solo para sesiones activas), además de la validación en la API.
- **Editar o cancelar** (RN-78):
  - "Solo esta sesión": cambia o cancela esa `ClassSession`.
  - "Esta y las siguientes": se corta la serie un día antes y se crea una serie nueva con los cambios.
  - Al cancelar una sesión con reservas, esas reservas pasan a `class_canceled` y se notifica a los socios.
- **Reservar** (RN-79):
  - Solo socios cuyo plan esté en los planes permitidos de la actividad y cuya suscripción esté en un estado con acceso. Los invitados no reservan.
  - **D-64:** la reserva se abre y se cierra, y la cancelación se permite, según los tres tiempos de la sucursal (`ClassSettings`); ya no "hasta la hora de inicio". Cancelar libera el lugar. Límites numéricos y fórmula de corte: **propuesta** en doc 13 §7 y en el contrato.
  - El cupo se controla de forma atómica: bloquear la sesión, contar las reservas confirmadas y rechazar con `CLASS_FULL`.
  - Sin sanciones ni lista de espera. **La reserva no se liga al acceso** ni garantiza la clase.
- Roles: el owner crea salones y actividades; manager y owner programan; recepción ve la lista de reservados.

---

## 14. Cobranza y CFDI — RN-57, RN-80

- **Folio** consecutivo por sucursal al confirmarse cada pago (por ejemplo `BW-CENTRO-000123`), con la referencia de Stripe, comisión, neto, depósito y tipo de tarjeta. Sin cambios.
- **CFDI:** el anexo da derecho al socio a su CFDI dentro del mes. Mientras no haya integración, se necesita un **export mensual**: pagos con folio, socio, concepto, total, base, IVA y forma de pago (crédito o débito). Con él, el hotel factura en N-Fact y arma la factura global. La integración automática sigue como deuda técnica.

---

## 15. Tareas programadas (Celery)

| Tarea | Frecuencia | Qué hace |
|---|---|---|
| Generar cargos mensuales | Diaria (en `window_start_day`) | Crea los `Charge` del periodo según los conceptos `monthly` y la renovación |
| Reintentos de cobro | Diaria (en `retry_days`) | Intenta los cargos `scheduled` y `failed` |
| Cierre de ventana | Diaria | Pasa a `overdue` los cargos sin pagar al terminar la ventana; aplica la gracia y el modo de fallas |
| Fin de gracia | Diaria | `past_due → overdue` |
| Vencimiento de reconexión | Diaria | `suspended → canceled` al pasar la fecha límite |
| Fin de baja | Diaria | `canceling → canceled` |
| Checkouts vencidos | Cada hora | Descarta los `pending_payment` de más de 24 h y libera cupo |
| Vencimiento del plan por visitas | Diaria | Marca como vencidos los planes con `valid_until` pasado |
| Reinicio de pases de invitado | Mensual (día 1) | Reinicia el contador del mes, o se calcula al vuelo |
| Compensación por cierres | Al terminar un cierre | Aplica RN-74 si se superan 7 días continuos |
| Cargos anuales | Diaria | Mantenimiento u otros conceptos `yearly`, si existen |

Todas las tareas deben ser **idempotentes**: si corren dos veces no duplican cargos ni transiciones.

---

## 16. Endpoints que necesita el front

Lista orientativa, agrupada por las historias de los backlogs. Los nombres son una propuesta.

**App del socio**

| Endpoint | Historia |
|---|---|
| `GET /gyms/{id}/plans` (tipo, cupo, áreas, conceptos) | APP-101, APP-103 |
| `POST /plans/{id}/quote` (desglose con prorrateo) | APP-102 |
| `GET /contracts/current` (contrato, anexo, aviso, con versión) | APP-105 |
| `GET /me/onboarding` (checklist del alta) | APP-108 |
| `GET /me/memberships` (estado, motivo y detalle de §11) | APP-201 a APP-203 |
| `POST /access/qr` (QR propio + QR de invitados) | APP-204 |
| `GET/POST /me/devices` (dispositivo activo, cambio con código) | APP-205 |
| `GET /subscriptions/{id}/charges` | APP-302 |
| `POST /me/payment-method` (SetupIntent) | APP-303 |
| `POST /subscriptions/{id}/reconnect` | APP-304 |
| `POST /subscriptions/{id}/extend` (día extra) | APP-305 |
| `POST /subscriptions/{id}/cancel-request`, `/revoke`, `/reactivate` | APP-401 a APP-404 |
| `GET/POST /me/guests`, `/me/guest-passes` | APP-501 a APP-503 |
| `GET /gyms/{id}/sessions`, `POST/DELETE /sessions/{id}/reservations` | APP-601 a APP-603 |

**Portal**

| Endpoint | Historia |
|---|---|
| CRUD `plans`, `charge-concepts`, `billing-rules`, `refund-cases` | ADM-301 a ADM-305 |
| CRUD `access-areas`, `access-points`, `closures` | ADM-306, ADM-307 |
| CRUD `rooms`, `activities`, `session-series`; editar o cancelar `sessions` | ADM-401 a ADM-405 |
| `staff/subscriptions/{id}`: `cancel-finish`, `rescind`, `reconnect`, `refund` | ADM-101 a ADM-107 |
| `staff/assisted-enrollment/*` (código, datos, consentimiento, checkout, estado del pago) | ADM-201 |
| `staff/access/remote-open`, `staff/access/manual-entry`, `staff/access/live` | ADM-205 a ADM-207 |
| `staff/payments`, `staff/billing/period`, `staff/billing/risk`, `staff/billing/export` | ADM-501 a ADM-504 |

**Errores:** usar un formato uniforme `{ "code": "...", "message": "...", "detail": {...} }`, con los códigos de §11 y además `PLAN_FULL`, `CLASS_FULL`, `HAS_PENDING_CHARGES`, `OUTSIDE_RECONNECTION_WINDOW`, `REVOCATION_EXPIRED` y `SERVICE_ALREADY_USED`.

---

## 17. Pruebas mínimas (casos límite)

1. Alta el día 15 → prorrateo 16/30. Alta el día 31 → 1 día. Alta el día 1 → mes completo.
2. `same_charge`: tres fallas entre el día 1 y el 5 → `suspended` el día 5, sin cargo en el mes siguiente.
3. `distinct_months`: fallas en enero, febrero y marzo → `suspended` en marzo, sin cargo de abril. Pago en febrero → `active` y contador en 0.
4. `void_on_suspend` en true y en false, y su efecto en la reconexión.
5. Reconexión el 30 de diciembre con `calendar_year` → válida. El 2 de enero → `canceled`, exige inscripción.
6. Baja pedida 11 días antes del día 1 → no se genera el cargo. Pedida 9 días antes → se cobra un periodo más.
7. Revocación en el día hábil 10 sin check-ins → permitida. Con un check-in → `SERVICE_ALREADY_USED`.
8. Dos altas simultáneas por el último lugar del plan → solo una pasa.
9. Plan por visitas: 2 entradas principales el mismo día → quedan 8. Entradas a áreas interiores → no restan. Día extra → `valid_until + 1`.
10. Invitado: el segundo ingreso principal del mismo día se rechaza. Socio suspendido → su invitado tampoco entra. Tercer pase en el mes → rechazado.
11. Sauna a las 22:01 → `OUTSIDE_HOURS`. Gym a las 3:00 → permitido.
12. Cierre de 8 días continuos → compensación aplicada. Cierre de 7 días → sin compensación.
13. Sesión empalmada en el mismo salón → rechazada. Reserva en una sesión llena → `CLASS_FULL`. Plan no permitido → rechazado.
14. Rescisión → acceso negado de inmediato, también en el gateway tras sincronizar.
15. Tareas ejecutadas dos veces el mismo día → sin cargos ni transiciones duplicadas.

---

## 18. Pendientes del cliente que afectan la configuración de Bellwort

Ver `preguntas a cliente de membresias.md`. Programar todo como configuración, sin valores precargados (D-53). Solo cambia lo que capture Bellwort.

| # | Pendiente | Campo afectado |
|---|---|---|
| 1 | Qué es una "falla" | `failure_mode` |
| 2 | Si se anulan los cargos al suspender | `void_on_suspend` |
| 3 | Baja definitiva o suspensión con reconexión | Flujo de §6 |
| 4 | Costo de la reconexión | Concepto `reconexion` |
| 5 | "Año natural" = enero a diciembre | `reconnection_reference` |
| 6 | Si existe una pausa voluntaria | Posible estado futuro |
| 7 | Renovación automática o plazo fijo | `renewal_mode` |
| 8 | Casos y porcentajes de reembolso | `RefundCase` |
| 9 | Si el plan de 10 días paga inscripción | Conceptos del plan |
| 10 | Si los huéspedes pagan el plan de 10 días | §9.4 |
| — | Finalizar la baja en mostrador (conflicto con el anexo) | `finish_cancel_at_desk` |

Pendientes técnicos internos:

- Cómo compensar cierres en planes mensuales (§10).
- Notificaciones por correo y en la app para cierres y clases canceladas (T6).
- Motor de cobros propio o Stripe Billing (T1). Todo este documento asume **motor propio**. Si se elige Stripe Billing, §4 y §15 cambian.
- **Stripe Connect: pendiente de decisión (D-51, 21 de noviembre de 2026).** No implementarlo. Mientras tanto se conserva la integración de Stripe que ya existe (`staff/tenant/stripe/`).

## Paquete de un solo gimnasio: experiencia del owner — pendiente de implementar

Decisión del usuario: la capacidad contratada del tenant determina si el portal ofrece una experiencia de un solo gym o de múltiples gyms. No deducir el modo únicamente del número de sucursales creadas.

Contrato propuesto, pendiente de confirmar/implementar en el contexto de tenant (por ejemplo GET /api/me/): gym_limit, gym_count, gym_management_mode (single/multi), primary_gym_id y can_create_gym. El backend calcula estos valores a partir del paquete y las asignaciones autorizadas; los nombres definitivos quedan por acordar.

- Paquete con límite de un gym y gym existente: abrir directamente /admin/gimnasios/{id}, con su ID autorizado. Mostrar «Configurar mi gimnasio»; no volver a ofrecer creación.
- Paquete con límite de un gym y sin gym: dirigir a /admin/gimnasios/nuevo para configurar el primero.
- En modo single, no mostrar la barra lateral de administración de cadena, el selector/listado de gimnasios ni el dashboard agregado que únicamente indicaría «1 gimnasio». Diseñar navegación propia del gym para conservar socios, operación, horarios, personal, planes y cobros, además de sesión y ayuda. No basta con cambiar la redirección: también debe adaptarse el shell. La distribución final de esta navegación está pendiente de diseño.
- Si se abre /admin/gimnasios manualmente en modo single, redirigir a configurar el gym existente o crear el primero, según el contexto confirmado.
- Paquete multi: mantener listado, navegación de cadena y dashboard agregado aunque todavía tenga solo un gym creado.
- El backend valida el límite al crear, incluso ante peticiones concurrentes. El front no autoriza por ocultar botones ni acepta capacidades o tenant arbitrarios del navegador.
- Si un paquete single tiene más de un gym por migración o reducción del paquete, devolver una discrepancia explícita: no elegir uno arbitrariamente ni eliminar/ocultar definitivamente registros. Definir conteo de suspendidos/archivados y reglas de cambio de paquete.
- Si falla la consulta del contexto, mostrar error recuperable; no inferir modo single, acceso autorizado ni permiso para crear.
- Alcance: owner. Los destinos operativos de manager/recepción y la consola de superadmin se mantienen sujetos a sus propias reglas.

Criterios de validación pendientes: single con cero/uno, multi con uno/varios, URL directa del listado, límite concurrente, cambio de paquete y respuesta inconsistente. Esta anotación no implementa la bandera, el endpoint, la redirección ni el nuevo shell.
