# axessa-gym (front)

Next.js 16 (App Router, `cacheComponents`), Tailwind v4, Clerk. Backend: `/home/david/axessa_gym` (Django, `NEXT_PUBLIC_API_URL`).

## Regla de diseño: toda la interfaz sigue el sistema visual de Bellwort

Referencia: `front.zip` (GymPartner: `app-gympartner/`, `Bellwort-Identidad-visual-web.md`, `GymPartner-Especificacion-UI-UX.md`). Aplica a **todas** las pantallas, nuevas y existentes, sin excepciones.

- **Tipografía:** Oswald (`font-display`) para la marca BELLWORT y los títulos; Inter (`font-sans`, el valor por defecto del `body`) para texto, campos, botones y cifras. No usar otras fuentes.
- **Tema:** solo oscuro. Fondo negro, texto blanco, grises de la escala `neutral` de Tailwind. Prohibido usar colores hex sueltos: usar `neutral-*`.
- **Componentes** (definidos en `app/globals.css`, usarlos en vez de repetir clases): `.title`, `.eyebrow`, `.panel`, `.card`, `.primary`, `.secondary`, `.quiet`, `.input`, `.label`, `.caption`, `.muted`, `.notice`, `.error`.
- **Botones:** una acción principal por pantalla, `.primary` (blanco con texto negro). Secundaria `.secondary` (delineada). Enlaces auxiliares `.quiet`.
- **Campos:** etiqueta `.label` visible fuera del campo, `.input`, error `.error` junto al campo. Texto de entrada de 16 px.
- **Layout móvil:** una columna, contenedor de hasta 520 px centrado. Marca `BELLWORT` con `tracking-[0.19em]`.
- **QR:** negro sobre fondo blanco con margen, sin decoración encima.
- **Accesibilidad:** foco visible (ya en `globals.css`), objetivos de al menos 44 px, que el estado no dependa solo del color.
- **Textos:** español de México, tono directo ("Mi acceso", "Puedes entrar").

Si falta un componente, agrégalo a `globals.css` siguiendo estas reglas. No dupliques clases largas en los `.tsx`.
