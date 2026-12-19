# Flujo contract-first: diseñar endpoints desde las pantallas

Cada pantalla nueva se construye contra **respuestas simuladas** (mocks) antes de que exista su endpoint. Esas respuestas son el diseño del endpoint: se pasan al contrato OpenAPI y el backend lo implementa tal cual.

## Piezas

| Pieza | Dónde | Para qué |
|---|---|---|
| **Fixtures** | `mocks/fixtures/<endpoint>/<escenario>.json` | Un JSON por respuesta posible de la pantalla: normal, vacía, error, sin permiso… |
| **Escenarios** | `mocks/scenarios.ts` | Registra qué escenarios tiene cada endpoint y cuál es el de por defecto |
| **Handlers (MSW)** | `mocks/handlers.ts` | Interceptan los `fetch` del front y responden con el escenario activo |
| **Contrato** | `docs/api/openapi.yaml` | Rutas, campos, tipos y errores. Cada operación lleva `x-historias` y `x-estado` |
| **Tipos** | `lib/api/schema.d.ts` (generado) y `lib/api/types.ts` | El front tipa sus datos desde el contrato; si cambia, deja de compilar donde se rompe |
| **Prueba de contrato** | `tests/contract.test.cjs` | Verifica que cada fixture cumple su esquema |
| **Panel "Mocks"** | `app/mock-panel.tsx` | Botón en la esquina inferior derecha para cambiar de escenario. "Reiniciar datos simulados" borra lo creado (sucursales) |

## Activar los mocks

En `.env.local`:

```
NEXT_PUBLIC_API_MOCKING=enabled
```

Reinicia `npm run dev`. Aparece el botón **Mocks**. Los endpoints con handler responden con el escenario elegido; los demás siguen yendo al backend real (`NEXT_PUBLIC_API_URL`). Clerk sigue siendo real: hay que iniciar sesión igual.

Para apagarlos, borra la línea o pon otro valor. En producción el código de mocks no se incluye.

## Paso a paso para una pantalla nueva

1. **Lista los estados de la pantalla.** Ejemplo, ficha de sucursal: con datos, configuración incompleta, sin permiso, error del servidor.
2. **Escribe un JSON por estado** en `mocks/fixtures/<endpoint>/`. Aquí se diseña el endpoint: nombres de campos en `snake_case`, qué es opcional, qué es `null`.
3. **Regístralos** en `mocks/scenarios.ts` y agrega el handler en `mocks/handlers.ts`. Usa `*/api/...` para que funcione con cualquier `NEXT_PUBLIC_API_URL`.
4. **Agrega la operación y sus esquemas** en `docs/api/openapi.yaml`:
   - `x-historias`: las historias que la piden (BE-xxx, ADM-xxx, APP-xxx).
   - `x-estado: propuesta`.
   - Ejemplos con `externalValue` apuntando a los fixtures.
5. **Genera los tipos:** `npm run api:types`. Usa los tipos desde `lib/api/types.ts`.
6. **Asigna la carpeta del fixture a su esquema** en `CONTRACTS` de `tests/contract.test.cjs` y corre `npm test`.
7. **Construye la pantalla** contra el mock y prueba cada escenario desde el panel.
8. **Entrega el contrato al backend.** La historia BE correspondiente se implementa contra `openapi.yaml`. Cuando exista, cambia `x-estado` a `existe`.
9. **Apaga el mock de ese endpoint** (quita el handler) y prueba contra Django.

## Reglas

- **El contrato manda.** Si el backend necesita otro formato, se cambia primero `openapi.yaml` y los fixtures; `npm test` y `tsc` muestran qué se rompe.
- **No se calculan reglas de negocio en los handlers.** Un handler devuelve el escenario elegido; si una pantalla necesita coherencia entre endpoints (como `staff/gyms` filtrado por las sucursales de `/api/me/`), se hace de forma simple y documentada.
- **Todo escenario de error usa el formato uniforme** `{ code, message, detail }` (BE-004).
- **Datos ficticios siempre**: nombres y correos de ejemplo (`*.example`), nunca datos reales.
- Los mocks no sustituyen al `prototype-store` de los módulos del portal de un día para otro: al conectar cada módulo, se reemplaza su estado en memoria por llamadas a la API con su mock.

## Estado actual del contrato

| Endpoint | Historias | Estado | Escenarios |
|---|---|---|---|
| `GET /api/me/` | BE-002, BE-102 | `cambiar` (agrega `tenant`) | Owner multi, owner un gym (creado / sin crear), owner sin paquete, paquete inconsistente, recepción, superadmin, socio, 401, 500 |
| `GET /api/staff/gyms/` | ADM-001, BE-104 | `existe` | Las asignadas en `/api/me/` (más las creadas en la simulación), vacío, 401, 500 |
| `POST /api/staff/gyms/` | BE-103 | `propuesta` | Crea en borrador y regresa `StaffGym`; 400 por campo, 403, 409 `GYM_LIMIT_REACHED`. Se guarda en el navegador por escenario de `/api/me/`, que la incluye y recalcula el paquete |
| `GET /api/staff/gyms/{id}/setup/` | BE-104 | `propuesta` | Recién creada, a medias, obligatorios listos sin pagos, lista para activar, activa, 403, 401, 500 |
| `GET/POST /api/staff/gyms/{id}/billing-policies/`, `PUT .../{policy_id}/` | BE-303, ADM-303 | `propuesta` | Sin políticas, con políticas de ejemplo, 403, 401, 500. Crear y editar se guardan en el navegador; con al menos una, el paso "Políticas de cobro" de la guía queda completo |
| `POST /api/staff/gyms/{id}/setup/{step}/skip/` | BE-104 | `propuesta` | Omite pagos con motivo (se simula en memoria durante la sesión) |
| `POST /api/staff/gyms/{id}/activate/` | BE-104 | `propuesta` | Activa si el servidor lo permite; 409 `SETUP_INCOMPLETE` si falta algo |

## Ampliación v1.2 — planes e invitados

Contratos propuestos: GET/POST `staff/gyms/{gymId}/plans/`, PUT `plans/{planId}/`, PATCH `plans/{planId}/offering/`; GET/POST `me/guest-passes/` y POST `me/guest-passes/{passId}/qr/`. Planes guarda snapshots; PUT rechaza ventas pagadas. Reserva exige Idempotency-Key y validación transaccional en backend. El QR del invitado no exige saldo positivo posterior del titular. Los escenarios MSW no implementan seguridad productiva ni envían correos.

Para probar: en Mocks elige Planes vacío, editable o vendido. En Mi acceso, elige Pases de invitado: titular en cero con invitado autorizado, pendiente, usado, vencido o cancelado. Requiere sesión Clerk y membresía cargada; los endpoints sin handler siguen usando backend.

## Ampliación v1.3 — calendario y cambio de precio (D-56)

Nuevos: `GET/PUT staff/gyms/{gymId}/billing-calendar/`, `POST plans/{planId}/price-changes/` y `DELETE plans/{planId}/price-changes/{changeId}/`. `PATCH offering/` ahora recibe `{ status: on_sale | retired }`. El plan usa `enrolled_count`, `status` y `scheduled_price_change`. `billing-policies/` queda `deprecated`. Escenarios: Calendario de cobro (sin configurar / 1, 10 y 28) y Planes (sin planes / borrador y en venta / con socios, aumento programado y retirado). "Reiniciar datos simulados" también borra el calendario.

## Ampliación D-57 — contrato, privacidad y políticas

Nuevos: `GET/POST staff/gyms/{gymId}/legal-documents/`, `PUT/DELETE legal-documents/{docId}/draft/` y `POST legal-documents/{docId}/publish/`. `PriceChange` agrega `contract_version`. Escenario "Contrato y privacidad": sin publicar o vigentes (con borrador ligado a un cambio de precio y privacidad por reaceptar). Publicar contrato y privacidad completa el paso de la guía; publicar un contrato ligado marca el cambio de precio en Planes. El mock no envía correos ni registra firmas.

D-58 agrega `POST legal-documents/{docId}/draft/file/` (multipart) y `GET legal-documents/{docId}/files/{fileId}/` (PDF). Escenario "PDFs subidos por Axessa, por confirmar". Los PDF subidos en el mock viven en memoria (se pierden al recargar); los de los escenarios se generan como PDF de ejemplo.

D-64 agrega `GET/PUT staff/gyms/{gymId}/class-settings/` (tiempos de reserva por sucursal; `null` = sin configurar). Escenarios "Sin configurar" y "7 días · 1 h · 2 h"; se reinician con los datos de prueba (`mock:class-settings:`).

Doc 16 agrega `GET/PUT staff/brand/` (colores del portal de la organización; `null` = colores de Axessa; edita solo el owner). Escenario "Colores de marca": "Colores de Axessa" o "Morado y ámbar"; lo guardado en el mock se borra con los datos de prueba (`mock:brand:`).

## Datos simulados según el modo (25 de noviembre de 2026)

Los mocks responden de forma coherente con el modo elegido en el panel ("Usuario y paquete" y "Guía de configuración"):

- **Sucursal en operación:** Bellwort · Unión (7) en todos los modos salvo "Owner · un gym (creado)". Usa guía "Activa", planes con socios, calendario configurado, documentos vigentes y tiempos de reserva configurados, aunque esos endpoints estén en su escenario vacío. Los escenarios de error que elijas se respetan siempre.
- **Demás sucursales** (Zapopan, las creadas y la del modo "un gym"): siguen la guía. En preparación todo está vacío; con la guía en "Activa" también muestran datos de operación.
- **Mundo simulado** (`mocks/world.ts`): socios (48 por sucursal en operación: validados, pendientes y rechazados), entradas del día con rechazos y motivo, pagos con totales, socios en riesgo, áreas, cierres, motivos, cobros sueltos, reembolsos, tarjetas, salones, actividades, clases de las últimas y próximas dos semanas, reportes, auditoría y, en la consola, organizaciones y dispositivos. Se genera igual en cada recarga y los cambios se guardan en el navegador (se borran con "Reiniciar datos simulados").
- **Socios y verificación** (endpoints existentes de Django): `GET staff/gyms/{id}/members/` (con `?verification=pending`), `GET staff/members/{id}/`, `POST .../documents/` (multipart), `GET .../documents/{docId}/file/` (imagen simulada), `POST .../verify/` (exige foto e identificación) y `POST .../reject/` (solo gerente u owner). `GET staff/gyms/` toma sus conteos de esa misma lista.
- Las pantallas sin API leen sus datos de ejemplo con `lib/demo-data.ts`, que solo tiene proveedor cuando los mocks están activos.

## Demo local sin Clerk (26 de noviembre de 2026)

`npm run dev:demo` usa los mismos handlers con el prefijo `/__demo_api__` y sin backend real; un endpoint sin handler responde 501 con su método y ruta. Detalle en [14](14-Modo-demo-local-sin-Clerk-v1.md).

GymPartner en la demo (28 de noviembre de 2026): el contrato documenta los endpoints que la app ya consumía (`GET /api/gyms/`, `GET /api/gyms/{id}/`, `enroll/`, `enroll/finish/`, `GET /api/me/memberships/` y `POST /api/access/qr/`, todos con `x-estado: existe`). Escenario "GymPartner · mis membresías" con cinco estados del socio; lo que cambie el socio se guarda en `mock:partner:`. Ver [14 §13](14-Modo-demo-local-sin-Clerk-v1.md).

Recuperación de pagos en GymPartner (docs/18 §9), propuesta y detrás de bandera:
- `GET /api/me/memberships/{id}/pending-charges/`, con el esquema `PendingCharges`.
- `POST /api/me/memberships/{id}/pay/` y `pay/finish/`.
- `POST /api/me/payment-method/` y `payment-method/finish/`, con el esquema `PaymentMethod`.
- `GuestPasses` aclara que `can_invite` es false mientras el titular no tenga acceso.

Clases del socio (docs/18 §14), propuesta y detrás de bandera:
- `GET /api/gyms/{id}/sessions/?from&to`, que devuelve `MemberSessions`.
- `POST /api/sessions/{id}/reservations/` para reservar y `DELETE` para cancelar.
- El servidor dice en cada clase si se puede reservar o cancelar (`can_book`, `can_cancel`, `note`).
