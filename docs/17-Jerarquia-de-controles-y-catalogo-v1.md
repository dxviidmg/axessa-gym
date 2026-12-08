# Jerarquía de controles y catálogo de componentes — v1

Fecha: 27 de noviembre de 2026.

**Estado: implementado en el front.** Continúa el [16 · Tema y paleta](16-Tema-paleta-y-personalizacion-del-portal-v1.md). Catálogo vivo en `/admin/componentes`, solo fuera de producción. También se abre desde «Mi sesión» › «Catálogo de componentes».

## 1. Problema

En varias pantallas no se distinguía qué era un botón:

- Las pestañas parecían texto o botones, según la pantalla.
- Algunos enlaces solo se reconocían al pasar el cursor.
- Las filas que abren un detalle no se distinguían de las que solo informan.
- Los filtros se pintaban como botón principal, el elegido, y secundario, los demás. Por ejemplo, «Próximas / Anteriores» en Clases y los filtros de Personal.
- Las acciones destructivas a veces eran un texto subrayado, como «Eliminar borrador» o «Cancelar clase».

## 2. Principio: una forma por tipo de control

| Tipo | Forma | ¿Se presiona? |
|---|---|---|
| **Botón** | Rectángulo de 8 px con relleno o borde, texto en negrita centrado y sombra hacia afuera. | Sí |
| **Campo** | Fondo de campo, sombra hacia adentro, texto a la izquierda y etiqueta visible encima. | Se escribe |
| **Pestaña** | Texto con barra inferior sobre una línea, sin caja. | Cambia de sección |
| **Selector de vista** | Grupo con fondo gris; la opción elegida va en tarjeta con borde. | Cambia la vista |
| **Estado** | Píldora con icono y texto, sin hover. | No |
| **Fila que abre** | Tarjeta con flecha a la derecha y borde al pasar. | Sí, abre el detalle |

## 3. Jerarquía de botones

1. **Principal** (`.primary`): relleno del color de marca. Es la acción que completa la tarea. Va una por vista o por bloque.
2. **Secundario** (`.secondary`): superficie de botón, borde marcado y sombra. Se usa para alternativas y acciones independientes.
3. **Terciario** (`.tertiary`; `.quiet` es un alias): texto subrayado sin caja. Para acciones de poco peso, como «Cerrar detalle» o «Restablecer».
4. **Peligro, abrir** (`.danger-outline`): contorno rojo. Inicia algo que borra, cancela o quita acceso, siempre con una confirmación.
5. **Peligro, confirmar** (`.danger`): relleno rojo, con un verbo preciso y un secundario al lado para arrepentirse.

Complementos:

- `.icon-button`: botón solo con icono, cuadrado de 44 px; requiere `aria-label` y `title`.
- `.btn-sm`: tamaño compacto de 36 px en escritorio; en móvil vuelve a 44 px.
- `.link`: enlace dentro de un párrafo, siempre subrayado.

## 4. Navegación y filtros

- **Pestañas** (`.admin-tabs > .admin-tab`): secciones hermanas que cambian la URL. La activa lleva barra de marca y el contador va relleno. En móvil se desplazan a lo ancho sin desbordar la página.
- **Selector de vista** (`.segmented > button[aria-pressed]`): vistas o filtros de la misma lista. Sustituye al patrón principal/secundario.

## 5. Reglas

1. Una sola acción principal por bloque.
2. En un grupo, la principal va primero y el secundario de cancelar a su lado.
3. Usar verbos concretos («Guardar cambios», «Eliminar borrador»), nunca «Aceptar» u «OK».
4. Destructivo en dos pasos: primero `.danger-outline` y después la confirmación con `.danger`.
5. Todo lo clicable mide 44 px de alto como mínimo y muestra el foco azul con teclado.
6. Los estados nunca dependen solo del color.
7. No se escriben colores en los componentes: se usan las clases y los tokens de `app/globals.css` (bloque «Jerarquía de controles»).
8. Si una pieza nueva no está en el catálogo, primero se agrega al catálogo y luego a la pantalla.

## 6. Tokens nuevos

| Token | Para qué |
|---|---|
| `--a-button` y `--a-button-hover` | Superficie del botón y su hover |
| `--a-button-border` | Borde del botón |
| `--a-button-shadow` | Sombra del botón, hacia afuera |
| `--a-field-shadow` | Sombra del campo, hacia adentro |

Todos tienen valores para claro y oscuro. Las reglas viven en `@layer components`, así que las utilidades de Tailwind (`w-full`, `mt-*`…) siguen funcionando.

## 7. Aplicado

| Dónde | Cambio |
|---|---|
| Pestañas de todas las secciones | Pestañas con barra inferior |
| Clases | «Próximas / Anteriores» con selector de vista; «Cancelar clase» con contorno rojo |
| Personal | Filtros con selector de vista; «Quitar acceso» y «Cancelar invitación» con contorno rojo; su confirmación en rojo |
| Ficha del socio | «Rechazar identidad» con contorno rojo y «Confirmar rechazo» en rojo |
| Contrato y privacidad | «Eliminar borrador» con contorno rojo |
| Inscripción | «Empezar de nuevo» como terciario |
| Avisos | Los enlaces subrayados usan `.link` |
| Listas de socios y búsqueda rápida | Flecha en las filas que abren detalle |

## 8. Verificación

- Socios, Clases y el catálogo revisados en claro y oscuro.
- A 390 px no hay desbordamiento.
- Las pruebas pasan.

## 9. Abierto

- Revisar con producto los textos de los botones en módulos de vista previa (workbench).
- Decidir si el catálogo se publica también para el equipo de diseño fuera del entorno local.
