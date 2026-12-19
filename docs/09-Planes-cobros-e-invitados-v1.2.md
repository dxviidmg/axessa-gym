# Planes, cobros e invitados — versión 1.2

Fecha: 22 de noviembre de 2026. Decisiones confirmadas por producto; complemento del documento maestro. Sustituye las propuestas de edición con nuevas versiones de un plan vendido y la exigencia de saldo del titular al entrar el invitado.

> **Actualización v1.3 (24 de noviembre de 2026, D-56).** Prevalece sobre lo que se contradiga abajo:
> - **Calendario de cobro de la sucursal** (`billing-calendar/`): solo días de intento; el primero es el corte. Falla del último intento → suspensión al terminar la gracia. Sin "fallas para suspender" ni conteo por meses.
> - **Gracia** = días después del último intento fallido.
> - **Visitas** limitables en ambos tipos (por mes o por vigencia). El periodo de invitados ya no se pregunta: se deduce.
> - **Inscripción y mantenimiento** en ambos tipos, Sí/No, $0 válido. Mantenimiento anclado al alta (primer corte después del alta en mensualidad), no a la inscripción: resuelve el pendiente 2.
> - **Bloqueo con el primer socio inscrito**, aunque pague $0: resuelve el pendiente 1. Estados borrador / en venta / ya no se ofrece.
> - **Cambio de precio programado** (`price-changes/`): solo precio; actuales opcional; plazo forzoso conserva precio hasta cumplirlo.
> - Las "políticas de cobro" desaparecen de la interfaz; el plan lleva `PlanBillingRules` sin nombre.

## Qué configura el owner

Un solo flujo **Crear plan**: nombre y forma de pago → precio, cobros y beneficios → reglas de cobro → revisión. La mensualidad o el pago único se elige una sola vez. Inscripción y mantenimiento se agregan dentro del plan, no mediante tres altas obligatorias. Las entidades técnicas siguen existiendo internamente.

Todo comienza vacío. Cero es un precio válido y distinto de un campo vacío: el producto debe existir aunque no cobre. No se solicita un cargo de cero a Stripe. Los importes se presentan en MXN y se envían en centavos.

### Venta y edición

- Antes de la primera venta pagada: se puede editar.
- Después de una venta pagada: el plan queda bloqueado, incluidos precio, beneficios, cobros y reglas. No se permite modificarlo indirectamente editando una política o concepto compartido.
- Puede **dejar de ofrecerse**: ya no admite ventas nuevas; conserva las condiciones y derechos de quienes lo compraron.
- Para cambiarlo se usa **Duplicar como nuevo plan**. La copia requiere nombre y revisión; solo afecta ventas futuras. Impacto: **0 socios actuales**.
- El servidor comprueba el bloqueo al guardar, incluso si ocurrió una venta mientras el formulario estaba abierto. El frontend muestra el conflicto y conserva la captura.
- Reutilización solo dentro de la misma sucursal, mediante copia explícita de configuración. Nunca se propagan cambios a planes vendidos.

### Cobro y mantenimiento

- Mensualidad: cobro automático, ventana y reintentos; plazo forzoso opcional por plan con meses, penalización y continuación mensual o terminación.
- Al inscribirse entre cortes se cobra prorrateo hasta el día anterior al siguiente corte; después se cobra el mes completo. Ejemplo: alta el 18 y corte el 1. El backend debe cotizar importes y fechas; el front no inventa un total.
- Alcanzar el número de fallas **no cancela los días de gracia**. Mientras haya gracia, el socio conserva acceso por esta regla; otras restricciones independientes siguen aplicando.
- Pago único: vigencia en días o meses; puede limitar accesos del titular. No aplica reintentos ni suspensión por falta de mensualidad.
- Inscripción y mantenimiento son opcionales por plan, incluido pago único. El mantenimiento deja de generar cargos al vencer el plan; no borra deudas anteriores.
- Primer mantenimiento: **siguiente corte después de pagar la inscripción + X meses**. Después se repite cada N meses definidos en el plan. Ejemplo: inscripción 18/noviembre, siguiente corte 1/diciembre, desplazamiento de 3 meses → 1/marzo.
- Reconexión: preguntar primero si existe; mostrar periodo y precio solo si la respuesta es sí. Puede costar $0.
- Días extra: solo para pago único vencido; corren desde el pago, sin máximo de compra, precio por día del plan. **No agregan accesos del titular ni pases de invitado**.

### Invitados: reserva independiente del saldo posterior

El plan pregunta si incluye invitados, cuántos y en qué periodo: durante la vigencia de pago único o por ciclo mensual. No se confunden con los accesos comprados por el titular.

1. Al crear una invitación, el servidor valida vigencia del plan, al menos un acceso disponible del titular cuando su plan es limitado y cupo disponible de invitaciones. Reserva un pase de invitado de forma atómica e idempotente.
2. La invitación queda pendiente del registro y la validación del invitado en recepción. No habilita QR solo por capturar nombre o correo.
3. Con registro, validación y autorización del servidor, la página del titular muestra su QR y el QR dinámico de su invitado, identificado por nombre.
4. Si el titular usa su último acceso, su saldo pasa a cero y su propio QR deja de estar disponible. La invitación reservada **se conserva**, incluso si todavía está pendiente de registro o validación.
5. El ingreso del invitado valida su pase autorizado, vigente, no usado, no cancelado y el área permitida. **No vuelve a exigir saldo positivo del titular**. Una suspensión de seguridad puede revocar la autorización; agotar accesos no.
6. La entrada principal del invitado consume su pase una vez. No descuenta nuevamente accesos al titular. El servidor controla concurrencia, caducidad y reutilización del QR.

Ejemplo: titular con 1 acceso y 1 invitación → reserva invitación → invitado se registra y se valida → aparecen 2 QR → entra titular y queda en 0 → entra invitado con su pase reservado → pase usado.

## Pantallas y mensajes

- Planes: lista vacía, crear, editar antes de venta, consultar bloqueado, duplicar y dejar de ofrecer con confirmación de impacto. Un formulario por pasos conserva los datos al volver.
- Revisión: precio mensual o único, inscripción, mantenimiento y su regla, invitados, días extra, gracia, baja y plazo. El importe exacto de hoy y las fechas requieren una cotización del servidor con la fecha de contratación.
- Mi acceso: tarjetas independientes **Mi acceso** y **Invitado · nombre**. Si el titular agota saldo: “Ya usaste tus accesos. Tu invitación reservada se conserva”. No ocultar el pase del invitado.
- Invitación pendiente: “Tu invitado debe completar su registro y validarse en recepción”. Acción “Actualizar estado”.
- QR del invitado: solo por autorización del servidor; temporizador, solicitar otro al vencer y estados usado, vencido o cancelado. Un fallo de invitaciones no debe bloquear la tarjeta del titular.
- Ayudas y errores asociados al campo, foco al avanzar, botones deshabilitados al enviar, anuncio de carga/error. Tema propio del portal: Inter, fondo claro, tarjetas y modo oscuro existente.

## Guía de configuración

Orden de producto: datos generales → crear al menos un plan (incluye cobros y reglas) → contrato/privacidad → pagos → configurar accesos controlados y asignar los planes permitidos. Personal y hardware según sus responsables. No exigir crear áreas antes del plan. Los estados de activación y los pasos obligatorios siguen siendo autoridad del servidor; la migración del contrato de la guía se coordina con backend.

## Datos y contratos

| UI | Dato requerido |
|---|---|
| Nombre, forma de pago, precio | Plan: nombre, tipo, precio en centavos |
| Cupo y accesos del titular | Límite de socios opcional; accesos opcionales y vigencia |
| Inscripción | Producto propio, nombre e importe; ausencia distinta de cero |
| Mantenimiento | Producto, importe, intervalo, meses desde siguiente corte; corte |
| Reglas mensuales | Ventana, reintentos, gracia, fallas, baja, plazo, reconexión |
| Días extra | Habilitado y precio por día; no repone créditos |
| Invitados | Cantidad y periodo; reserva individual identificable |
| Plan vendido | Contador de ventas pagadas del servidor; snapshot inmutable |
| Dejar de ofrecer | Indicador de disponible para nuevas ventas |
| Pase de invitado | Titular, invitado, estado de registro/validación, autorización, vigencia y consumo |
| QR | Token de corta duración y expiración devueltos por el servidor |

Los contratos nuevos se registran como **propuesta** en `api/openapi.yaml`, con fixtures y MSW. No representan backend implementado. El prototipo no cobra ni abre puertas. Los QR de los mocks tienen prefijo DEMO y no son credenciales reales.

## Pendientes explícitos

1. ¿Una inscripción completada en un plan de $0 bloquea también el plan? Por ahora no se equipara a venta pagada sin confirmación.
2. Ancla del mantenimiento si no existe inscripción, si cuesta cero o si se paga exactamente el día de corte. No inventar fechas.
3. Generación de nuevos cargos al alcanzar fallas máximas durante gracia: confirmar si se detiene entonces o al terminar la gracia. El acceso conserva su gracia en ambos casos.
4. Fecha de vencimiento de la reserva, devolución de cupo al cancelar y renovación de cupos no usados. Backend debe devolver fechas y permisos explícitos.
5. Confirmar renovación de oferta retirada y reglas de cancelación/suspensión ajenas al saldo.
6. Implementación Django: snapshots, bloqueo transaccional por venta, reserva atómica, autorización del invitado tras recepción, consumo único, cotización y firma/expiración real de QR.

## Estado de entrega

Frontend y contratos de demostración: en esta entrega. Cobro, prorrateo exacto, autorización física, validación presencial y persistencia productiva: requieren backend. No se han implementado enviando solo cambios al frontend.

## Verificación de esta entrega

- Rama: `develop-fco`.
- Planes: `/admin/modulos/planes`; guía de sucursal agrupa plan, reglas y cobros sin alterar la autorización de activación del servidor.
- Invitados: dentro de Mi acceso, independientes del QR del titular. Mocks cubren pase autorizado con saldo cero, registro/validación pendientes, uso, vencimiento y cancelación.
- 75 pruebas de reglas y contratos aprobadas; TypeScript y lint de archivos intervenidos aprobados.
- El build de producción no se pudo concluir: primero falló la descarga de fuentes y, al reintentar con red, Turbopack falló al crear su proceso para CSS. El lint global también reporta errores anteriores fuera del alcance. No se afirma una validación visual autenticada ni una integración Django terminada.
