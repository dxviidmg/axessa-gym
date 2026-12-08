# Backlog — app-gympartner (socios, invitados, visitantes)

> Actualización v1.2 (D-55): [Planes, cobros e invitados](09-Planes-cobros-e-invitados-v1.2.md). Prevalece sobre las propuestas previas de cambiar planes vendidos, mes calendario obligatorio, pérdida del invitado por saldo del titular o suspensión antes de agotar gracia. Frontend y mocks disponibles; endpoints nuevos siguen propuestos.
**Base:** `00-Documento-maestro-reglas-de-negocio.md` v1.1 · **Fecha:** 17 de noviembre de 2026
**Código:** `axessa-gym/app/gimnasios/*`, `app/sign-in/*`

## Cómo leer este backlog

| Prioridad | Significado |
|---|---|
| **P0** | Necesario para abrir Bellwort |
| **P1** | Poco después de abrir |
| **P2** | Después; opcional para Bellwort |

| Dependencia | Significado |
|---|---|
| **API** | Requiere un endpoint nuevo o modificado en el backend Django. Mientras no exista, se puede trabajar con mocks. |
| **⚠️ Cliente** | La regla depende de una respuesta del cliente. Se construye como configurable y la UI no debe fijar el valor. |

Reglas transversales (de `CLAUDE.md`):

- Sistema visual de Bellwort y componentes de `globals.css`.
- **El front no calcula montos ni decide acceso**: muestra lo que responde el backend.
- No mostrar controles que aparenten funcionar sin integración.

---

## Estado actual (ya implementado)

| Pantalla | Archivo |
|---|---|
| Inicio de sesión Clerk (correo, contraseña y Google) con nombre de cadena | `sign-in/[[...sign-in]]/page.tsx` |
| Lista y detalle de gimnasios | `gimnasios/gym-list.tsx`, `[id]/gym-view.tsx` |
| Inscripción: elegir plan, datos, aceptar términos, guardar tarjeta en Stripe, finalizar | `[id]/enroll-form.tsx`, `gym-view.tsx` |
| Mi acceso: estado, QR con cuenta regresiva, aviso de validación pendiente | `gimnasios/access.tsx` |

---

## E0. Base y deuda del front actual

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-001 | Ampliar los tipos de `use-api.ts`: `verification_status` con `rejected`; estados de suscripción `pending_payment`, `active`, `past_due`, `overdue`, `suspended`, `canceling`, `canceled`, `rescinded`; `suspension_reason`; tipo de plan; visitas restantes; vigencia. | 4.1, RN-13 | P0 | API |
| APP-002 | Quitar la constante `QUIET` de `access.tsx` y las clases largas del botón "Seleccionar plan" de `enroll-form.tsx`. Usar `.quiet` y `.primary`. | CLAUDE.md | P0 | — |
| APP-003 | Destino después de iniciar sesión: con una sola membresía entra a Mi acceso; con varias, selector; sin membresía, catálogo de planes. Debe basarse en datos autenticados. | 03-Validación §2 | P0 | API |
| APP-004 | Pendientes de inicio de sesión: recuperación de contraseña real, pasos adicionales de Clerk y mensajes de error amigables. | D-02 | P0 | — |
| APP-005 | Passkeys con Clerk. | D-02 | P2 | — |
| APP-006 | Branding de la cadena desde el backend (por dominio o slug) en lugar de `NEXT_PUBLIC_CHAIN_NAME`. | 03-Validación §1 | P1 | API |

## E1. Catálogo de planes e inscripción

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-101 | El catálogo muestra planes **por tipo**: mensual ($2,800) y **por visitas** (10 visitas en 10 días, $1,000). Las tarjetas no deben usar `enrollment_fee` ni `maintenance_fee` fijos del gym. | RN-66, RN-68 | P0 | API |
| APP-102 | Desglose **calculado por el backend**: conceptos que aplican al plan (inscripción, primer periodo **prorrateado**, mantenimiento solo si existe) y total de hoy. Eliminar el cálculo `enrollment_fee + monthly_price` del front. | RN-09, RN-20, RN-66 | P0 | API |
| APP-103 | Estado **"Sin lugares disponibles"** cuando el plan llegó a su cupo, con el botón deshabilitado y el motivo visible en texto. | RN-67 | P0 | API |
| APP-104 | Condiciones clave antes de pagar: cobro del día 1 al 5, aviso de 10 días para cancelar, renovación, que el servicio inicia con el pago y que el acceso requiere validación en mostrador. | RN-06, RN-17, RN-27, RN-61 | P0 | API, ⚠️ renovación |
| APP-105 | Reemplazar la casilla genérica por la **aceptación del contrato + anexo + aviso de privacidad**: ver el texto con su versión, aceptar cada uno y firmar. Debe registrar versión, fecha y canal. | RN-06, RN-10 | P0 | API |
| APP-106 | **Checkout único** que sirva para los dos canales: abrirlo desde una liga o un QR del alta asistida, con su caducidad de 24 h y un mensaje si ya caducó. | RN-05 | P0 | API |
| APP-107 | **Retomar inscripción**: si hay un alta en `pending_payment` vigente, ofrecer continuar en lugar de empezar otra. | RN-05 | P1 | API |
| APP-108 | **Estado de tu alta**: checklist de cuenta ✓, pago ✓ y validación en mostrador pendiente, con instrucciones (identificación oficial y foto). Reutilizar el bloque rojo de `03-Validación`. | RN-11, RN-14 | P0 | API |
| APP-109 | Aviso de revocación: durante los primeros 10 días hábiles, mostrar que puede cancelar sin penalización si no ha usado el servicio. | RN-62 | P1 | API, ⚠️ reembolso |

## E2. Mi acceso

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-201 | Título y mensaje por **estado y motivo**, sin depender solo del color: en gracia (puede entrar y debe actualizar su tarjeta), morosa, suspendida (con botón de reconexión, APP-304), baja programada ("puedes entrar hasta el [fecha]"), cancelada, rescindida, identidad rechazada ("acude a recepción") y mantenimiento vencido. | 4.1, RN-15, RN-20 | P0 | API |
| APP-202 | "Fuera de horario" y "área cerrada" según las **áreas** del plan: mostrar qué áreas están abiertas ahora y sus horarios (gym 24 h; demás áreas de 9 a 22). | RN-72, RN-73 | P0 | API |
| APP-203 | **Plan por visitas**: visitas restantes, fecha de vencimiento y botón para comprar un **día extra** (APP-305). | RN-68, RN-69 | P0 | API, ⚠️ visita extra |
| APP-204 | **QR del invitado**: si el socio tiene un pase de invitado para hoy, mostrar los dos QR (el suyo y el del invitado) con su nombre y su propia cuenta regresiva. | RN-70 | P0 | API |
| APP-205 | **Un solo dispositivo**: si el acceso está activo en otro teléfono, mostrar "Tu acceso está activo en [dispositivo]" con la opción de activarlo aquí (código al correo; límite de un cambio cada 24 h). | RN-44 | P1 | API |
| APP-206 | Avisos de **cierres programados** (48 h antes) en Mi acceso. | RN-73 | P1 | API |
| APP-207 | Comportamiento sin internet: mensaje claro de que se necesita conexión para generar el QR. | RN-42 | P0 | — |

## E3. Membresía y pagos

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-301 | Pantalla **Membresía**: plan, estado, inicio, próximo cobro (ventana del 1 al 5), renovación y versión de contrato aceptada. | RN-10, RN-17 | P0 | API |
| APP-302 | **Historial de cargos y pagos**: concepto, monto, estado del cargo, folio y liga al recibo. | RN-57, RN-81 | P0 | API |
| APP-303 | **Actualizar tarjeta** (Stripe, componente seguro) y **completar verificación bancaria** cuando un cargo esté en `requires_action`. Mostrar las fallas acumuladas y el riesgo de suspensión. | RN-21, RN-81 | P0 | API |
| APP-304 | **Reconexión**: desde `suspended`, ver el monto (o que no se cobra inscripción), pagar y volver a activa. Fuera de la ventana, explicar que se requiere una inscripción nueva. | RN-63, RN-64 | P0 | API, ⚠️ costo y ventana |
| APP-305 | **Comprar día extra** para el plan por visitas, las veces que se necesite. | RN-69 | P0 | API |
| APP-306 | **Documentos aceptados**: contrato, anexo y aviso de privacidad con su versión y fecha. | RN-10 | P1 | API |
| APP-307 | Facturación: mostrar el folio y cómo solicitar el CFDI dentro del mes (liga al portal de autofactura o instrucciones). | RN-80 | P0 | ⚠️ proceso del hotel |

## E4. Cancelación

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-401 | **Solicitar baja** desde la app: mostrar el aviso de 10 días, la fecha efectiva y que no se devuelve el tiempo no devengado. Registrar la fecha de la solicitud. | RN-27, RN-29, RN-32 | P0 | API |
| APP-402 | Estado posterior a la solicitud: "Baja solicitada — finalízala en mostrador" o "Baja programada hasta el [fecha]", según la configuración. | RN-28 | P0 | API, ⚠️ conflicto con el anexo |
| APP-403 | **Revocación** dentro de 10 días hábiles sin uso: flujo propio, separado de la baja. | RN-62 | P1 | API, ⚠️ reembolso |
| APP-404 | Reactivar desde baja programada antes de que termine el periodo. | RN-33 | P1 | API |

## E5. Pases de invitado

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-501 | **Mis invitados**: contador de pases del mes (2, no acumulables) y lista de invitados registrados. | RN-70 | P0 | API |
| APP-502 | **Invitar**: elegir un invitado existente o registrar uno nuevo (nombre y correo) y elegir el día. El invitado recibe un correo para crear su cuenta. | RN-70 | P0 | API |
| APP-503 | Estado del invitado: identidad pendiente (debe pasar a mostrador), verificada o usada. | RN-11, RN-70 | P0 | API |
| APP-504 | App del invitado: crear cuenta, ver su estado de verificación y una pantalla que explique que su QR lo muestra el socio. | RN-70 | P0 | API |

## E6. Clases y reservas

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-601 | **Calendario de clases**: por día o semana, filtrable por salón. Cada sesión muestra actividad, instructor, horario y lugares disponibles. Solo se muestran las actividades que permite el plan. | RN-76, RN-79 | P1 | API |
| APP-602 | **Reservar** y **cancelar la reserva** hasta la hora de inicio. Aclarar que la reserva no garantiza la clase ni está ligada al acceso. | RN-79 | P1 | API |
| APP-603 | **Mis reservas** con su estado (confirmada, cancelada por mí, clase cancelada). | RN-78, RN-79 | P1 | API |
| APP-604 | Aviso cuando el gym cancela una sesión reservada. | RN-78 | P1 | API, T6 |

## E7. Huéspedes y pase de día

| ID | Historia | RN | Prio | Dep. |
|---|---|---|---|---|
| APP-701 | Flujo de huésped: inscripción directa al plan por visitas (sin plan mensual), con los mismos pasos de identidad. | RN-71 | P0 | ⚠️ Cliente |
| APP-702 | **Pase de día** (producto opcional): compra en línea, con o sin tarjeta MIFARE, guardando la tarjeta bancaria en la modalidad con tarjeta. Mostrar el estado del pase. | RN-34 a RN-38 | P2 | API |

---

## Orden sugerido

1. **E0** (tipos y deuda) y **E1** (inscripción correcta).
2. **E2** (Mi acceso con todos los estados) y **E3** (pagos, tarjeta, reconexión, día extra).
3. **E4** (cancelación) y **E5** (invitados).
4. **E6** (clases).
5. **E7**.

**Estado front (29 de noviembre de 2026):** APP-303 (actualizar tarjeta) y APP-304 (pagar saldo y reconexión) tienen pantallas, contrato propuesto y mocks. Se publican cuando se active la bandera `NEXT_PUBLIC_GP_PAYMENT_RECOVERY` (docs/18 §9). Falta la verificación bancaria en `requires_action` (APP-303) y el historial de cargos (APP-302).

**Estado front (29 de noviembre de 2026):** APP-601 a 603 (agenda de 7 días, reservar, cancelar y mis reservas) tienen pantalla, contrato propuesto y mocks. Se publican con la bandera `NEXT_PUBLIC_GP_CLASS_BOOKING` (docs/18 §14). APP-604 queda pendiente.
