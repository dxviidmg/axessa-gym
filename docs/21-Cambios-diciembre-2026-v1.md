# 21 · Cambios del front · diciembre 2026

Qué cambió en `axessa-gym` entre el 14 y el 18 de diciembre de 2026. Los cambios del backend, el despliegue
y las variables del servidor están en `axessa_gym/docs/cambios-diciembre-2026.md`.

## 1. Configuración de producción (Vercel)

| Variable | Valor | Para qué |
|---|---|---|
| `NEXT_PUBLIC_PORTAL_DOMAIN` | `quinalive.com` (solo el dominio raíz, sin `https://` ni subdominio) | Distinguir `app.`, `admin.` y `console.`. Sin ella los tres muestran el mismo login. Requiere redeploy: se incrusta al compilar. |
| Llaves de Clerk | `pk_live_…` de la instancia de producción | Inicio de sesión y registro. |

En Clerk de producción: registros DNS verificados (incluidos los de correo), verificación por **código** al
registrarse, contraseña activada y credenciales propias de Google. Ninguna llave de Stripe va en el front.

## 2. Registro e inicio de sesión

- **Nueva página `/sign-up`** (solo GymPartner y el host genérico): nombre, apellidos, correo y contraseña;
  código de 6 dígitos al correo; reenviar código y cambiar correo; errores en español. Incluye el
  contenedor `clerk-captcha` para la protección contra bots de Clerk.
- `admin.` y `console.` no tienen registro abierto: el personal se registra desde su invitación.
- El login muestra "¿No tienes cuenta? Crea tu cuenta" y traduce los errores comunes.
- Google: si a un usuario nuevo le falta completar el registro, termina en `/sign-up` en vez de volver al login.
- `?next=/gimnasios/<id>` (liga del alta en mostrador) se respeta en `/sign-up`, `/sign-in` y `/auth/callback`;
  solo se aceptan rutas de `/gimnasios`.
- `/sign-up` es pública (`lib/portals.ts`, con prueba en `tests/portals.test.cjs`).
- **Huella o Face ID (passkeys de Clerk).** En la app del socio sale una tarjeta "Entra con tu huella o Face ID"
  (`app/gimnasios/passkey-offer.tsx`) que crea la passkey en ese teléfono; sale una vez por dispositivo.
  El login muestra "Entrar con huella o Face ID" en dispositivos con lector o PIN del sistema
  (`signIn.passkey`). Las passkeys se ven y se borran en el menú de la cuenta (botón de usuario → Seguridad).
  Requiere activar **Passkeys** en Clerk (instancia de producción) y solo funciona en el dominio real con https.
- **Candado de la app instalada** (`app/gimnasios/app-lock.tsx`). Si el teléfono tiene la huella activada,
  al abrir la app instalada (o al volver después de 5 minutos en segundo plano) se pide la huella o Face ID
  antes de mostrar la pantalla; la sesión sigue abierta y la pantalla ya cargó debajo. No aplica en el
  navegador normal ni justo después de iniciar sesión. Usa la reverificación de Clerk con passkey
  (`session.verifyWithPasskey`). "Entrar con otra cuenta" cierra la sesión.
- **QR de acceso más fácil de leer** (`app/gimnasios/scan-qr.tsx`). El backend ahora entrega un código de
  48 caracteres (QR versión 3, 29 × 29 módulos) en lugar del JWT de ~286 (versión 11). La app lo dibuja con
  margen blanco de 4 módulos, cada módulo de pixeles físicos enteros, negro sobre blanco y corrección M; mantiene
  la pantalla encendida mientras está vigente (Wake Lock) y, al tocarlo, lo muestra a pantalla completa sobre
  blanco (modo escaneo). Formato en el doc 20 §5.
- En el menú de la cuenta (botón de usuario), si el teléfono tiene la huella activada: "No pedir huella al abrir
  la app" / "Pedir huella al abrir la app". Es por teléfono y viene prendido al activar la huella.
- En `app.` la raíz y `/sign-in` llevan directo a `/gimnasios` si ya hay sesión (sin pasar por el login).
  El manifest genérico abre en `/gimnasios`.

## 3. Portal del personal

| Pantalla | Cambio |
|---|---|
| Sucursal → Datos y Horario | Ya guardan (`GET/PATCH staff/gyms/{id}/`). Solo el owner edita; la zona horaria es de solo lectura; errores por campo. Al renombrar se actualiza el selector de sucursales. |
| Sucursal → Documentos | Publicar en 2 pasos: "Documento" y "Revisar y publicar" (resumen, ver documento opcional, qué pasa al publicar, confirmación y motivo sugerido "Primera versión"). Un borrador listo muestra "Subido, falta publicar" y el botón "Revisar y publicar". Una política agregada con su PDF va directo a revisar y publicar. |
| Socios → Nueva inscripción | Era maqueta. Ahora: datos y plan → capturar identificación → correo al socio con "Reenviar correo". Si ya tiene membresía en la sucursal, liga a su ficha. |
| Sucursal → Datos → Ícono de la app | El owner sube el ícono (PNG cuadrado, recomendado 512 × 512) con vista previa y la liga que el socio abre para instalarla. |

## 4. App del socio (GymPartner)

- **Sin membresía vigente se ofrece inscribirse**: antes, un socio con membresía terminada (o un alta en
  mostrador sin terminar) veía la pantalla de acceso en vez del formulario.
- **Alta en mostrador**: aviso "En recepción iniciaron tu inscripción…" y el plan elegido en recepción ya seleccionado.
- **Antes de pagar**: si la sucursal no ha publicado el contrato o el aviso de privacidad, se dice por qué no se
  puede pagar en lugar de solo desactivar el botón.
- **App instalable por sucursal**: `/gimnasios/<id>` declara su manifest (`/gimnasios/<id>/manifest.webmanifest`) con el
  nombre, color e ícono de la sucursal (`/gimnasios/<id>/app-icon.png`) y abre directo en esa sucursal. Sin ícono
  propio, y en el resto de la app, se usa el de Axessa (`app/manifest.ts`, `public/app-icon-default.png`).

## 5. Contrato de la API (`docs/api/openapi.yaml`)

Rutas nuevas (todas `x-estado: existe`):

- `staff/gyms/{gymId}/` (GET, PATCH) · `staff/gyms/{gymId}/contract-rules/` (GET, PUT)
- `me/memberships/{memberId}/cancellation/` (GET), `cancel/`, `reactivate/`, `revoke/` (POST)
- `staff/members/{memberId}/cancellation/` (GET), `cancel/`, `cancel/finish/`, `reactivate/`, `revoke/`, `terminate/`, `invite/` (POST)
- `staff/gyms/{gymId}/members/` (POST, alta en mostrador) · `staff/gyms/{gym_id}/billing/terminated/` (GET)

Esquemas nuevos: `GymDetails`, `GymUpdate`, `GymAddress`, `ContractRules`, `CancellationStatus`,
`TerminatedRow`, `DeskEnrollment`, `DeskEnrollmentInput`. Cambios: `BillingRiskRow` (fallas y candidato a baja
definitiva), `AccessClosure.compensation`, `OneTimeRules.promo`, `Membership.suggested_plan_id`,
`StaffMemberLifecycleResult.status` (agrega `revoked` y `ended`).

Ejemplos nuevos en `mocks/fixtures/`: `gym-details/`, `contract-rules/`, `cancellation/`,
`billing-terminated/`, `desk-enrollment/`. Todos los validan `tests/contract.test.cjs`, y las respuestas reales
del backend se comprobaron contra el contrato.

Tipos regenerados (`lib/api/schema.d.ts`) con alias en `lib/api/types.ts`: `GymDetails`, `GymUpdate`,
`CancellationStatus`, `ContractRules`, `DeskEnrollment`, `DeskEnrollmentInput`.

## 6. Modo demo

- Simuladores nuevos: datos de la sucursal (`mocks/gym-details-handlers.ts`, se limpia con el prefijo
  `mock:gym-details:`) y alta en mostrador (`mocks/member-handlers.ts`, no envía correo).

## 7. Pendiente

- Pantallas de baja anticipada y revocación (app y mostrador), reglas del contrato y bajas definitivas.
- Pantalla real de Organización → Pagos para que el owner conecte Stripe desde el portal (hoy es maqueta).
- Error de lint previo en `app/gimnasios/[id]/gym-view.tsx` (`react-hooks/set-state-in-effect`), no relacionado con estos cambios.
