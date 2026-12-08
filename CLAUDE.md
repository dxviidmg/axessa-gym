# axessa-gym (front)

Next.js 16 (App Router, `cacheComponents`), Tailwind v4, Clerk. Backend: `/home/david/axessa_gym` (Django, `NEXT_PUBLIC_API_URL`).

Documentación de negocio, decisiones y backlogs: carpeta `docs/` (índice en `docs/README.md`). La fuente de verdad del negocio es `docs/00-Documento-maestro-reglas-de-negocio.md`.

## API: contract-first con mocks

Toda pantalla que necesite un endpoint nuevo o cambiado sigue `docs/08-Flujo-contract-first.md`: fixtures en `mocks/fixtures/`, escenario en `mocks/scenarios.ts`, handler en `mocks/handlers.ts`, operación en `docs/api/openapi.yaml` y tipos con `npm run api:types` (usar `lib/api/types.ts`). `npm test` valida los fixtures contra el contrato. Mocks activos con `NEXT_PUBLIC_API_MOCKING=enabled`.

## Regla de diseño: GymPartner sigue el sistema visual de Bellwort

Referencia: `front.zip` (GymPartner: `app-gympartner/`, `Bellwort-Identidad-visual-web.md`, `GymPartner-Especificacion-UI-UX.md`). Aplica a todas las pantallas de GymPartner (socios) y a la página de inicio, nuevas y existentes. El portal del personal y la consola tienen su propia regla (abajo).

- **Tipografía:** Oswald (`font-display`) para la marca BELLWORT y los títulos; Inter (`font-sans`, el valor por defecto del `body`) para texto, campos, botones y cifras. No usar otras fuentes.
- **Tema:** oscuro por defecto y claro opcional (`data-theme="light"` en `<html>`, guardado en `localStorage`; en `globals.css` el claro invierte la escala). Fondo negro, texto blanco, grises de la escala `neutral` de Tailwind. Prohibido usar colores hex sueltos: usar `neutral-*` y `.error`. El QR es la excepción: `.qr`, siempre negro sobre blanco.
- **Componentes** (definidos en `app/globals.css`, usarlos en vez de repetir clases): `.title`, `.eyebrow`, `.panel`, `.card`, `.primary`, `.secondary`, `.quiet`, `.input`, `.label`, `.caption`, `.muted`, `.notice`, `.error`, `.qr`, `.badge`, `.row`, `.nav-link`.
- **Botones:** una acción principal por pantalla, `.primary` (blanco con texto negro). Secundaria `.secondary` (delineada). Enlaces auxiliares `.quiet`.
- **Campos:** etiqueta `.label` visible fuera del campo, `.input`, error `.error` junto al campo. Texto de entrada de 16 px.
- **Layout móvil:** una columna, contenedor de hasta 520 px centrado. Marca `BELLWORT` con `tracking-[0.19em]`.
- **QR:** negro sobre fondo blanco con margen, sin decoración encima.
- **Accesibilidad:** foco visible (ya en `globals.css`), objetivos de al menos 44 px, que el estado no dependa solo del color.
- **Textos:** español de México, tono directo ("Mi acceso", "Puedes entrar").

Si falta un componente, agrégalo a `globals.css` siguiendo estas reglas. No dupliques clases largas en los `.tsx`.

## Portal de staff (`/admin`)

Owner, Manager, Recepción y Superadmin entran con **Clerk**, igual que los socios (decisión D-02 de `docs/00-Documento-maestro-reglas-de-negocio.md`). El rol sale de `GET /api/me/` (`staff: {role, gyms}`); un socio que abra `/admin` ve que su cuenta no es de personal. `/auth/callback` manda al personal a `/admin` y a los socios a `/gimnasios`. Las llamadas usan `useStaffApi()` (token de Clerk) y los documentos de identidad se piden con token y se muestran como blob (`ProtectedImage`); no tienen URL pública. Layout de escritorio con barra lateral (no aplica el contenedor móvil de 520 px) y estilo del prototipo `front/portal-admin` (ver la regla de diseño del portal).

## Regla de diseño del portal del personal y la consola (`/admin`, `/platform`, login de GymStaff y Consola)

Siguen el prototipo `front/portal-admin` (`shell.css`, capturas `portal-*-preview.jpg`), no el sistema de Bellwort:

- **Alcance:** todo lo que se renderiza dentro de `.admin-ui` (shell de `app/admin/(portal)/shell.tsx`, login de `app/sign-in` cuando el portal es `staff` o `platform`, y `app/auth/callback` en esos portales).
- **Tema:** claro por defecto (lienzo `#f6f7f9`, tarjetas blancas, campos `#f8fafc` con borde `#94a3b8`, bordes `#e2e8f0`, texto `#0f172a`, foco `#2563eb`; marca casi negra salvo que el owner la personalice). Oscuro opcional con `data-admin-theme="dark"` en `<html>`, guardado en `localStorage` como `admin-theme`. Es independiente del tema de GymPartner (`theme`).
- **Tipografía:** solo Inter, títulos en negrita con tracking negativo. Dentro de `.admin-ui`, `font-display` también resuelve a Inter.
- **Tokens (docs/16):** neutrales `--a-canvas`, `--a-card`, `--a-surface`, `--a-border`, `--a-field`, `--a-field-border`, `--a-ink`, `--a-muted`, `--a-focus`; marca `--a-brand*` / `--a-accent` (la calcula `lib/brand-colors.ts`, nunca un HEX fijo en componentes); estados fijos `--s-{success|error|warning|info|neutral}-*` que no se personalizan. Estados con `StatusBadge` (icono + texto) y buscadores con `SearchField` de `app/admin/ui.tsx`; `.danger` solo para acciones destructivas. La consola y el superadmin no aplican la marca del cliente. La escala `neutral-*`, `black` y `white` de Tailwind se remapea dentro de `.admin-ui`, así que las clases existentes funcionan; los componentes (`.panel`, `.card`, `.primary`, `.secondary`, `.input`, `.notice`, `.badge`, `.eyebrow`, `.title`, tablas) tienen su variante admin.
- **Controles (docs/17):** jerarquía `.primary` › `.secondary` › `.tertiary` (alias `.quiet`); destructivo en dos pasos `.danger-outline` → `.danger`; `.icon-button`, `.btn-sm`, `.link`; pestañas `.admin-tabs > .admin-tab`; filtros y vistas con `.segmented > button[aria-pressed]` (nunca primary/secondary como filtro); filas que abren detalle con `a.row` (flecha automática). Antes de crear una pieza nueva, revísala o agrégala en el catálogo `/admin/componentes`.
- **Shell:** encabezado fijo (Axessa · Portal Admin, miga de pan, "Entorno de prueba" fuera de producción, tema y menú "Mi sesión" con cerrar sesión), barra lateral blanca con la cadena, grupos en mayúsculas, íconos y elemento activo con el color de marca; cajón con fondo oscuro en móvil (≤ 860 px).
- Usa las clases `admin-*` de `globals.css` para piezas nuevas del shell; no repitas estilos largos en los `.tsx`.

## Banderas de funciones

Las funciones listas en el front, pero que aún no se publican, se encienden en `lib/features.ts` con variables `NEXT_PUBLIC_*`. Hoy existen dos: `NEXT_PUBLIC_GP_PAYMENT_RECOVERY`, que muestra pagar saldo, reconexión y cambio de tarjeta en GymPartner (docs/18 §9), y `NEXT_PUBLIC_GP_CLASS_BOOKING`, que muestra la agenda y las reservas de clases (docs/18 §14). Con la bandera apagada, la pantalla no ofrece la acción y remite a recepción. `npm run dev:demo` enciende las banderas para revisarlas.
