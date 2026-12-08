# Revisión de acciones y filtros duplicados del portal — v1

Fecha: 27 de noviembre de 2026.

**Estado:** DUP-01 a DUP-06 y los ajustes de front de §9–10 implementados (ver §11). Quedan abiertos los puntos que dependen de producto o de backend (§11, "Sigue abierto"). No cambia reglas de negocio ni permisos del backend.

## 1. Alcance y evidencia

Revisión del código de Socios, validación de identidad, inicio por rol, módulos de configuración, Personal, Clases y Documentos. Se analizó qué ejecuta cada control y a qué ruta lleva, no solo si repite el texto. No constituye una validación visual exhaustiva de todas las pantallas y estados.

Referencias consultadas en ScreensDesign:

- [Todoery — listado de tareas](https://screensdesign.com/apps/to-do-list-todo-reminders/?vs=215436&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens): la descripción devuelta separa navegación de secciones, categorías del listado y una acción para agregar.
- [ExpiNotif — filtro de estados](https://screensdesign.com/apps/expinotif-expiration-dates/?vs=178224&utm_source=screensdesign&utm_medium=mcp&utm_content=search_screens): la descripción devuelta concentra los estados en un menú de filtro con la selección identificada.

La búsqueda sí se completó. La solicitud posterior de imágenes detalladas fue bloqueada por límite de uso en la revisión automática. Estas referencias se interpretaron a partir de sus descripciones, sin inspección visual de las imágenes. Son ejemplos móviles útiles para organizar controles; no demuestran por sí mismos mejores resultados ni equivalen a un estándar para SaaS B2B.

## 2. Criterios propuestos

- **Navegación:** cambia de sección o de tarea; su nombre explica el destino.
- **Filtro:** reduce los registros de una misma vista; debe tener una etiqueta que indique qué atributo filtra.
- **Acción:** inicia una operación concreta. Su texto debe corresponder a lo que ocurre al pulsarla.
- Evitar dos acciones principales simultáneas que ejecutan exactamente lo mismo dentro del contenido de una pantalla.
- Un acceso rápido del inicio puede repetir un destino del menú: es una repetición útil si ahorra navegación y conserva un nombre coherente.
- No eliminar controles distintos solo porque comparten palabras. Consultar, editar, cerrar y eliminar tienen consecuencias diferentes.
- Mantener permisos por rol, contexto de sucursal, foco visible, etiquetas accesibles y distribución responsive del portal.

## 3. Hallazgos y recomendaciones

| ID | Pantalla | Hallazgo confirmado en código | Recomendación | Prioridad |
|---|---|---|---|---|
| DUP-01 | Socios | “Todos” es tanto una pestaña que abre el listado como un botón que quita el filtro de identidad. | Renombrar la pestaña a **Directorio** y agrupar los filtros bajo **Estado de identidad**, con **Todos los estados** como opción. | Alta |
| DUP-02 | Socios | “Por verificar” y “Primera visita pendiente” muestran el mismo grupo de socios. La cola añade actualización periódica y acceso directo a validar. | Renombrar la pestaña operativa a **Validación de identidad**. Conservar el filtro de pendientes en el directorio, claramente identificado como filtro, no como otra tarea equivalente. | Alta |
| DUP-03 | Inicio de recepción | **Nueva alta** y **Vender pase de día** apuntan a la misma ruta de alta, sin parámetro ni recorrido específico para el pase. | Dejar una acción **Nueva inscripción** mientras no exista un flujo diferenciado de venta de pases. No implica eliminar los planes de un día. | Alta |
| DUP-04 | Salones y Actividades sin registros | El botón superior de creación y el del estado vacío ejecutan la misma función `start()`. | En vacío, mostrar solo la acción del estado vacío. Con registros, mostrar la acción superior. | Media |
| DUP-05 | Inicio del owner | **Crear plan** lleva al listado de planes y no abre el formulario. | Renombrar a **Ver planes**. Si se desea conservar “Crear plan”, implementar y verificar que abra directamente el alta respetando permisos. | Media |
| DUP-06 | Editor de Documentos | **Cancelar** cierra la edición; **Descartar borrador** elimina el borrador mediante otra acción. Los nombres no explican suficientemente la diferencia. | Usar **Cerrar edición** y **Eliminar borrador**, indicando si se pierden cambios sin guardar y qué versión publicada se conserva. | Media |

### Archivos relacionados

- DUP-01 y DUP-02: `lib/navigation.ts`, `app/admin/(portal)/socios/members-list.tsx`, `app/admin/(portal)/verificaciones/queue.tsx`, `app/admin/(portal)/s/[gymId]/[section]/section-page.tsx`.
- DUP-03 y DUP-05: `app/admin/(portal)/s/[gymId]/branch-dashboard.tsx`.
- DUP-04: `app/admin/module-workbench.tsx`.
- DUP-06: `app/admin/(portal)/modulos/[id]/legal-documents.tsx`.

## 4. Propuesta para Socios

```text
Socios                                   [+ Nueva inscripción]

Directorio | Validación de identidad (6) | Estado de pagos

Buscar socio…
Estado de identidad: [Todos los estados ▾]

Listado de socios
```

### Directorio

- Búsqueda por nombre, correo, teléfono o número de socio.
- Un selector **Estado de identidad**: Todos los estados, Pendiente de validar, Validado, Rechazado.
- Cada registro abre la ficha del socio.
- Mantener los enlaces existentes que llegan al directorio con un estado preseleccionado; cambiar etiquetas no debe romper rutas ni filtros.

### Validación de identidad

- Cola operativa de socios pendientes, con contador y actualización.
- **Ver ficha** consulta información; **Validar identidad** inicia el proceso. Son acciones distintas y se conservan según permisos.
- No repetir un filtro “Todos/Pendientes” dentro de una cola que ya contiene solo pendientes.

### Estado de pagos

- Mantener su filtro **Estado de pago**, separado del estado de identidad.
- No equiparar validación de identidad con pago ni un pago fallido con suspensión automática: puede seguir vigente la gracia.
- Recepción sigue sin Estado de cuenta, ingresos ni movimientos financieros del gimnasio.

### Alta

- Una sola acción visible **Nueva inscripción**, fuera del grupo visual de pestañas.
- La acción no debe volver a abrir el mismo formulario mientras ya se está realizando el alta.

### Escritorio y móvil

- En escritorio, título y acción principal en el encabezado; navegación debajo y filtros dentro de la vista.
- En móvil, apilar encabezado y acción. Las pestañas deben permanecer alcanzables sin desbordar el ancho de la página; los filtros usan controles con etiqueta visible.

## 5. Repeticiones que se conservan

| Controles | Motivo |
|---|---|
| Menú lateral y acceso rápido del inicio | El primero orienta; el segundo permite iniciar una tarea frecuente. |
| Ver detalle y Editar | Uno consulta y el otro modifica. Deben respetar el rol y referirse al registro correspondiente. |
| Ver PDF vigente e Historial | Consultan la versión actual y las versiones anteriores. |
| Guardar borrador y Publicar | Tienen efectos distintos y no deben unificarse. |
| Cancelar clase y Volver | El primero cancela una sesión; el segundo sale del formulario. |

## 6. Criterios de aceptación (revalidación en §9–10)

- [x] DUP-01: ya no aparecen dos controles visibles llamados “Todos” con funciones diferentes en Socios.
- [x] DUP-02: navegación y filtro de identidad se distinguen; la cola conserva actualización y acciones permitidas.
- [x] DUP-03: no existen dos acciones de mostrador con promesas diferentes que abran el mismo alta indiferenciada.
- [x] DUP-04: Salones y Actividades muestran una sola acción principal de creación tanto vacíos como con registros.
- [x] DUP-05: el texto del acceso a planes coincide con su destino real.
- [x] DUP-06: cerrar y eliminar explican consecuencias distintas; durante la confirmación solo queda una acción destructiva (“Sí, eliminar borrador”).
- [x] Los filtros y rutas conservan contexto: la ficha vuelve al directorio de su sucursal con búsqueda y filtro; el cambio de sucursal conserva el filtro (§11).
- [x] Gerente conserva Planes de solo consulta; recepción conserva estados individuales de pago sin acceso financiero agregado.
- [x] Cierre de revisión móvil: directorio y cola sin desbordamiento; contador legible activo e inactivo; en la cola, datos arriba y acciones debajo (§11).

## 7. Relación con la documentación

Complementa [12 · Navegación de sucursal y cadena](12-Navegacion-sucursal-y-cadena-v1.md) y [05 · Backlog del portal](05-Backlog-portal-gymadmin.md). Las etiquetas y distribuciones anteriores describen el estado implementado; aquí se registra una propuesta de simplificación. No se alteran reglas de planes, pagos, identidad ni permisos de backend.

## 8. Implementación (27 de noviembre de 2026)

| ID | Cómo quedó | Archivos |
|---|---|---|
| DUP-01 | Pestañas **Directorio**, **Validación de identidad** y **Estado de pagos**. En el directorio, los botones de estado pasan a un selector con etiqueta **Estado de identidad** (Todos los estados, Pendiente de validar, Validado, Rechazado), con conteos. `?estado=` sigue preseleccionando el filtro. | `lib/navigation.ts`, `socios/members-list.tsx` |
| DUP-02 | La cola se llama **Validación de identidad** y conserva contador, "Actualizar" y sus acciones **Ver ficha** / **Validar identidad** (con nombre accesible por socio). Las rutas (`?tab=por-verificar`) no cambian. | `section-page.tsx`, `verificaciones/queue.tsx` |
| Socios | Título **Socios** y una sola acción **Nueva inscripción** en el encabezado, fuera de las pestañas; mientras se hace la inscripción no se muestra. Los títulos internos pasan a h2 (un solo h1). | `section-page.tsx`, `module-workbench.tsx` (`nested`), `socios/member-payments.tsx` |
| DUP-03 | Inicio de recepción: una sola acción **Nueva inscripción**; la nota explica que el pase de día se vende con ella. | `s/[gymId]/branch-dashboard.tsx` |
| DUP-04 | Sin registros, solo se ve el botón del estado vacío ("Crear el primer salón"); con registros, el superior ("Nuevo salón"). Aplica a todo módulo con estado vacío propio. | `module-workbench.tsx` |
| DUP-05 | Acceso rápido del owner: **Ver planes**. | `branch-dashboard.tsx` |
| DUP-06 | **Cerrar edición** (con cambios sin guardar pide confirmación en línea: "se pierden; el borrador guardado no cambia") y **Eliminar borrador** (confirma y dice qué versión publicada sigue vigente). Sin diálogos del navegador. | `modulos/[id]/legal-documents.tsx` |

**Verificado en la demo local (escritorio y 390 px):** ningún control "Todos" duplicado; filtro y `?estado=pending`; cola con Ver ficha / Validar identidad y Actualizar; sin botón de inscripción mientras se inscribe; Salones vacío con una sola acción y con datos con la superior; "Ver planes"; editor de documentos con confirmación al cerrar con cambios; recepción con una sola acción y sin Estado de cuenta (también por URL); gerente con Planes de solo consulta; ancho de página 390 px en móvil. Pruebas, TypeScript y lint sin errores nuevos.


## 9. Revisión independiente y mejoras pendientes — 27/11/2026

El registro de implementación de §8 se conserva como antecedente, no como certificación definitiva. La revisión posterior confirmó las mejoras principales y encontró lo siguiente. Esta entrega solo actualiza documentación; no modifica el front.

| Prioridad | Pendiente | Criterio de cierre |
|---|---|---|
| Alta | La confirmación de documentos muestra dos botones “Eliminar borrador”, uno abre el aviso y otro elimina. | Ocultar las acciones originales durante la confirmación; usar “Sí, eliminar borrador” y “Seguir editando”. |
| Alta | El contador de la pestaña activa de validación pierde contraste. | Número legible en todos los estados y temas. |
| Alta | En móvil, los botones de la cola dejan nombres truncados como “Ximena R…”. | Datos del socio arriba y acciones debajo, sin recortes innecesarios. |
| Media | Pase de día sin recorrido específico. | Definir e implementar venta diferenciada si producto la requiere; mientras tanto mantener una sola Nueva inscripción. No volver a mostrar dos botones con el mismo destino indiferenciado. |
| Media | Dashboard con accesos, clases e ingresos de vista previa o pendientes de integración. | Conectar fuentes reales y distinguir carga, error, vacío y datos reales. No presentar simulaciones como métricas productivas. |
| Media | Estados de pago individuales simulados. | Integrar el contrato propuesto con backend y comprobar roles y sucursal; no inferir suspensión solo por fallo de pago. |
| Baja | Búsqueda, filtro y exportación presentes en módulos que nunca han tenido registros. | En vacío inicial, priorizar crear el primero; conservar filtros cuando solo la búsqueda produzca cero resultados. |

Recomendaciones adicionales, pendientes de diseño:

- Concentrar recepción en búsqueda, primeras visitas y problemas de acceso. Evitar repetir el mismo contador de validación en Atención y Hoy si no aporta información diferente.
- Mostrar Planes del gerente como consulta; su ubicación actual en Configurar sugiere una capacidad de edición que no tiene.
- Mantener mensajes distintos para guardar, cerrar y publicar documentos.
- Validar el recorrido integrado inscripción pagada → recepción → validación → acceso habilitado → consulta por gerente y owner. No está certificado de extremo a extremo con servicios reales.

## 10. Auditoría de navegación y botones — 27/11/2026

### Alcance y método

Inspección de rutas, permisos y controles en código; comprobación en navegador demo del contexto de sucursal, ficha de socio y pasos iniciales de inscripción. Se reutilizan como evidencia las comprobaciones previas de esta revisión para pestañas, estados vacíos, documentos y consulta del gerente. No se ejecutaron pagos, publicación ni eliminación de documentos. No se afirma haber probado todas las rutas del portal ni permisos reales del backend.

Las 9 pruebas existentes de `tests/navigation.test.cjs` pasan; cubren construcción de rutas y visibilidad por rol, pero no detectan todos los problemas de estado y retorno que siguen.

### Hallazgos

| ID | Prioridad | Evidencia | Ajuste pendiente |
|---|---|---|---|
| NAV-01 | Alta | Reproducido: entrar a `/admin/s/8/socios`, abrir directamente `/admin/socios/7004` (socio de Unión). La ficha dice Unión pero selector y menú siguen en Zapopan. “Volver a Socios” termina en `/admin/s/8/socios`. | Resolver el contexto con `member.gym.id`, comprobado contra las sucursales autorizadas. Volver al directorio de ese gym; nunca depender únicamente de la última sucursal visitada. |
| NAV-02 | Alta | Reproducido: capturar correo ficticio y avanzar en Nueva inscripción, volver con Anterior conserva los datos. Cambiar a Directorio y reabrir Nueva inscripción los pierde sin aviso. | Añadir “Salir de inscripción” y confirmar si hay cambios; definir borrador o advertencia al cambiar de pestaña, sucursal o ruta. |
| NAV-03 | Media | Inspección de `AssistedEnrollment`: tras confirmar pago simulado solo queda Anterior y el botón de simulación deshabilitado. No hay cierre explícito del recorrido. | Añadir salida final al directorio y, cuando la API entregue el socio creado, “Ver ficha”. No inventar ID ni afirmar un alta real en la demo. |
| NAV-04 | Media | `MembersList` mantiene búsqueda/filtro en estado local; el selector no actualiza URL. `switchBranchHref` conserva `tab`, pero descarta `estado`. | Definir y aplicar conservación de filtros al volver de ficha o cambiar de sucursal; mantener los parámetros permitidos y sincronizar selección con URL. Evidencia de código, no prueba completa del historial del navegador. |
| NAV-05 | Media | `SectionPage` usa `gyms` pero ignora `error` y `reload` del proveedor: ante fallo inicial de carga puede quedar en “Cargando…”. Si la sucursal no existe, solo muestra un aviso. | Ofrecer “Reintentar” para fallo de carga y retorno a Inicio/Sucursales para contexto inexistente, respetando rol y paquete. Evidencia de código. |
| NAV-06 | Baja | En consola, el encabezado de Socios depende de una acción de alta que superadmin no tiene; el directorio solo renderiza h2 oculto. | Mostrar h1 de sección independientemente de que el rol pueda crear. Mantener el botón de alta condicionado al permiso. Evidencia de código. |

Archivos relacionados: `shell.tsx` (contexto recordado), `socios/[id]/member-view.tsx` (retorno genérico), `branches.tsx` (resolución de última sucursal), `module-workbench.tsx` (`AssistedEnrollment`), `socios/members-list.tsx`, `lib/navigation.ts`, `s/[gymId]/[section]/section-page.tsx`.

### Navegación que sí funciona en el alcance revisado

- Directorio, Validación de identidad y Estado de pagos son destinos distintos con etiquetas claras.
- Nueva inscripción no se ofrece otra vez mientras el formulario está abierto.
- Anterior/Continuar conservan los datos de inscripción mientras no se sale del componente (comprobado entre Correo y Datos).
- El cambio normal de sucursal conserva la pestaña permitida; comprobado con Actividades.
- Los módulos vacíos ofrecen crear el primer registro; con datos muestran la acción superior.
- El gerente consulta planes sin controles de edición. La visibilidad de Estado de cuenta excluye recepción.
- Documentos pregunta antes de cerrar con cambios; el aviso de eliminación explica que la versión publicada sigue vigente. Falta eliminar el botón duplicado de confirmación.

### Botones necesarios para completar los recorridos

- [x] Volver a Socios con sucursal correcta, conservando contexto permitido.
- [x] Salir de inscripción, con advertencia de cambios sin guardar.
- [x] Volver al directorio al terminar la simulación; Ver ficha solo cuando exista un socio creado por API.
- [x] Reintentar cuando falla la carga de sucursales/sección.
- [x] Retorno seguro ante sucursal inexistente o no disponible.
- [x] Confirmación de eliminación con una sola acción destructiva inequívoca.

No agregar botones redundantes donde ya existe una salida suficiente. Separar correcciones de navegación, mejoras de presentación e integración pendiente.

## 11. Implementación de §9–10 (27 de noviembre de 2026)

| ID | Cómo quedó | Archivos |
|---|---|---|
| §9 Documentos | Durante la confirmación se ocultan las acciones originales; quedan **Sí, eliminar borrador** (o **Sí, cerrar sin guardar**) y **Seguir editando**. | `modulos/[id]/legal-documents.tsx` |
| §9 Contador | Contador propio (`.tab-count`): oscuro sobre claro en la pestaña activa y claro sobre oscuro en la inactiva; nombre accesible "N pendientes". | `section-page.tsx`, `globals.css` |
| §9 Cola móvil | Nombre completo arriba (sin truncar) y **Ver ficha** / **Validar identidad** debajo; en escritorio, en la misma fila. | `verificaciones/queue.tsx`, `globals.css` |
| §9 Vacío inicial | Si un módulo nunca tuvo registros, no se muestran búsqueda, filtro ni exportación; solo crear el primero. Con registros y búsqueda sin resultados, los filtros siguen. | `module-workbench.tsx` |
| §9 Recepción | Inicio centrado en búsqueda, **Primeras visitas (N)** y **Problemas de acceso hoy** (entradas rechazadas con motivo). El contador de validación ya no se repite en Atención ni en Hoy. | `branch-dashboard.tsx` |
| §9 Gerente | En el menú, **Planes y cobros (consulta)** (`readOnly` en la sección). | `lib/navigation.ts`, `shell.tsx` |
| NAV-01 | La ficha y la validación usan la sucursal del socio (`member.gym.id`, solo si la cuenta la puede ver): menú, selector y **Volver a Socios de {sucursal}**. | `branches.tsx` (`useMemberBranch`), `member-view.tsx`, `validation-flow.tsx`, `shell.tsx` |
| NAV-02 | La inscripción se guarda como borrador de la pestaña del navegador por sucursal: al volver se recupera ("Empezar de nuevo" disponible). **Salir de inscripción** confirma si hay datos y los borra. | `socios/enrollment.tsx` |
| NAV-03 | Tras el pago simulado: **Terminar y volver al directorio**, con aviso de que la demo no crea un socio. Sin "Ver ficha" (no hay socio creado por API). | `socios/enrollment.tsx` |
| NAV-04 | Búsqueda (`q`) y filtro (`estado`) viven en la URL; la ficha regresa al directorio con ambos; al cambiar de sucursal se conserva el filtro (no la búsqueda). Prueba en `tests/navigation.test.cjs`. | `members-list.tsx`, `branches.tsx`, `lib/navigation.ts` |
| NAV-05 | Fallo al cargar sucursales: **Reintentar**. Sucursal inexistente o ajena: **Ir al inicio** y, con varias, **Ver sucursales**. | `section-page.tsx` |
| NAV-06 | El h1 de la sección se muestra aunque el rol no pueda crear (superadmin ve "Socios" sin "Nueva inscripción"). | `section-page.tsx` |

**Verificado en la demo local:** NAV-01 (de Zapopan a la ficha de un socio de Unión: selector en Unión y "Volver" a `/admin/s/7/socios`); NAV-04 (filtro y búsqueda en la URL, regreso desde la ficha con ambos, cambio de sucursal con `?estado=pending`); NAV-02 (recupera el correo al volver a la pestaña; salir confirma y borra); contador legible en ambos estados; sucursal inexistente con salidas; un solo botón destructivo en documentos; vacío sin búsqueda ni exportación; menú del gerente; Inicio de recepción; h1 del superadmin; cola en 390 px sin desborde ni nombres truncados. 146 pruebas; TypeScript y lint sin errores nuevos.

**Sigue abierto (producto o backend, no se resolvió en el front):**

- Venta diferenciada del pase de día: se mantiene una sola **Nueva inscripción**; el pase aparece como plan "Pase de día · 1 visita" dentro de la inscripción simulada.
- Indicadores con datos reales (accesos, clases, ingresos): siguen marcados como **Vista previa** o **Pendiente de integración**.
- Estados de pago individuales: contrato propuesto, pendiente de backend (roles, sucursal; un fallo no implica suspensión).
- Recorrido integrado inscripción pagada → recepción → validación → acceso → consulta por gerente y owner: no certificado con servicios reales.
- Advertencia en tiempo real al abandonar la inscripción por el menú: se resolvió con el borrador recuperable; no se intercepta la navegación.
