# Revisión UI/UX de GymPartner · Bellwort — v1

Fecha: 29 de noviembre de 2026.

Estado: **revisada e implementada en el front** (29 de noviembre de 2026, ver §8). Hay tres contratos nuevos en propuesta y tres puntos abiertos para producto (§9).

## 1. Alcance y evidencia

Entrada: `http://app.localhost:3000/demo`, perfil **Socio · GymPartner**.

Se recorrió visualmente el escenario sin membresía: listado de gimnasios, sucursal en preparación, planes de Unión, formulario de inscripción, validación de aceptación, pago simulado y regreso tras un cobro rechazado. No hubo cargos reales.

Se revisaron también `app/gimnasios/access.tsx` y `app/gimnasios/guest-passes.tsx`. Los hallazgos de estos componentes son de código; no equivalen a validar sus pantallas en ejecución.

La revisión visual de los demás escenarios y del tamaño móvil quedó pendiente: primero la revisión automática bloqueó la observación por límite de uso y, al retomar, el navegador agotó el tiempo de sincronización. No se midieron relaciones de contraste ni se certificó accesibilidad.

## 2. Identidad que debe conservarse

Este subdominio corresponde a Bellwort. Conservar negro, blanco, grises y la tipografía propia de GymPartner. No trasladar automáticamente la paleta ni el tema del portal administrativo.

En las pantallas observadas, las acciones principales blancas destacan sobre el fondo negro y los campos tienen fondo y borde distinguibles. La mejora debe centrarse en jerarquía, claridad del contenido y continuidad del flujo.

- Acción principal: superficie sólida blanca y texto negro en tema oscuro.
- Acción secundaria: borde visible, etiqueta explícita y menor peso visual.
- Enlaces: apariencia reconocible como enlace; no confundirlos con texto descriptivo.
- Información económica: tamaño y contraste suficientes, sin relegar cargos importantes a texto tenue.
- QR: negro sobre blanco, con margen libre, identidad del titular o invitado y vigencia explícitas.
- Estados: texto e iconos además del color. Cualquier uso semántico de color debe conservar la identidad y verificarse en ambos temas.

## 3. Hallazgos comprobados en pantalla

| ID | Prioridad | Hallazgo | Ajuste propuesto | Criterio de aceptación |
| --- | --- | --- | --- | --- |
| GP-UX-01 | Alta | La aceptación menciona términos y privacidad, pero no ofrece enlaces para consultarlos. | Vincular los documentos correspondientes desde la sección de aceptación. | Se pueden abrir y leer antes de aceptar; volver no borra el formulario. |
| GP-UX-02 | Alta | El resumen presenta el total de hoy y el mantenimiento anual, pero no fechas de siguientes cobros. | Mostrar monto y fecha del próximo cobro recurrente y del mantenimiento, según las condiciones del plan. | Antes de continuar, el socio identifica qué paga hoy y cuándo y cuánto pagará después. No inventar fechas si falta información. |
| GP-UX-03 | Alta | Tras simular un cobro rechazado, se vuelve al paso de selección del plan. | Mantener el contexto y ofrecer “Reintentar pago”, con opción secundaria para cambiar plan. | No es obligatorio volver a elegir el mismo plan. Verificar también conservación de los datos capturados; esta pérdida no se comprobó en la revisión. |
| GP-UX-04 | Media | Zapopan muestra “Próximamente” y el mismo botón “Entrar” que una sucursal disponible. Al abrirla sí bloquea la inscripción correctamente. | Usar “Ver información” para la sucursal en preparación y “Ver planes” para el socio sin membresía en una sucursal activa. | La etiqueta anticipa el destino y no sugiere que ya se puede acceder al gimnasio. |
| GP-UX-05 | Media | El listado anuncia “Desde $650”, aunque dentro existe un plan Estudiante de $520. | Mostrar el mínimo con sus condiciones o aclarar que $650 corresponde a la tarifa general. | Listado y detalle no presentan una discrepancia sin explicación. |
| GP-UX-06 | Media | La explicación del mantenimiento y del pago aparece en texto pequeño y tenue dentro del resumen. | Separar los cargos en filas legibles y reservar el texto secundario para explicaciones auxiliares. | Costos y fechas se leen fácilmente sin depender de una nota de menor jerarquía. Medir contraste al implementar. |

También se observó que la inscripción actual comunica dos pasos antes del pago simulado. No dar por implementado el flujo original de cinco pasos: reconciliar el recorrido actual con el alcance vigente del documento 04 antes de ampliar el formulario.

## 4. Hallazgos encontrados en código

Fuente principal: `app/gimnasios/access.tsx`, función `titleFor`.

| ID | Prioridad | Comportamiento actual | Ajuste propuesto | Verificación pendiente |
| --- | --- | --- | --- | --- |
| GP-UX-07 | Media | El motivo `outside_hours` se titula “Gimnasio cerrado”. | Si la restricción corresponde al plan, mostrar “Fuera del horario de tu plan”. Distinguirlo del cierre real de la sucursal. | Probar ambos motivos y mostrar el horario aplicable cuando esté disponible. |
| GP-UX-08 | Media | `maintenance_unpaid` comparte el título “Tu membresía venció” con otro motivo de bloqueo. | Mostrar “Mantenimiento pendiente” cuando esa sea la causa y explicar cómo resolverlo. | Confirmar que el título y la explicación corresponden a la causa real. |

El código contiene el aviso de validación presencial con identificación oficial y bloqueo del QR, así como componentes separados para el QR del titular y del invitado. Su existencia no confirma todavía la presentación visual ni el funcionamiento completo de esos recorridos.

## 5. Referencias reales de ScreensDesign

Las referencias se consultaron y sus imágenes se inspeccionaron durante esta revisión. Son ejemplos de patrones; no constituyen una auditoría automática de Axessa ni prueban mejoras de conversión.

- [SHRED · Gym Check-in](https://screensdesign.com/apps/shred-gym-home-workouts/?vs=77756&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens): distingue una acción principal sólida de una alternativa con borde sobre fondo oscuro. Adoptar la jerarquía, sin copiar su naranja.
- [Nike Training Club · Pase](https://screensdesign.com/apps/nike-training-club-wellness/?vs=109701&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens): QR negro sobre blanco como elemento protagonista, con nombre e información secundaria separados. Es compatible con la dirección monocromática de Bellwort.

## 6. Validación pendiente

- Pago aprobado y cancelado: retorno correcto, conservación de contexto y mensajes.
- Primera visita: aviso visible, identificación aceptada y ausencia de QR utilizable antes de validar.
- Titular activo: generar QR, cuenta regresiva, vencimiento, regeneración y error al solicitarlo.
- Invitado: registro pendiente, validación pendiente, autorización, vencimiento y consumo; comprobar el pase autorizado cuando el titular ya tiene saldo cero.
- Pago pendiente y horario restringido: causas claras y acciones de recuperación pertinentes.
- Móvil: desbordamientos, teclado, visibilidad de acciones, tamaños táctiles y orden de lectura.
- Accesibilidad: navegación por teclado, foco visible, asociación de errores, etiquetas y contraste medido.
- Tema claro, si está disponible: revisar contrastes y controles sin asumir que lo validado en oscuro aplica también.
- Login real con Clerk y checkout real: fuera de lo comprobado mediante esta demo.

## 7. Orden sugerido de trabajo

1. Acceso a documentos y transparencia de cargos (GP-UX-01 y 02).
2. Recuperación del pago conservando el contexto (GP-UX-03).
3. Etiquetas y causas de bloqueo (GP-UX-04, 07 y 08).
4. Coherencia de precios y legibilidad del resumen (GP-UX-05 y 06).
5. Completar los escenarios visuales pendientes y comprobar móvil y accesibilidad.

Todos los ajustes de este documento quedan como **propuestos y pendientes de implementar/verificar**. Esta entrega solo agrega documentación.

## 8. Respuesta e implementación (29 de noviembre de 2026)

| ID | ¿De acuerdo? | Qué se hizo |
| --- | --- | --- |
| GP-UX-01 | Sí | «Antes de pagar» ofrece «Leer contrato» y «Leer aviso de privacidad», que se abren en una ventana dentro del formulario. «Volver a mi inscripción» no borra nada. La casilla dice qué versión acepta el socio y la inscripción envía `accepted_documents`. Si los documentos no cargan, no se puede pagar y aparece «Reintentar». Contrato propuesto: `GET /api/gyms/{id}/legal-documents/`. |
| GP-UX-02 | Sí, con un cambio | El front no calcula fechas. Pide una cotización al servidor con `POST /api/plans/{id}/quote/` (propuesta; corresponde a APP-102 de docs/06 §16). El resumen muestra «Hoy» y «Después»: monto, fecha y frecuencia de cada cobro. Si no hay cotización, no se permite continuar y aparece «Reintentar». El mock usa una regla de ejemplo: siguiente mensualidad en un mes y mantenimiento el 15 de enero. La regla real sale del calendario de cobro de la sucursal y del prorrateo. |
| GP-UX-03 | Sí | El plan, los datos y la aceptación se guardan como borrador de la pestaña. Tras un cobro rechazado o un pago cancelado, el socio vuelve al paso 2 con todo conservado. Ve «Reintentar pago» como acción principal y «Cambiar plan» como secundaria. El borrador se borra cuando la membresía se crea. |
| GP-UX-04 | Sí | El botón dice «Ver planes» cuando el socio no tiene membresía, «Ver mi acceso» cuando ya la tiene y «Ver información» (secundario) en una sucursal en preparación. Esa sucursal muestra «Aún no abre inscripciones». |
| GP-UX-05 | Sí | La lista toma el precio más bajo y dice a qué plan corresponde, por ejemplo «Desde $520.00 al mes · Plan Estudiante · 3 planes disponibles». Antes usaba el primer plan de la lista. |
| GP-UX-06 | Sí | Cada cargo tiene su fila con monto legible. Inscripción y mantenimiento también aparecen como filas en las tarjetas de planes. El texto secundario usa `neutral-300` en vez de `neutral-400`. |
| GP-UX-07 | En parte | Según docs/06 §11, `outside_hours` es el horario del área o de la sucursal, no del plan. El título ahora es «Fuera de horario» y el horario viene en el mensaje. «Cerrado temporalmente» queda para `area_closed`. El escenario de la demo se cambió a «Sucursal fuera de horario». La restricción de horario por plan no existe en la regla de acceso (ver §9). |
| GP-UX-08 | Sí | El título es «Mantenimiento pendiente», con su propio escenario en la demo. Además, cada código de docs/06 §11 tiene su título: pago pendiente, suspendida, terminada, plan vencido, sin visitas, identidad rechazada, entre otros. `overdue` deja de decir «venció» y dice «Tienes un pago pendiente». El título de acceso lleva icono (candado o palomita), no solo color. |

**Revisión de los escenarios pendientes (§6)** en la demo a 390 px:
- Pago rechazado, cancelado y aprobado: el contexto se conserva y los mensajes son correctos.
- Lectura de documentos.
- Mantenimiento pendiente, fuera de horario, pago fallido e invitado autorizado.

En todos los casos no hubo desbordamiento ni errores en consola. Siguen fuera de la demo el contraste medido, la navegación completa con teclado, el tema claro, Clerk y Stripe reales.

## 9. Decisiones (29 de noviembre de 2026)

1. **Horario por plan: no existe.** Un plan no restringe horas. `outside_hours` es siempre el horario de la sucursal o del área, y la app lo muestra como «Fuera de horario». No se agrega ningún código nuevo a la regla de acceso.
2. **Invitados con el acceso bloqueado: no se reservan nuevos.** Mientras el titular no tenga acceso (pago, mantenimiento, suspensión o identidad), el servidor devuelve `can_invite: false` y el motivo en `reason`, y rechaza las reservas nuevas con 403 `HOST_ACCESS_BLOCKED`. Las invitaciones ya reservadas se conservan.
   - Esto quedó documentado en `GuestPasses` del OpenAPI y en el mock.
   - La app muestra siempre el `reason` del servidor.
3. **Pagar y actualizar tarjeta: hechos de una vez, detrás de bandera.** Los flujos completos ya existen, pero solo se ven con `NEXT_PUBLIC_GP_PAYMENT_RECOVERY=enabled` (`lib/features.ts`). Con la bandera apagada, los botones no aparecen y las pantallas dicen que hay que acudir a recepción. `npm run dev:demo` la enciende para revisarlos.

   | Causa del bloqueo | Botones |
   | --- | --- |
   | Pago pendiente (`overdue`, `payment_pending`) | «Pagar ahora» y «Actualizar tarjeta» |
   | Mantenimiento (`maintenance_unpaid`) | «Pagar mantenimiento» |
   | Suspendida (`suspended`) | «Reconectar mi membresía» y «Actualizar tarjeta» |
   | Sin tarjeta (`pending_card`) | «Agregar tarjeta» |
   | En gracia (`past_due` con acceso) | «Actualizar tarjeta» |

   - **Pagar** (`/gimnasios/{id}/pagar`, APP-304): muestra los conceptos, el total y, si es reconexión, la fecha límite. Desde ahí se paga en Stripe; al volver, `pay/finish` activa el acceso. Si el cobro se rechaza, vuelve con el saldo y el motivo.
   - **Tarjeta** (`/gimnasios/{id}/tarjeta`, APP-303): guarda la tarjeta en Stripe sin cobrar y aclara que eso no paga el saldo vencido.
   - Contratos propuestos:
     - `GET /api/me/memberships/{id}/pending-charges/`
     - `POST …/pay/` y `…/pay/finish/`
     - `POST /api/me/payment-method/` y `…/finish/`
     - Esquemas `PendingCharges` y `PaymentMethod`.
   - La demo agrega el escenario «Suspendido, puede reconectar». La pantalla de pago simulado sirve también para estos dos flujos.

   **Para publicar:**
   - Que el backend implemente esos endpoints.
   - Confirmar con el cliente el costo de reconexión: el mock usa $300 de ejemplo (docs/06 §6 ⚠️).
   - Compilar con la bandera encendida.

   **Pendiente en el mismo flujo:** la verificación bancaria de un cargo en `requires_action` (APP-303) y el historial de cargos (APP-302).

## 10. Aviso de validación en mostrador (29 de noviembre de 2026)

**Texto repetido.** Al volver de un pago aprobado aparecían dos bloques rojos con la misma instrucción: el aviso del pago y la tarjeta de acceso. Ahora el aviso solo confirma el pago («Pago recibido. Tu membresía quedó creada; solo falta tu validación en mostrador») y los pasos quedan en la tarjeta de acceso.

**Diseño.** Se compararon cuatro variantes en tema oscuro y claro:

| Variante | Diseño |
| --- | --- |
| A | Bloque rojo sólido, el actual |
| B | Fondo claro con letra y marco rojos |
| C | Tarjeta del tema con marco y acentos rojos |
| D | Banda roja superior |

**Decisión: variante C, reforzada con el encabezado de D** (a pedido del cliente: la C sola quedaba demasiado integrada).
- Encabezado rojo `#dc2626` a todo el ancho, con letra blanca: «Acción requerida» y debajo «Tu acceso está bloqueado». El icono de alerta va en un círculo blanco.
- La tarjeta lleva marco rojo de 2 px y un halo rojo suave.
- El cuerpo conserva el fondo del tema de Bellwort.
- Los pasos van con icono y al final está el recuadro punteado con candado «Tu QR se activa al terminar la validación».
- El mismo rojo funciona en ambos temas. El blanco sobre `#dc2626` tiene contraste de 4.8:1.
- Clases `.action-required`, `.action-required-band` y `.action-required-icon` en `app/globals.css`. Sustituyen la excepción `.validation-required`.

## 11. Códigos QR del socio y de sus invitados (29 de noviembre de 2026)

**Antes:**
- El QR del invitado no se podía ocultar; solo desaparecía al vencer.
- Podían verse dos QR a la vez, el del socio y el del invitado.

**Ahora:**
- **Una sola zona de QR por membresía**, dentro de la tarjeta de acceso.
- **Selector «Tú / Ana · invitado».** Aparece solo si hay un invitado autorizado para hoy (`canShowGuestQr`). Muestra el primer nombre para que quepa.
- **Un código a la vez.** Cambiar de opción oculta el código visible, para que el lector de la entrada no lea el equivocado. Si había un código a la vista, al cambiar se muestra de inmediato el de la persona elegida, sin otro clic. Si no había ninguno, solo se elige.
- **Debajo del código**, en grande, de quién es: «Tú» o «Invitado · nombre completo». También la cuenta regresiva y «Ocultar código», igual para los dos. Al vencer, el código se oculta y se ofrece «El código venció · generar otro».
- **«Mis invitados»** ya no muestra códigos ni tiene botón de QR. Reserva invitaciones y muestra el estado de cada pase. En un pase autorizado indica que su código está en la tarjeta de acceso.
- **Titular sin acceso con un invitado autorizado:** el código del invitado va en una tarjeta aparte, «Código de tu invitado».
- **Endpoints:** no cambian. El código del socio sale de `POST /api/access/qr/` y el del invitado de `POST /api/me/guest-passes/{id}/qr/`. Si el backend junta los códigos en la respuesta de `access/qr` (docs/06 §9.3), el selector se alimenta igual.
- **Estilos:** clase `.qr-switch` en `app/globals.css` (el boleto, en §12), con la escala neutral, así funcionan en ambos temas.

## 12. Boleto del QR y transiciones (29 de noviembre de 2026)

**Problema.** Al mostrar, cambiar de persona o vencer, el código aparecía y desaparecía y la pantalla saltaba.

**Ahora el código vive en un boleto**, al estilo de los boletos digitales:
- Tarjeta blanca en ambos temas (el QR siempre negro sobre blanco), con la sucursal y «Titular» o «Invitado» arriba.
- Línea de corte con muescas y, debajo, el nombre en grande.
- Barra de tiempo que se vacía y «Vence en 0:27».

**El marco se queda fijo** mientras el boleto está abierto. Solo cambia lo de adentro, así que nada mueve la pantalla:

| Momento | Qué se ve |
| --- | --- |
| Mostrar | El boleto aparece con un cuadro gris animado mientras se genera el código; luego el QR entra con un fundido. |
| Cambiar de persona | El boleto entra deslizándose hacia el lado elegido: a la derecha hacia el invitado, a la izquierda hacia «Tú». El código nuevo se genera solo. |
| Vencer | El QR se difumina dentro del mismo boleto, con «El código venció» y el botón «Generar otro». |

«Ocultar código» cierra el boleto. Con «reducir movimiento» activado en el sistema, se quitan el deslizamiento y la animación de carga.

**Estilos:** clases `.gp-ticket*`, `.gp-skeleton` y `.gp-in-left/right` en `app/globals.css`.

## 13. Carrusel de tarjetas de acceso (29 de noviembre de 2026)

A pedido del cliente se hicieron dos cambios sobre §11 y §12.

**Tarjeta, no boleto.** El diseño de boleto, con línea de corte y muescas, remitía a un evento y no a una suscripción. Ahora es una tarjeta de membresía:
- Franja negra arriba con la marca BELLWORT y «Socio» o «Invitado».
- Cuerpo blanco con el QR, el nombre en grande y la sucursal.
- Barra de tiempo y «Vence en…».
- No hay línea de corte.

**Deslizar en lugar del selector de arriba.** Con un invitado autorizado, las tarjetas van en un carrusel horizontal que se desliza con el dedo (`scroll-snap`), y la siguiente se asoma por el borde.
- **Una a la vez.** Solo la tarjeta centrada muestra código; las demás dicen «Desliza para mostrarlo». Al soltar, se genera el código de la tarjeta centrada. Se espera a que el gesto termine, para no generar códigos a medio deslizar.
- **Indicador.** Debajo van puntos con «1 de 2». Los puntos son botones y las flechas del teclado también cambian de tarjeta.
- **Antes de abrir.** Si hay invitado, un texto avisa que se puede deslizar para ver su código.
- **Selector anterior.** El selector «Tú / invitado» (`.qr-switch`) se retiró.
- **Estilos:** clases `.gp-carousel`, `.gp-slide`, `.gp-dots` y `.gp-ticket*` en `app/globals.css`. Respeta «reducir movimiento».

**Verificado:** a 390 px, deslizando, con los puntos y con las flechas, siempre hubo un solo QR a la vista. No hubo desbordamiento ni errores, en tema oscuro y claro.

## 14. Reservar clases desde GymPartner (29 de noviembre de 2026)

**Entrada.** En la tarjeta de acceso, debajo del QR, está el botón «Reservar una clase». Solo aparece si el socio tiene acceso y si la bandera `NEXT_PUBLIC_GP_CLASS_BOOKING` está encendida (`npm run dev:demo` la enciende). Lleva a `/gimnasios/{id}/clases`.

**Agenda** de los próximos 7 días desde hoy, que es lo que abarca la ventana de reservas:
- **Mis reservas** arriba. Al tocar una, se abre su día.
- **Tira de 7 días**, de «Hoy» a sábado o al día que toque. Un punto indica si el día tiene clases y va en rojo si tienes reserva. Si hoy ya no hay clases por delante, se abre el primer día que sí tiene.
- **Tarjetas de clase** con horario, actividad, instructor, salón y lugares libres. La clase reservada lleva marco y la etiqueta «Reservada»; la cancelada por el gimnasio va tachada.
- **Acciones:** «Reservar» o «Cancelar mi reserva». Cada clase muestra el motivo cuando no se puede, por ejemplo «Clase llena», «Las reservas abren el…», «cerraron 1 hora antes», «Ya no puedes cancelar…» o «Para reservar necesitas tener tu acceso activo».
- **Al final,** los tiempos de la sucursal y el aviso de que la reserva no sustituye el acceso (RN-79).

**Contrato (propuesta, alineado con docs/06 §16):**
- `GET /api/gyms/{id}/sessions/?from&to`, que devuelve `MemberSessions`.
- `POST /api/sessions/{id}/reservations/` para reservar y `DELETE` para cancelar. Los errores son `CLASS_FULL`, `BOOKING_CLOSED`, `CANCEL_CLOSED` y otros.
- En cada sesión, el servidor dice `can_book`, `can_cancel` y `note`. El front no calcula ventanas ni cupos.

**Mock:**
- El horario es el mismo de la agenda del portal (Yoga, Spinning, Box), más Pilates y Funcional.
- Los tiempos son los de «configurado»: abre 7 días antes, cierra 1 hora antes y se cancela hasta 2 horas antes.
- Clases llenas: el Pilates del martes y el Box del sábado. El Spinning del jueves está cancelado por el gimnasio.
- Las reservas se guardan en `mock:partner:` y se borran con «Restablecer demo».

**Pendiente:** filtrar por los planes permitidos de cada actividad (lo hace el servidor) y el aviso cuando el gimnasio cancela una clase reservada (APP-604).

## 15. Sin «elige tu gimnasio» cuando solo hay uno (29 de noviembre de 2026)

Si el socio solo tiene un gimnasio posible, no ve la lista: entra directo a ese gimnasio. Tampoco aparece «Volver a gimnasios», porque no hay otro que elegir. La regla está en `homeGym` (`app/gimnasios/use-api.ts`):

| Situación | Resultado |
| --- | --- |
| Tiene membresía en un solo gimnasio | Entra directo a ese gimnasio |
| Tiene membresías en varios | Ve la lista para elegir |
| No tiene membresía y hay un solo gimnasio abierto a inscripciones | Entra directo a ese gimnasio para ver los planes |
| No tiene membresía y hay varios abiertos | Ve la lista |

- Las sucursales en preparación no cuentan como opción.
- Si el socio abre a mano otro gimnasio que no es el suyo, sí ve «Volver a gimnasios».
- El título «Gimnasios · Elige un gimnasio para entrar» solo se pinta cuando hay lista, para que no parpadee antes de entrar.
- En la demo, Unión es la única sucursal abierta y Zapopan está en preparación. Por eso todos los escenarios del socio entran directo a Unión. La lista aparecerá cuando un socio tenga varias membresías o haya varias sucursales abiertas.

## 16. Clase sin lugares (29 de noviembre de 2026)

**Apariencia.** La tarjeta de una clase llena tiene fondo más apagado, borde punteado y título atenuado, sin tachar (tachar es para la clase cancelada). Conserva la etiqueta «Llena».

**Ocupación.** Debajo de los datos de la clase dice «10 de 10 lugares ocupados». La nota del servidor explica qué pasa ahora, sin repetir «llena»: «No hay lista de espera. Si alguien cancela, se libera un lugar».

**Qué hacer** (componente `Alternative` en `agenda.tsx`):

| Caso | Qué se muestra |
| --- | --- |
| Hay una clase posterior de la misma actividad con lugares | Botón «Ver Pilates del jueves 3 · 09:00». Abre ese día y resalta esa clase un momento. |
| No hay de la misma actividad, pero sí otra clase con lugares | Aviso «No hay otra clase de Box con lugares en los próximos 7 días» y botón «Ver la siguiente clase con lugares». |
| No hay ninguna clase con lugares | Aviso «No hay otras clases con lugares en los próximos 7 días». |

**En la demo** (perfil Socio · Activo con QR): el Pilates del martes está lleno y ofrece ir al del jueves. El Box del sábado está lleno y no hay alternativa.

## 17. Confirmar antes de reservar o cancelar (29 de noviembre de 2026)

**Objetivo:** que nadie reserve ni cancele una clase por un toque accidental.

**Reservar.** «Reservar» ya no reserva de inmediato: abre una ventana «¿Reservar esta clase?».
- Muestra la actividad, el día, el horario, el instructor y el salón, para confirmar que es la clase correcta, junto con los tiempos de la sucursal.
- Botones: «Confirmar reserva» (principal) y «Volver».

**Cancelar.** Con la clase reservada, el botón grande desaparece y queda un enlace pequeño «Cancelar reserva» a la derecha.
- El enlace abre «¿Cancelar tu reserva?», con la misma información de la clase y la consecuencia: el lugar se libera y para volver habrá que reservar de nuevo si aún hay lugares.
- Botones: «Sí, cancelar reserva» en rojo y «Mantener mi reserva».

**Comportamiento de la ventana.**
- Se cierra con la X, con Escape o con el botón secundario.
- Mientras la acción está en curso no se puede cerrar.
- Al terminar, el resultado aparece en la tarjeta de la clase.

**Estilos:** clases `.gp-dialog*`, `.gp-small-link` y `.gp-danger` en `app/globals.css`.

## 18. Revisión de capturas en validación presencial (30 de noviembre de 2026)

**Ámbito:** portal administrativo, revisión final de las capturas del socio en recepción. Esta propuesta no modifica el tema de GymPartner ni traslada la captura de identificación al registro web del socio.

**Estado:** implementada en el front el 30 de noviembre de 2026 (ver «Implementación»), pendiente de validar en ejecución. La evidencia original es la captura compartida por el usuario.

### Problema observado

La imagen del frente ocupa demasiado espacio, el reverso queda debajo y obliga a desplazarse para comparar las tres capturas. La fotografía tiene un contenedor alto con mucho espacio libre. Además, el título “Revisión final” aparece parcialmente cubierto por el encabezado superior.

### Acomodo recomendado

En escritorio, colocar tres tarjetas compactas en una misma fila: foto del socio, frente y reverso. Alinear encabezados y áreas de acciones; preservar las proporciones propias de cada imagen.

```text
Revisa las capturas
Comprueba que el rostro y los datos se vean con claridad.

┌──────────────────┐ ┌────────────────────┐ ┌────────────────────┐
│ Foto del socio   │ │ INE · Frente       │ │ INE · Reverso      │
│                  │ │                    │ │                    │
│  [Retrato 3:4]   │ │ [Documento 1.58:1] │ │ [Documento 1.58:1] │
│                  │ │                    │ │                    │
│ Ampliar          │ │ Ampliar            │ │ Ampliar            │
│ Volver a tomar   │ │ Volver a tomar     │ │ Volver a tomar     │
└──────────────────┘ └────────────────────┘ └────────────────────┘

Revisa: rostro visible · documento completo · datos legibles

[Volver]                                      [Continuar]
```

- Limitar las vistas previas de documentos a aproximadamente 320–360 px de ancho en escritorio, ajustándolas al espacio disponible. Usar la ampliación para leer detalles.
- Mostrar cada imagen completa, sin estirarla ni recortar sus bordes para llenar el contenedor. Las proporciones indicadas son guías de presentación; no deben alterar la captura original.
- En móvil, apilar las tres tarjetas compactas, sin carrusel. Mantener visibles sus títulos, estados y acciones.
- Conservar el tema vigente del portal. Esta mejora es de distribución y jerarquía, no de cambio de paleta.
- Reservar espacio bajo el encabezado para que no cubra el título. Si las acciones inferiores son fijas, reservar también espacio para que no tapen contenido.
- Adaptar títulos al tipo de identificación; “INE” y sus dos caras corresponden a ese documento, sin imponer el mismo formato a un pasaporte.

### Interacciones y microcopys

| Elemento | Texto o comportamiento |
| --- | --- |
| Título | “Revisa las capturas” |
| Ayuda | “Comprueba que el rostro y los datos se vean con claridad.” |
| Vista ampliada | “Ampliar”: abrir un visor con zoom y cierre accesible; al cerrar, devolver el foco al control de origen. |
| Repetición individual | “Volver a tomar”: repetir únicamente esa captura y conservar las otras. Cancelar la recaptura conserva la imagen anterior. |
| Captura disponible | “Capturada”: confirma que existe una imagen, no que su contenido sea válido. |
| Verificación | Reservar “Verificada” para una comprobación real; no mostrar aprobación automática solo por haber cargado un archivo. |
| Guía de revisión | “Rostro visible · Documento completo · Datos legibles”. Es una ayuda, no una afirmación de detección automática. |
| Navegación | “Volver” y una sola acción principal “Continuar”, hacia el siguiente paso aplicable; no presentar esta acción como finalización de toda la validación si aún faltan pasos. |

### Referencia de ScreensDesign

Se consultó e inspeccionó la [revisión de fotografías de Thea](https://screensdesign.com/apps/thea-start-your-glowup/?vs=169412&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens). Agrupa las capturas y ofrece repetición individual. Se toma ese patrón de interacción, no su paleta ni sus indicadores de aprobación. Es una referencia de revisión fotográfica, no de validación de INE ni una certificación del flujo de Axessa.

### Criterios de aceptación

1. En escritorio con espacio suficiente, las tres vistas previas aparecen juntas y permiten comparar rostro, frente y reverso sin desplazamiento entre ellas.
2. Ninguna imagen se deforma ni pierde bordes por el acomodo; ampliar permite revisar el detalle disponible en el original.
3. Repetir una captura no borra las otras y cancelar no elimina la captura anterior.
4. En móvil no hay desbordamiento horizontal ni imágenes ocultas en un carrusel.
5. Encabezado y barra inferior no cubren título, capturas ni controles.
6. Botones y visor son operables por teclado, tienen foco visible y nombres accesibles; los controles táctiles tienen al menos 44 × 44 px.
7. Los estados distinguen captura de verificación y no prometen validaciones automáticas que aún no existen.

### Implementación (30 de noviembre de 2026)

Archivos: `validar/capture-review.tsx` (nuevo), `validar/validation-flow.tsx`, `validar/capture.tsx` y `app/globals.css`.

- Tres tarjetas en fila cuando el contenedor mide 700 px o más (foto ≈ 240 px, cada cara hasta 360 px); apiladas en pantallas angostas, sin carrusel. Vista previa con alto común de 220 px e imagen completa (`object-fit: contain`).
- Título «Revisa las capturas» con su ayuda; recibe el foco al llegar y tiene `scroll-margin-top` igual al encabezado fijo más la franja de demo.
- Cada tarjeta muestra «Capturada», «Ampliar» y «Volver a tomar». No se usa «Verificada».
- «Ampliar» abre un `<dialog>` modal: Escape o «Cerrar» lo cierran, «Acercar» alterna entre ajuste a pantalla y 200 % con desplazamiento, y el foco vuelve al botón de origen.
- «Volver a tomar» abre la captura de esa sola imagen. Las demás se conservan, y «Cancelar y conservar la captura anterior» regresa sin cambios (el servidor solo reemplaza al subir la nueva). Recapturar desmarca la confirmación del recepcionista.
- Títulos por tipo: «INE · Frente / Reverso» o «Pasaporte».
- Guía bajo las tarjetas: «Revisa: rostro visible · documento completo · datos legibles».

**No adoptado:** «Volver / Continuar». La revisión es el último paso, así que la acción principal sigue siendo «Validar socio» tras la casilla de confirmación. «Continuar» sugeriría pasos que no existen. Para regresar siguen disponibles «Corregir» (datos), «Volver a tomar» (capturas) y «Volver a la ficha».

