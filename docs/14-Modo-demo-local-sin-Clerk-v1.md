# Modo demo local sin Clerk — plan de implementación v1

Fecha: 26 de noviembre de 2026.
Estado: **etapas 1 y 2 implementadas**. La etapa 1 cubre el portal del personal y la consola (26 de noviembre de 2026; ver §12). La etapa 2 cubre GymPartner en `app.localhost` (28 de noviembre de 2026; ver §13). Quedan pendientes el reloj controlable y el fallo de red.
Objetivo: revisar UI/UX y recorridos de propietario, gerente, recepción y superadmin sin cuenta, claves ni sesión de Clerk, utilizando las mismas pantallas del producto y datos simulados.

## 1. Problema actual

El panel Mocks sustituye respuestas de API, pero no elimina la dependencia de autenticación:

- `proxy.ts` ejecuta `clerkMiddleware` y `auth.protect()` antes de que el navegador cargue MSW.
- `app/layout.tsx` monta siempre `ClerkProvider`.
- El shell utiliza `useClerk`; `useStaffApi` y las imágenes protegidas utilizan `useAuth` para obtener tokens.
- Login, callback e invitaciones también dependen de Clerk.
- `app/mock-provider.tsx` permite continuar si falla MSW y utiliza `onUnhandledRequest: "bypass"`. Eso no es suficiente para una demo aislada.

Cambiar el usuario de `/api/me/` por un owner no resuelve estos bloqueos. Tampoco basta con quitar `auth.protect()` o inventar un token.

## 2. Alcance y límites

### Incluido

- Misma navegación, componentes, validaciones y filtros de permisos del producto.
- Perfiles: propietario de un gym, propietario de varias sucursales, gerente, recepción y superadmin.
- Escenarios con sucursal en preparación o activa, datos vacíos o poblados, errores y restricciones.
- Operaciones simuladas que actualizan datos coherentes del mismo escenario.
- Entrada y salida de una sesión simulada; acceso directo a rutas y recarga.

### Fuera del alcance de validación

La demo no demuestra login real, OAuth de Google, tokens Clerk, envío de invitaciones, entrega de correos, autorización Django, cobros Stripe, apertura física de puertas ni validez de documentos/firma. Esos recorridos necesitan una revisión de integración separada.

No modificar las reglas de negocio para facilitar la demo. Un gerente no recibe permisos de owner y superadmin conserva los permisos limitados de asistencia de D-58/D-64.

GymPartner puede incorporarse en una segunda etapa reutilizando el mismo adaptador; no se declara cubierto por completar los cuatro perfiles administrativos.

## 3. Activación explícita, solo local

Propuesta de configuración futura:

```dotenv
LOCAL_REVIEW_MODE=true
NEXT_PUBLIC_API_MOCKING=enabled
```

Las aplica el comando `npm.cmd run dev:demo` (ver §12); no hace falta editar `.env.local`.

Condiciones acumulativas:

1. `NODE_ENV` debe ser `development`.
2. La bandera de revisión del servidor debe estar activada explícitamente.
3. Los mocks deben estar habilitados y arrancar correctamente.
4. Host permitido exacto: `localhost`, `127.0.0.1`, `admin.localhost`, `console.localhost` y, cuando se incorpore GymPartner, `app.localhost`. El puerto se trata por separado.
5. El comando de demo debe escuchar exclusivamente en loopback; no publicarlo mediante túneles ni interfaces de red.

La decisión se toma en servidor y se transmite al proveedor cliente. Una query, cookie o localStorage no habilita el modo ni sustituye esta comprobación. El hostname por sí solo no es un control de autenticación.

En producción nunca se selecciona el adaptador demo. Si se intenta arrancar producción con la bandera activa, fallar con un mensaje explícito; no degradar a un acceso abierto. Una configuración incompleta de demo también falla de forma visible.

Comando propuesto: `npm.cmd run dev:demo`. Agregar un lanzador compatible con Windows que configure las variables, vincule el servidor a loopback y reutilice el proyecto. No editar silenciosamente `.env.local` ni exigir cambiar claves de Clerk.

## 4. Arquitectura recomendada

### Sesión intercambiable, interfaz compartida

Crear una abstracción pequeña de sesión que proporcione estado de carga, identidad, modo y cierre de sesión. El rol y las sucursales deben ser coherentes con `/api/me/`; evitar dos fuentes contradictorias.

- Adaptador real: utiliza Clerk y conserva el comportamiento existente.
- Adaptador demo: sesión sintética, sin claves, SDK activo, cookies ni tokens reales de Clerk.
- Los componentes compartidos consumen la abstracción, no llaman directamente a hooks Clerk.
- Separar proveedores y componentes por modo. No llamar hooks condicionalmente dentro de un mismo componente.
- En `proxy.ts`, seleccionar el camino de demo antes de ejecutar la autenticación Clerk. Mantener `pathAllowed` y la separación de portales. En modo normal, conservar `auth.protect()`.
- No desactivar Clerk globalmente ni otorgar un rol predeterminado a usuarios reales.

### Transporte de API aislado

Crear un transporte común para JSON y archivos:

- Real: obtiene token de Clerk y usa el backend configurado.
- Demo: usa un prefijo local reservado, por ejemplo `/__demo_api__/`, sin leer `NEXT_PUBLIC_API_URL` ni enviar Authorization real.
- Reutilizar handlers, fixtures y esquemas existentes mediante una base configurable; no duplicar las reglas en otra app.
- Todo endpoint de negocio no cubierto debe fallar mostrando método y ruta pendientes. No permitir que MSW lo deje pasar al backend real.
- Agregar un fallback local del servidor que rechace ese prefijo si la petición escapa al worker; no convertirlo en proxy a Django.
- Arrancar MSW antes de montar pantallas. Si falla, mostrar error y reintento; nunca montar el portal conectado al backend como alternativa.
- Permitir únicamente recursos de desarrollo necesarios fuera de la API simulada. No bloquear indiscriminadamente HMR, scripts o estilos.
- Usar archivos sintéticos para imágenes y PDF; no descargar evidencias reales.

Las operaciones de servidor, callbacks y rutas de integración no están interceptadas por MSW del navegador: deben quedar fuera del recorrido demo o tener un rechazo explícito. Auditar también las peticiones directas que no pasan por el transporte común.

## 5. Entrada y comportamiento visible

Ruta propuesta: `/demo`, disponible solo cuando el modo está autorizado.

1. Elegir perfil con título y explicación de sus permisos.
2. Elegir escenario coherente: preparación, activo, vacío, con datos o error específico.
3. Abrir el destino correspondiente: `admin.localhost` para personal; `console.localhost` para superadmin.
4. Mostrar una franja permanente: **“Demo local · Datos ficticios · Sin conexión al gimnasio”**, con perfil, sucursal y acción “Cambiar perfil”.
5. “Cerrar sesión” termina la sesión simulada y vuelve a la entrada demo; no invoca Clerk.

Sin perfil seleccionado, una URL protegida lleva a `/demo`. Un destino de retorno solo puede ser una ruta local autorizada; no aceptar redirecciones arbitrarias.

Los subdominios tienen almacenamiento separado. Para cambiar de portal, se puede pasar únicamente un identificador de escenario permitido en la navegación local; el destino vuelve a comprobar el modo y valida el identificador. Este selector no debe existir en la autenticación real.

No fabricar una pantalla que simule haber completado Google. En la demo, el login real se sustituye por selección de perfil y se identifica como simulación.

## 6. Perfiles mínimos

| Perfil | Datos y recorridos necesarios |
|---|---|
| Propietario, una sucursal | Gym creado y sin crear, preparación y activo; sin selector de sucursales; organización al final del menú. |
| Propietario, varias sucursales | Cambio conservando sección/pestaña; cadena; límite de creación; configuración separada por sucursal. |
| Gerente | Una sucursal; operación, clases, cierres, cobranza y reportes; sin precios ni administración de personal. Agregar este escenario, actualmente ausente del selector. |
| Recepción | Socios, primera visita, accesos y tarjetas; clases de consulta; sin cobranza global ni configuración. |
| Superadmin | Consola, organizaciones y asistencia a sucursales autorizadas; sin publicar documentos como owner. |

Incluir rutas escritas manualmente a secciones prohibidas, sucursales ajenas e inexistentes. La demo valida el comportamiento visual de permisos, no la seguridad del backend.

## 7. Estado simulado coherente

- Una sola fuente de escenario alimenta identidad, paquete, sucursales y datos relacionados.
- Cambiar de perfil/organización limpia cachés y datos transitorios del contexto anterior.
- Persistencia local con claves versionadas y separadas por escenario, organización y sucursal. Explicar qué sobrevive a una recarga.
- “Restablecer demo” elimina solo claves de la demo; nunca usar `localStorage.clear()` ni borrar sesiones o preferencias reales.
- Crear, editar o cancelar actualiza listados, contadores y auditoría simulada coherentemente.
- Salones, actividades y planes vacíos en escenarios nuevos; ejemplos solo en escenarios explícitamente poblados.
- No mezclar contadores ficticios con listas vacías sin explicación.
- Mantener errores 401, 403, 404 y 500 y fallo de red reproducibles. Un 401 simulado vuelve a la entrada demo con mensaje, no al login Clerk ni a un bucle.
- Para pruebas de tiempo, usar un reloj controlable y la zona horaria del escenario; documentar qué fecha se está simulando.

## 8. Archivos y cambios previstos

| Archivo o área actual | Trabajo necesario |
|---|---|
| `proxy.ts` | Separar autorización de modo local y autenticación real; preservar límites de portal. |
| `app/layout.tsx` | Seleccionar proveedor real o demo desde configuración validada en servidor. |
| `app/admin/(portal)/shell.tsx` | Consumir sesión común, franja demo y cierre simulado. |
| `app/admin/staff-api.ts` | Adaptar JSON e imágenes protegidas; manejo explícito de sesión vencida simulada. |
| `app/mock-provider.tsx` | Arranque obligatorio, fallo visible, sin fallback al backend. |
| `mocks/browser.ts`, handlers, escenarios y mundo simulado | Base de API demo, rechazo de rutas sin mock, perfil gerente y coherencia de datos. |
| Login, callback, SSO e invitaciones | No montar dependencias Clerk en recorridos demo; diferenciar aceptación simulada de envío real. |
| Nueva entrada `/demo` y adaptadores | Selector de perfiles, estado de sesión y transporte común. Nombres internos a definir al implementar. |
| `package.json` y documentación | Comando local compatible con Windows, instrucciones y límites de cobertura. |
| GymPartner, segunda etapa | Revisar `use-api`, acceso, lista, detalle, alta, layout y páginas debug que importan Clerk. |

Antes de implementar, repetir el inventario de imports `@clerk` y llamadas directas a `fetch`: no asumir que esta lista cubre cambios posteriores del repo.

## 9. Orden de implementación

1. Implementar comprobaciones de modo y pruebas de producción/configuración inválida.
2. Separar proveedores de sesión y middleware sin cambiar el comportamiento real.
3. Aislar transporte demo y hacer obligatorio el arranque de mocks.
4. Incorporar entrada, perfiles, cambio de contexto y cierre de sesión.
5. Conectar las pantallas existentes; completar escenarios y archivos sintéticos faltantes.
6. Recorrer los cuatro roles en escritorio y móvil, incluyendo errores y URLs directas.
7. Verificar que apagar el modo devuelve el acceso normal con Clerk.
8. Actualizar estado de implementación y evidencia de pruebas. No marcar terminado solo porque compila.

## 10. Criterios de aceptación

- Arranca sin credenciales ni sesión Clerk; no intenta cargar su servicio de autenticación en la demo.
- No realiza peticiones al backend real ni acciones sobre Stripe, correo o dispositivos.
- MSW fallido o endpoint sin handler produce error controlado y no tráfico de negocio real.
- Perfil gerente disponible; todas las rutas y permisos esperados se pueden revisar.
- Navegación directa, cambio de sucursal, recarga, cambio de perfil y cierre de sesión son consistentes.
- Modificaciones del escenario quedan reflejadas en su propio contexto, sin mezclarse con otro.
- En producción y hosts no autorizados no se puede habilitar el acceso demo mediante URL, almacenamiento o cookies.
- Las rutas normales siguen requiriendo Clerk cuando el modo está apagado.
- Evidencia: pruebas unitarias de selección de modo y permisos, pruebas de integración de transporte y recorrido de navegador por perfil; ejecutar `npm test`, TypeScript y lint, separando fallas previas de nuevas.

## 11. Decisiones que no debe inventar esta implementación

No resolver aquí los límites aún propuestos de reservas, la conexión definitiva de Stripe ni la conclusión automática de sesiones. La demo debe etiquetar estas propuestas, no convertirlas en reglas aprobadas.

Referencias: documento maestro 00, decisiones 01, flujo contract-first 08, navegación 12 y clases/reservas 13. Este documento especifica una herramienta local de revisión; no sustituye la autenticación ni la autorización del producto.

## 12. Implementación — etapa 1 (26 de noviembre de 2026)

**Cómo usarla:** `npm.cmd run dev:demo` (o `npm run dev:demo -- -p 3001`) y abrir `http://admin.localhost:3000/demo`. El lanzador (`scripts/dev-demo.mjs`) activa `LOCAL_REVIEW_MODE=true` y `NEXT_PUBLIC_API_MOCKING=enabled` solo para ese proceso y escucha en `127.0.0.1`.

| Punto | Cómo quedó |
|---|---|
| Activación (§3) | `lib/demo-mode.ts`: bandera + `NODE_ENV=development` + mocks + host exacto (`localhost`, `127.0.0.1`, `admin.localhost`, `console.localhost`). Decide el servidor (layout y `proxy.ts`). `next.config.ts` aborta `next build`/`next start` con la bandera. Configuración incompleta: pantalla "Modo demo mal configurado". |
| Sesión (§4) | `app/session-context.tsx` (interfaz común), `app/clerk-session.tsx` (real) y `app/demo/demo-session.tsx` (simulada). En la demo no se monta `ClerkProvider`. El shell y el transporte ya no llaman a Clerk directamente. |
| Proxy (§4) | La demo se elige antes de Clerk; conserva `pathAllowed`. `/`, inicio de sesión, callbacks, invitaciones y `/gimnasios` regresan a `/demo`. Peticiones a `/__demo_api__` que llegan al servidor responden 501 (no se reenvían). Con la bandera apagada todo sigue protegido por Clerk. |
| Transporte (§4) | `useStaffApi` y las imágenes protegidas usan la sesión: en la demo, prefijo `/__demo_api__` sin `Authorization`. MSW reutiliza los mismos handlers. Endpoint sin simulador → 501 "Pendiente de simular: MÉTODO ruta". Si MSW no arranca, error con "Reintentar"; nunca se monta el portal contra el backend. |
| Entrada (§5) | `/demo`: cinco perfiles con escenarios (preparación, a medias, activo, sin crear, cadena mixta o activa, paquete inconsistente) y errores 401, 500 y 403. El personal entra por `admin.localhost` y el superadmin por `console.localhost`; al cambiar de subdominio solo viaja el identificador del perfil, que el destino valida. Franja permanente "Demo local · Datos ficticios · Sin conexión al gimnasio" con perfil, escenario, sucursal y "Cambiar perfil". "Cerrar sesión" vuelve a `/demo`. Sin perfil, cualquier ruta lleva a `/demo?next=…` (solo rutas locales permitidas). |
| Perfiles (§6) | Nuevo usuario simulado **Gerente** (`mocks/fixtures/me/gerente.json`). Permisos sin cambios: el gerente no ve precios, personal ni otras sucursales. |
| Estado (§7) | Cambiar de perfil reemplaza solo los escenarios elegidos (`mock:<endpoint>`) y la última sucursal; los datos simulados ya van separados por escenario y sucursal. "Restablecer demo" borra solo claves `demo:` y `mock:` del dominio actual. Un 401 simulado regresa a `/demo` con aviso. En la demo, el panel "Mocks" no muestra el selector de usuario. |

**Verificado:** pruebas de selección de modo, hosts, destino seguro, sesión guardada y perfiles (`tests/demo-mode.test.cjs`); recorrido en navegador sin perfil → entrada, propietario de varias sucursales, gerente (sin Planes y sin sucursal ajena), cerrar sesión, 401, superadmin en `console.localhost` y recarga, sin peticiones a Clerk ni al backend; con la bandera apagada, `/demo` y `/admin` siguen pidiendo inicio de sesión; `next build` con la bandera falla.

**Pendiente:** ~~GymPartner~~ (hecho en §13), reloj controlable y zona horaria del escenario, escenario de fallo de red, recorrido en móvil por perfil y la aceptación simulada de invitaciones. "Restablecer demo" actúa sobre el subdominio donde se pulsa.

## 13. Implementación — etapa 2: GymPartner (28 de noviembre de 2026)

**Cómo abrirla.** Corre `npm run dev:demo` y abre `http://app.localhost:3000/`. Ahí entra a la demo y elige **Socio · GymPartner**. Si eliges ese perfil desde `admin.localhost/demo`, también pasa a `app.localhost`.

**Escenarios.**

| Escenario | Qué muestra |
|---|---|
| Sin membresía | Elegir plan, datos precargados desde `/api/me/` y pago simulado |
| Pagó, falta validar en mostrador | Aviso rojo y QR bloqueado |
| Activo con QR | QR de 30 s y una invitación disponible |
| Activo con invitado autorizado | Su saldo está en cero, pero el pase del invitado está autorizado |
| Suspendido, puede reconectar | Reconexión dentro de la ventana; pagar y actualizar tarjeta (docs/18 §9) |
| Pago fallido | Acceso bloqueado por mensualidad sin pagar |
| Mantenimiento pendiente | Mensualidad al corriente, mantenimiento sin pagar (docs/18) |
| Sucursal fuera de horario | La sucursal está cerrada a esta hora (docs/18 GP-UX-07) |
| Sesión vencida (401) | Regresa a la entrada de la demo |
| Error del servidor (500) | Falla al cargar los gimnasios |

**Pago simulado (no es Stripe).**
- En la demo, «Continuar a pago» abre `/gimnasios/{id}/pago-demo`. La pantalla dice claramente que no es Stripe, no pide tarjeta y no cobra.
- Ofrece tres resultados:
  - **Aprobado:** crea la membresía «por validar» y muestra el aviso de mostrador.
  - **Rechazado:** responde 402, no se crea la membresía y el socio vuelve a elegir plan.
  - **Cancelado:** muestra que no se creó la membresía.
- La pantalla regresa con los mismos parámetros que Stripe (`card`, `session_id`). Así, `gym-view` sigue igual que con el backend real.

**Cambios en el código.**
- GymPartner ya no llama a Clerk directamente:
  - `use-api` usa la sesión común (`apiBase`, token y 401).
  - Las pantallas esperan a `ready`.
  - El formulario precarga con `identity`.
  - El botón de sesión es el de Clerk con sesión real y «Salir» en la demo.
- Clerk sigue igual en producción: `ClerkSession` agrega `ready` e `identity`.
- `/gimnasios/debug` lee datos de Clerk, así que en la demo redirige a `/gimnasios`.

**Contrato.**
- El OpenAPI agrega los endpoints que la app ya consume (`x-estado: existe`):
  - `GET /api/gyms/` y `GET /api/gyms/{id}/`.
  - `POST /api/gyms/{id}/enroll/` y `POST /api/gyms/{id}/enroll/finish/`.
  - `GET /api/me/memberships/` y `POST /api/access/qr/`.
- Esquemas nuevos: `MemberGym`, `Membership`, `EnrollInput`, `EnrollCheckout` y `AccessQr`.
- Los errores de la inscripción conservan su formato heredado; queda pendiente migrarlos a `Error`.

**Mocks.**
- Handlers en `mocks/partner-handlers.ts`.
- El escenario «GymPartner · mis membresías» (`member-app`) fija las membresías iniciales.
- Fixtures en `member-gyms/` y `member-app/`.
- Lo que cambie el socio se guarda en `mock:partner:` y se borra con «Restablecer demo».
- El QR es `DEMO-NO-VALIDO-…` y la pantalla lo indica.

**Verificado.**
- Recorrido completo a 390 px: inscripción con cobro rechazado y luego aprobado, QR activo y 401.
- Sin desbordamiento ni errores en consola.
- 160 pruebas pasan.

**Pendiente en GymPartner.** Clases y reservas del socio (APP-601 a 603), historial de pagos, cambio de tarjeta, baja y pase de día: la app todavía no tiene esas pantallas.

**Banderas en la demo.** `npm run dev:demo` enciende `NEXT_PUBLIC_GP_PAYMENT_RECOVERY` y `NEXT_PUBLIC_GP_CLASS_BOOKING`, así que se ven «Pagar ahora», «Reconectar mi membresía», «Actualizar tarjeta» (docs/18 §9) y «Reservar una clase» (docs/18 §14). Con `npm run dev` normal la bandera queda apagada y esos botones no aparecen. La pantalla de pago simulado acepta `flow=pay` y `flow=card`.

**Estilos que no se actualizaban (resuelto el 29 de noviembre de 2026).** La caché en disco de Turbopack (`turbopackFileSystemCacheForDev`, activa por defecto en Next 16) servía un `globals.css` viejo, incluso después de reiniciar. Por eso no se veían las pestañas y el buscador del doc 16 ni el encabezado rojo del doc 18. `next.config.ts` la desactiva y ahora los cambios de estilos se aplican en vivo. Si alguna vez vuelve a pasar, borra `.next` y reinicia.
