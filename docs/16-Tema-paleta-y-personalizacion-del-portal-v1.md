# Tema, paleta y personalización del portal — v1

Fecha: 27 de noviembre de 2026.

**Estado: implementado en el front (27 de noviembre de 2026, ver §10).** Pendiente: endpoint real de marca en el backend y revisión visual de producto. El contrato `GET/PUT /api/staff/brand/` es una propuesta.

## 1. Objetivo y alcance

Mejorar la distinción entre campos, botones, enlaces, navegación y estados del portal de administración de Axessa. Permitir identidad visual del cliente sin perder consistencia ni significado operativo.

Aplica al sistema `.admin-ui` del portal del personal. La consola conserva la marca de Axessa y comparte los criterios de legibilidad y estados. No cambia automáticamente el diseño de GymPartner, su tipografía ni sus colores.

Se mantiene Inter, tema claro por defecto y opción de modo oscuro. La personalización de marca no debe desplazar la identificación de Axessa como proveedor ni confundir cadena y sucursal.

## 2. Diagnóstico del tema actual

En la inspección de `app/globals.css`, tarjetas, campos y botones secundarios comparten fondo blanco y borde `#E4E4E4`; las etiquetas de estado también utilizan grises. Varias acciones usan texto de 12 px y las etiquetas de estado de 10 px.

El problema no es únicamente la cantidad de colores: faltan diferencias claras entre superficies, controles interactivos e información. Un usuario puede confundir una acción con texto auxiliar o no reconocer fácilmente un buscador.

## 3. Referencias reales de ScreensDesign

Las imágenes de estas pantallas sí se consultaron e inspeccionaron durante la investigación:

| Referencia | Observación | Aplicación propuesta en Axessa |
|---|---|---|
| [Monarch — transacciones](https://screensdesign.com/apps/monarch-budget-track-money/?vs=282860&utm_source=screensdesign&utm_medium=mcp&utm_content=screen_detail) | Buscador sobre superficie gris, lupa y control de filtro. Lista separada en grupos de fecha; un importe positivo se distingue en verde. | Separar visualmente búsqueda y contenido; usar color con un propósito específico. |
| [Fleur — búsqueda de transacciones](https://screensdesign.com/apps/budget-planner-app-fleur/?vs=342890&utm_source=screensdesign&utm_medium=mcp&utm_content=screen_detail) | Acento rosa en agregar y navegación activa. Campo de búsqueda con superficie propia y control para limpiar. | Uso consistente del color de marca para acciones y selección, sin colorear todos los elementos. |
| [Easy Invoice Maker — pagados](https://screensdesign.com/apps/easy-invoice-maker-app/?vs=370835&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens) | Navegación con acento morado y etiqueta “Paid” verde. | Independencia entre marca y significado de estado. |
| [Easy Invoice Maker — listado](https://screensdesign.com/apps/easy-invoice-maker-app/?vs=370828&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens) | Búsqueda, filtros y registros ocupan zonas diferenciadas. Las fechas de vencimiento futuras se presentan como etiquetas neutrales. | No tratar cualquier situación pendiente como error; distinguir información de advertencia. |

Son referencias móviles para extraer criterios, no un diseño que deba copiarse literalmente en un dashboard de escritorio. ScreensDesign proporciona ejemplos: no prescribe el número de colores, los HEX de esta propuesta ni demuestra por sí mismo una mejora de conversión.

## 4. Modelo de personalización recomendado

**Hasta dos colores personalizables: uno principal y un acento opcional. Cinco familias semánticas fijas y una escala neutral administrada por Axessa.** No significa siete HEX en total: cada familia necesita variantes para fondo, texto, borde y estados interactivos.

| Ajuste del cliente | Uso permitido | Restricción |
|---|---|---|
| Color principal de marca | Botones principales, navegación seleccionada y detalles de identidad. | El sistema genera variantes legibles; no reemplaza colores semánticos. |
| Acento secundario opcional | Detalles de marca y destacados puntuales. | No asignarlo indiscriminadamente a botones, alertas o estados. Puede omitirse. |

El cliente elige colores base. Axessa determina automáticamente fondo suave, hover, selección y combinaciones para tema oscuro. El color de texto de botones y el indicador de foco se eligen por legibilidad, no por libertad de personalización.

Una marca negra o blanca sigue siendo válida: pagos, errores y advertencias mantienen sus colores operativos. Si el color de marca se parece al rojo o verde semántico, el significado se distingue además mediante texto, icono y forma del componente.

No se permite editar individualmente:

- Colores de éxito, error, advertencia e información.
- Texto principal y secundario.
- Fondos y bordes de cada campo o tarjeta.
- Texto de los botones y colores de foco o deshabilitado.

## 5. Cinco familias semánticas fijas

Valores iniciales propuestos para **modo claro**; no son colores extraídos de las referencias.

| Familia | Uso | Texto e icono | Fondo suave |
|---|---|---|---|
| Verde — éxito | Pago confirmado, identidad validada, operación exitosa | `#166534` | `#DCFCE7` |
| Rojo — error o peligro | Pago fallido, acceso rechazado, acción destructiva | `#B91C1C` | `#FEE2E2` |
| Ámbar — atención | Requiere atención, periodo de gracia, validación pendiente | `#92400E` | `#FEF3C7` |
| Azul — información | Aviso informativo, procesamiento en curso | `#1E40AF` | `#DBEAFE` |
| Gris — neutral | Borrador, archivado, sin información | `#475569` | `#F1F5F9` |

Reglas:

- Cada estado incluye texto explícito e icono cuando ayude; nunca comunica solo por color.
- “Identidad validada” y “Pagado” son estados distintos aunque ambos usen verde. Etiquetar el atributo que se está mostrando.
- Pago fallido no implica automáticamente suspensión: la gracia sigue rigiéndose por las reglas del servidor.
- Una cancelación completada normalmente puede ser neutral; el botón que ejecuta una acción destructiva puede usar rojo. No colorear toda cancelación como error.
- Un vencimiento futuro meramente informativo no exige una advertencia amarilla. Reservar atención para lo que necesita intervención.
- “Sin información” nunca equivale a pagado, rechazado o suspendido.
- Los significados son fijos para todos los clientes. Los tonos se adaptan al modo oscuro; no reutilizar sin validar los fondos pastel del modo claro.

## 6. Escala neutral del portal

Propuesta inicial para separar superficies sin saturar el portal:

| Uso | HEX propuesto |
|---|---|
| Fondo general | `#F6F7F9` |
| Tarjeta | `#FFFFFF` |
| Fondo de campo/buscador | `#F8FAFC` |
| Borde de tarjeta | `#E2E8F0` |
| Borde de campo | `#94A3B8` |
| Texto principal | `#0F172A` |
| Texto secundario | `#475569` |

La separación de campos no debe depender solo de la diferencia sutil de fondo: combinar borde, etiqueta, espaciado e icono cuando corresponda. La escala neutral queda bajo control de Axessa.

## 7. Aplicación por componente

| Componente | Comportamiento visual propuesto |
|---|---|
| Buscador | Fondo propio, borde reconocible, lupa, etiqueta visible y acción Limpiar cuando tenga contenido. Foco evidente. |
| Campo de formulario | Etiqueta fuera del campo, valor legible y estados de foco, error y deshabilitado diferenciados. El placeholder no sustituye la etiqueta. |
| Botón principal | Fondo sólido de marca, texto contrastante. Una acción principal por bloque de tarea. |
| Botón secundario | Fondo neutro y borde definido. No debe confundirse con una tarjeta informativa. |
| Enlace | Reconocible sin hover; subrayado cuando aparece entre texto. |
| Pestaña | Selección mediante indicador y fondo suave; apariencia distinta del botón principal de acción. |
| Etiqueta de estado | Fondo semántico suave, texto oscuro e icono; sin apariencia de botón si no es interactiva. |
| Contador de pestaña | Texto legible tanto en pestaña activa como inactiva; no heredar combinaciones que lo vuelvan invisible. |
| Acción destructiva | Rojo y verbo preciso. Confirmación con una sola acción final inequívoca. |
| Alerta | Color según gravedad, mensaje accionable y texto explícito; no convertir todos los avisos en amarillo. |

Aumentar la legibilidad de campos y acciones respecto a los tamaños pequeños actuales. Reservar texto pequeño para información auxiliar. Mantener foco de teclado y objetivos de interacción cómodos en escritorio y móvil.

## 8. Configuración de marca: experiencia propuesta

Desde la sección de Marca del owner:

1. Elegir el color principal y, opcionalmente, el acento.
2. Mostrar vista previa con botón principal/secundario, buscador, pestaña seleccionada y etiquetas de estados.
3. Permitir comparar modo claro y oscuro sin cambiar aún el tema publicado.
4. Validar combinaciones y señalar qué color requiere ajuste; sugerir una variante legible sin cambiar el valor elegido silenciosamente.
5. Ofrecer Guardar cambios, Cancelar y Restablecer colores predeterminados.

La pantalla debe explicar: “Los colores de pagos, errores y alertas se mantienen para que tu equipo los reconozca siempre”. El alcance de la marca —cadena o sucursal— debe respetar el modelo vigente; este documento no crea configuraciones independientes por sucursal ni nuevos permisos.

## 9. Implementación pendiente y aceptación

- [x] Separar colores de marca, semánticos y neutrales en el sistema de estilos compartido.
- [x] Aplicar variantes consistentes a botones, enlaces, campos, pestañas y estados.
- [x] Definir y validar los tonos para modo oscuro.
- [x] Comprobar contraste de texto, bordes esenciales, foco y estados activos antes de habilitar una combinación personalizada.
- [x] Probar marca negra, blanca, muy clara, saturada y cercana a colores de error/éxito.
- [x] Comprobar buscadores reconocibles sin hover y controles utilizables con teclado.
- [x] Verificar que los estados se entiendan sin distinguir colores.
- [x] Mantener nombres, contadores y acciones legibles en móvil, sin recortes ni desbordamiento.
- [x] Incorporar vista previa, cancelar y restablecer en Marca; documentar la persistencia cuando se implemente.
- [x] Revisar permisos: personalización por owner; consulta por el resto según el modelo vigente.
- [x] Confirmar que el cambio no modifica GymPartner ni la identidad de la consola accidentalmente.

## 10. Implementación en el front (27 de noviembre de 2026)

**Tres capas en `app/globals.css`.**
- Marca: `--a-brand`, `--a-brand-ink`, `--a-brand-soft`, `--a-brand-hover`, `--a-brand-edge` y `--a-accent`. Toman `--a-brand-*-l` (claro) o `--a-brand-*-d` (oscuro); sin personalizar, quedan los colores de Axessa (casi negro en claro, casi blanco en oscuro).
- Semánticos fijos: `--s-{success|error|warning|info|neutral}-{fg|bg|border}` y `--s-danger`, con tonos propios en oscuro. No se personalizan.
- Neutrales: lienzo `#f6f7f9`, tarjeta blanca, campo `#f8fafc` con borde `#94a3b8`, bordes `#e2e8f0`, texto `#0f172a`, secundario `#475569` y foco `#2563eb` (con equivalentes en oscuro).

**Componentes.**
- `.primary` usa la marca con texto calculado y borde legible.
- `.secondary` tiene borde de campo y `.quiet` va subrayado.
- `.danger` se usa para borrar o salir perdiendo datos: cancelar clase, borrar borrador y salir de la inscripción.
- `.input` muestra el foco, `aria-invalid` en rojo y el estado deshabilitado punteado.
- Las pestañas `.admin-tab` marcan la activa con fondo suave, borde y subrayado de marca.
- `.badge` y `.notice` aceptan `status-{tono}`.
- En `app/admin/ui.tsx`:
  - `StatusBadge` agrega siempre un icono y un texto, para que el estado no dependa del color.
  - `toneOf` traduce estados del API a tonos.
  - `SearchField` es un buscador con lupa visible y botón «Limpiar».

**Aplicado en:**
- Socios: directorio y estado de pagos.
- Clases.
- Sucursales.
- Inicio de sucursal: avisos con tono.
- Contrato y privacidad.
- Inscripción.
- Workbench de módulos.
- Pestañas de sección.

**Color de marca** (`lib/brand-colors.ts`, pruebas en `tests/brand-colors.test.cjs`).
- `brandVars` deriva las variantes de cada modo:
  - En claro respeta el color elegido. Si casi no se distingue del blanco, oscurece solo su borde.
  - En oscuro usa automáticamente una variante legible (≥ 3:1).
  - El texto encima va en blanco o tinta, el que tenga más contraste.
- `checkBrand` revisa el color en la pantalla Marca:
  - Advierte el bajo contraste y sugiere una variante (botón «Usar sugerido»).
  - Avisa si el color se parece al rojo de error o al verde de éxito.
  - Nunca cambia el color sin que el owner lo acepte.

**Pantalla Marca** (`/admin/organizacion/marca`, solo owner).
- Color principal y acento opcional, con selector y campo HEX.
- Revisión del color.
- Vista previa en claro y oscuro: botones, pestaña activa, buscador y los cinco estados.
- «Guardar cambios», «Cancelar» y «Restablecer colores predeterminados».
- El texto aclara que pagos, errores y alertas conservan sus colores.

**Dónde se aplica.** El shell consulta la marca para el personal de la organización y la aplica como estilo en la raíz `.admin-ui`. No la aplica en la consola ni al superadmin. GymPartner no cambia.

**Contrato y mock (propuesta).**
- `GET /api/staff/brand/`: todo el personal; `null` = colores de Axessa.
- `PUT /api/staff/brand/`: solo owner, valida HEX de 6 dígitos.
- Esquemas `Brand` y `BrandInput`.
- Escenario «Colores de marca»: «Colores de Axessa» o «Morado y ámbar».
- Lo guardado vive en este navegador (`mock:brand:`) y se borra con «Restablecer demo».

**Verificado.**
- Demo como propietario con varias sucursales, en escritorio y a 390 px, sin desbordamiento.
- Prueba con amarillo muy claro: aparece la advertencia y la sugerencia.
- Al guardar morado, el menú activo cambia de inmediato.
- 154 pruebas pasan.

**Abierto.**
- Endpoint real en el backend.
- Si la marca se hereda o personaliza por sucursal (05 · Marca).
- Logotipo y nombre editables.

Relacionados: [12 · Navegación del portal](12-Navegacion-sucursal-y-cadena-v1.md), [15 · Acciones y filtros](15-Revision-acciones-y-filtros-duplicados-v1.md) y las reglas visuales de `CLAUDE.md`. `CLAUDE.md` ya está conciliado con esta implementación.
