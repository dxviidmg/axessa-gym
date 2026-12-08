# Backlog — portal-gymadmin (recepción, manager, owner, superadmin)

> Actualización v1.2 (D-55): [Planes, cobros e invitados](09-Planes-cobros-e-invitados-v1.2.md). Prevalece sobre las propuestas previas de cambiar planes vendidos, mes calendario obligatorio, pérdida del invitado por saldo del titular o suspensión antes de agotar gracia. Frontend y mocks disponibles; endpoints nuevos siguen propuestos.
> Actualización v1.3 (D-56): calendario de cobro de la sucursal, plan por pasos con botones ⓘ, estados borrador/en venta/ya no se ofrece y cambio de precio programado en `/admin/modulos/planes`. El módulo "Políticas de cobro" sale del menú.
> Actualización D-57: [Contrato, privacidad y políticas](10-Contrato-privacidad-y-politicas-v1.md) implementado en front con mocks (ADM-311).
**Base:** `00-Documento-maestro-reglas-de-negocio.md` v1.1 · **Fecha:** 17 de noviembre de 2026
**Código:** `axessa-gym/app/admin/*`, `lib/staff.ts`

## Cómo leer este backlog

| Prioridad | Significado |
|---|---|
| **P0** | Necesario para abrir Bellwort |
| **P1** | Poco después de abrir |
| **P2** | Después; opcional para Bellwort |

| Dependencia | Significado |
|---|---|
| **API** | Requiere un endpoint nuevo o modificado en el backend Django. Mientras no exista, se puede trabajar con mocks. |
| **⚠️ Cliente** | La regla depende de una respuesta del cliente. Se construye como configurable. |

Roles: **R** = Recepción · **M** = Manager · **O** = Owner · **S** = Superadmin.

Reglas transversales (de `CLAUDE.md`):

- Sistema visual de Bellwort.
- Layout de escritorio con barra lateral.
- Permisos por rol desde `GET /api/me/`.
- Toda acción sensible pide motivo y queda en auditoría (RN-02).

---

## Estado actual (ya implementado)

| Pantalla | Archivo |
|---|---|
| Menú lateral por rol, tema claro y oscuro, salir | `(portal)/shell.tsx` |
| Cola de verificaciones pendientes | `verificaciones/queue.tsx` |
| Lista de socios y ficha con identidad, documentos y rechazo con motivo | `socios/members-list.tsx`, `socios/[id]/member-view.tsx` |
| Captura de INE, pasaporte y foto, y validación | `socios/[id]/validar/*` |
| Resumen de gimnasios | `gimnasios/gyms-overview.tsx` |

---

## E0. Base

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-001 | Ampliar el menú con los módulos nuevos agrupados: **Operación** (Recepción, Socios, Accesos, Clases, Cobranza), **Configuración** (Planes, Conceptos, Reglas de cobro, Áreas, Salones, Tarjetas, Stripe), **Administración** (Personal, Auditoría, Reportes). | 2 | P0 | Todos | — |
| ADM-002 | Permisos en `lib/staff.ts` para las acciones nuevas: `canEditPrices` (O), `canRescind` (M, O), `canRemoteOpen` (R, M, O), `canProgramClasses` (M, O), `canVoidCharges` (O), `canRefund` (según el caso configurado). | RN-01, RN-16, RN-30, RN-65 | P0 | — | API |
| ADM-003 | Selector de sucursal persistente para staff con varias sucursales. | RN-03 | P1 | M, O | — |

## E1. Ficha del socio (ampliación)

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-101 | Pestaña **Suscripción**: plan, estado comercial y motivo, inicio, próximo cobro, fallas acumuladas, visitas restantes y vigencia (plan por visitas), versión de contrato. | 4.1, RN-10, RN-21 | P0 | Todos | API |
| ADM-102 | Pestaña **Cargos y pagos**: concepto, monto, estado (RN-81), folio, recibo, intentos. Anular un cargo solo el owner, con motivo. | RN-30, RN-57, RN-81 | P0 | Todos (anular: O) | API |
| ADM-103 | **Finalizar cancelación en mostrador**: mostrar la solicitud y su fecha, validar que no haya adeudos, aplicar la penalización si existe plazo forzoso y confirmar. | RN-28 a RN-31 | P0 | R, M, O | API, ⚠️ conflicto con el anexo |
| ADM-104 | **Reconexión** desde `suspended`: mostrar si está dentro de la ventana y el monto; enviar la liga de pago. | RN-63, RN-64 | P0 | R, M, O | API, ⚠️ costo y ventana |
| ADM-105 | **Rescindir** con motivo del catálogo del anexo; pide confirmación y deja auditoría. | RN-65 | P0 | M, O | API |
| ADM-106 | **Revocación**: registrar la solicitud dentro de 10 días hábiles y mostrar si el socio ya usó el servicio (check-ins). | RN-62 | P1 | R, M, O | API, ⚠️ reembolso |
| ADM-107 | **Reembolso** según el caso configurado: conceptos y porcentajes precargados, autorización por rol. | RN-08 | P1 | Según el caso | API, ⚠️ casos |
| ADM-108 | Pestaña **Invitados**: pases usados en el mes e invitados registrados con su estado de identidad. | RN-70 | P0 | Todos | API |
| ADM-109 | Pestaña **Accesos**: check-ins con área, punto de acceso, origen (`qr`, `qr_invitado`, `mifare`, `remoto`, `manual`) y contador diario. | RN-50 a RN-53 | P1 | Todos | API |

## E2. Recepción

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-201 | **Alta asistida**, en pasos: correo con código dictado por el cliente → datos → aviso de privacidad aceptado por el cliente → captura de identificación y foto (reutilizar `validar/*`) → elegir plan → **QR en pantalla y liga por correo** al checkout → pantalla "esperando pago…" que se actualiza sola. | 3.1, RN-04, RN-05 | P0 | R, M, O | API, T2 |
| ADM-202 | La **validación** de un socio que se autoregistró muestra si el aviso de privacidad ya fue aceptado antes de permitir la captura. | 3.1 | P0 | R, M, O | API |
| ADM-203 | **Validar invitados**: aparecen en la cola de verificaciones marcados como invitado, con el socio que los invitó. | RN-70 | P0 | R, M, O | API |
| ADM-204 | **Venta del plan por visitas y del día extra** desde mostrador, con liga o QR de pago para el cliente. | RN-68, RN-69 | P0 | R, M, O | API |
| ADM-205 | **Accesos en vivo**: últimos check-ins y rechazos con motivo, por área. | RN-50 | P1 | R, M, O | API, T5 |
| ADM-206 | **Apertura remota** de un punto de acceso, ligada a un socio, invitado o pase, con motivo. Muestra la confirmación del gateway. | RN-48 | P0 | R, M, O | API, T5 |
| ADM-207 | **Entrada manual** cuando el gateway no confirma la apertura, ligada a la persona, con motivo. | RN-49 | P0 | R, M, O | API |
| ADM-208 | **Pase de día y tarjetas MIFARE**: venta, asignación leyendo la tarjeta, devolución y tarjeta no devuelta. | RN-34 a RN-39 | P2 | R, M, O | API |

## E3. Configuración (owner)

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-301 | **Planes**: nombre, tipo (mensual o por visitas: número de visitas y días de vigencia), **cupo máximo** (con ocupación actual), áreas de acceso y actividades permitidas, conceptos que aplican, activo o inactivo. | RN-41, RN-66 a RN-68, RN-76 | P0 | O | API |
| ADM-302 | **Conceptos de cobro**: tipo, nombre, monto con IVA, recurrencia, momento del primer cobro, vigencia, planes y activo. Al cambiar un precio, elegir si aplica a los socios actuales o solo a las altas nuevas. | RN-24, RN-66 | P0 | O | API |
| ADM-303 | ✅ *(rehecha por D-54: **Políticas de cobro** en `/admin/modulos/politicas`, ver seguimiento)* **Reglas de cobro**: ventana (día de inicio y fin), reintentos, días de gracia, **número de fallas y modo de conteo** (mismo cargo o meses distintos), anular cargos al suspender, referencia de la ventana de reconexión, renovación (automática o plazo fijo), días de aviso, finalizar en mostrador sí/no, días hábiles de revocación y pases de invitado al mes. | RN-17 a RN-21, RN-27, RN-28, RN-61 a RN-64, RN-70 | P0 | O | API, ⚠️ valores Bellwort |
| ADM-304 | *(D-54: ahora es parte de cada política recurrente)* **Plazo forzoso y penalización**: el owner los configura una sola vez; después quedan de solo lectura con la nota "solo el superadmin puede cambiarlos". | RN-25, RN-26 | P1 | O | API |
| ADM-305 | **Casos de reembolso**: tabla de caso, conceptos, porcentaje, plazo y rol que autoriza. Vacía por defecto (sin reembolsos). | RN-08 | P1 | O | API, ⚠️ casos |
| ADM-306 | **Áreas de acceso**: nombre, horario por día de la semana (incluido 24 h), puntos de acceso asignados. Empieza en blanco, sin plantillas (D-53). | RN-72 | P0 | O | API |
| ADM-307 | **Cierres programados**: área o sucursal, fechas, motivo. Valida el aviso mínimo de 48 h, avisa a los socios y marca si el cierre supera 7 días (compensación automática). | RN-73, RN-74 | P1 | O, M | API, T6 |
| ADM-308 | **Catálogo de motivos**: rechazo de identidad (ya existe), rescisión (anexo) y apertura remota o entrada manual. | RN-16, RN-65 | P1 | O | API |
| ADM-309 | ⏳ **Pendiente de decisión (D-51).** Conectar Stripe (Connect) y ver el estado de la cuenta conectada. No implementar hasta decidir entre Connect y la integración actual. | RN-56 | — | O, S | Decisión |
| ADM-310 | **Inventario de tarjetas MIFARE** y precio de la tarjeta perdida. | RN-01, RN-39 | P2 | O | API |
| ADM-311 | ✅ *(D-57, front con mocks)* **Contrato, aviso de privacidad y políticas** en `/admin/modulos/contratos`: obligatorios y políticas, versión vigente, borrador, historial con texto, preparar → vista previa → publicar con motivo, solicitud de nueva aceptación de privacidad (publicado vs. pendientes de aceptar) y contrato ligado a cambios de precio. Carga en PDF o por secciones, visor del PDF con token, aviso de escaneado, confirmación del archivo al publicar y "Subir PDF como asistencia" para superadmin (D-58). Reglamento y políticas se agregan con nombre y PDF en un solo paso (owner, o superadmin como asistencia). Publica el owner. | RN-10, RN-10 bis, RN-62 | P0 | O, S (ver) | API |

## E4. Clases

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-401 | **Salones**: nombre, aforo máximo y horario disponible. | RN-75 | P1 | O | API |
| ADM-402 | **Actividades**: nombre, instructor, duración, cupo (validado contra el aforo) y planes permitidos (con la opción "todos los planes"). | RN-76 | P1 | O | API |
| ADM-403 | **Calendario semanal del salón**: crear una sesión eligiendo actividad, día y hora, y la repetición (**una sola vez** o **cada semana**, con días marcados y fecha final). Impide empalmes en el mismo salón. | RN-77 | P1 | M, O | API |
| ADM-404 | **Editar o cancelar** una sesión preguntando "¿Solo esta o esta y las siguientes?". Al cancelar con reservas, avisa a los reservados. | RN-78 | P1 | M, O | API, T6 |
| ADM-405 | **Lista de reservados** por sesión, para recepción. | RN-79 | P1 | R, M, O | API |
| ADM-406 | **Tiempos de reserva de la sucursal** (D-64): abrir reservas, cerrar reservas y límite para cancelar, iguales para todas las clases; sin valores precargados. Contrato: `GET/PUT staff/gyms/{id}/class-settings/`. | RN-79 | P1 | O | API |

## E5. Cobranza

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-501 | **Pagos**: folio, socio, concepto, monto, comisión, neto, estado, referencia de Stripe, recibo y depósito. Filtros por fecha, concepto y estado. | RN-57, RN-58 | P0 | M, O | API |
| ADM-502 | **Cobros del periodo**: avance de la ventana del 1 al 5, con cobrados, fallidos y en verificación bancaria. | RN-17, RN-81 | P0 | M, O | API |
| ADM-503 | **Riesgo**: socios en gracia, morosos y con fallas acumuladas (cerca de suspenderse); y suspendidos con su fecha límite de reconexión. | RN-19, RN-21, RN-63 | P0 | R, M, O | API |
| ADM-504 | **Facturación**: exportar pagos del mes con folio para la factura global y las solicitudes de CFDI (proceso manual con N-Fact). | RN-80 | P0 | M, O | API, ⚠️ proceso del hotel |

## E6. Dashboard y reportes

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-601 | Dashboard: socios por estado, **cupo ocupado por plan**, verificaciones pendientes, ingresos del mes y accesos de hoy. | RN-67 | P1 | M, O | API |
| ADM-602 | Reportes de accesos: check-ins por área y día, **contador diario por persona** y alertas (dos accesos en menos de 1 minuto, cambios de dispositivo). | RN-53, RN-54, RN-44 | P1 | M, O | API |
| ADM-603 | Reporte de clases: ocupación por actividad y sesión. | RN-79 | P2 | M, O | API |

## E7. Personal y auditoría

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-701 | **Personal**: invitar por correo (Clerk), asignar rol y sucursales, desactivar. | RN-03 | P0 | O | API |
| ADM-702 | **Auditoría**: lista filtrable de acciones sensibles con quién, cuándo, qué y motivo. | RN-02 | P1 | O | API |

## E8. Superadmin

| ID | Historia | RN | Prio | Roles | Dep. |
|---|---|---|---|---|---|
| ADM-801 | **Organizaciones**: alta, sucursales y estado del servicio. | 2 | P0 | S | API |
| ADM-802 | **Gateways y dispositivos**: alta, puntos de acceso, última conexión, edad de la copia local y alertas. | RN-45 a RN-47 | P1 | S | API, T3, T5 |
| ADM-803 | *(Sustituida por D-57: el superadmin ya no publica contratos; el plazo y la penalización viven en el plan.)* | — | — | — | — |

---

## Orden sugerido

### Seguimiento UI/API: creación de sucursales (21 de noviembre de 2026)

Implementado como prototipo en develop-fco: botón Crear sucursal para owner en /admin/gimnasios y página /admin/gimnasios/nuevo. Tres pasos: datos, horarios, revisión. Conserva los campos al retroceder mientras la página está montada. Valida campos obligatorios, teléfono mexicano de 10 dígitos, CP de 5 dígitos, al menos un día abierto y cierre posterior a apertura. Copia lunes a viernes. Incluye resumen lateral y finalización de vista previa explícita. No llama a un endpoint de escritura, no persiste datos ni agrega registros ficticios a la lista real. Recargar o salir descarta los datos del prototipo.

La organización se debe derivar de la asignación del owner en servidor. No se inventa un nombre de cadena ni se permite enviar un tenant arbitrario. El estado Borrador, los campos de contacto/dirección y los límites son propuestas UX pendientes de contrato backend. No se muestran cuotas disponibles inventadas.

Horarios 24/7: implementada la opción «Abierto las 24 horas, todos los días». Al activarla se omiten los campos diarios y su validación; la revisión y el resumen muestran operación continua de lunes a domingo. Al desactivarla se recuperan los horarios previamente capturados. Pendiente acordar con backend la representación explícita de operación 24/7 (por ejemplo un indicador booleano); no enviarlo como 00:00–00:00 ni 00:00–23:59, que podrían interpretarse como intervalo vacío o dejar un minuto sin cobertura. Sigue siendo un prototipo sin persistencia.

| Necesidad | Endpoint/contrato | Evidencia y estado |
| --- | --- | --- |
| Listar sucursales | GET /api/staff/gyms/ | Confirmado en origin/develop de axessa_gym, commit 5dc19e6: StaffGymListView.get; ya usado por el front. |
| Crear sucursal | POST /api/staff/gyms/ (ruta propuesta) | No existe método post en la vista revisada. Implementar o confirmar otra versión/ruta. Debe autorizar owner, resolver tenant en servidor, validar límites y auditar. |
| Consultar detalle/configuración | GET /api/staff/gyms/{id}/ (propuesto) | Por confirmar/implementar. El GET /api/gyms/{id}/ existente devuelve datos para socios, no el contrato de configuración. |
| Guardar dirección/contacto y horarios | Incluir en creación atómica o endpoints propios | Por definir. Confirmar esquema, zona horaria, horario nocturno, múltiples intervalos, obligatoriedad de campos y manejo de errores por campo. Evitar una sucursal parcialmente creada si falla un horario. |
| Consultar capacidad del tenant | Capacidades y límite de sucursales en /api/me/ o endpoint propio | Por confirmar/implementar. Mostrar usados/máximo solo con datos reales y volver a comprobar al crear, incluyendo concurrencia. |
| Borrador y activación | Estado y transición de activación por definir | Propuesta UX, no equivale al saas_status actual. Confirmar requisitos y permisos antes de exponer un botón de activación. |

Respuesta de creación requerida: identificador real, datos normalizados y estado. Errores esperados: validación por campo, sesión expirada, rol sin permiso, límite alcanzado y fallo de servidor. No reintentar automáticamente un POST incierto: definir idempotencia/consulta de resultado. El alta del owner dentro de su tenant corresponde a la decisión reciente del producto; los documentos antiguos del backend reservaban el alta de gyms al superadmin y deben actualizarse junto con los permisos.

Actualización (contract-first): "Crear sucursal" ya llama a `POST /api/staff/gyms/` (contrato `GymCreate` en `docs/api/openapi.yaml`) con `Idempotency-Key` por intento. Solo tras 201 navega a `/admin/gimnasios/{id}`, con recarga completa para que `/api/me/` incluya la sucursal, y ahí aparece la guía "Prepara tu gimnasio". Errores: 400 por campo, 409 límite del paquete, 404/405 "aún no disponible en el servidor". Con mocks, la sucursal se guarda en el navegador por escenario y se borra con "Reiniciar datos simulados".

### Secuencia general

### Ficha de configuración de sucursal existente

Implementada la ruta /admin/gimnasios/{id} y el botón Configurar sucursal para owner en cada tarjeta. La ficha consulta GET /api/staff/gyms/ con el token de Clerk y selecciona el ID dentro de la lista autorizada. Nombre, número de socios y validaciones pendientes provienen de esa respuesta; no se fija ningún gimnasio de ejemplo. Incluye carga, error con reintento y sucursal no encontrada. No se afirma que el estado de configuración esté completo o incompleto porque el endpoint no lo devuelve.

Diseño: encabezado de sucursal, indicadores reales, navegación de configuración y tarjetas para datos generales, horarios (incluye 24/7), planes/precios, personal, áreas/accesos, cobros/reglas e identidad visual. Los enlaces de socios y validaciones mantienen el filtro gym. Los campos de edición son propuestas en memoria; valores desconocidos se presentan como pendientes de consulta, no como datos vacíos confirmados. No hay solicitudes de escritura, invitaciones reales ni cambios en horarios. El branding y la conexión de pagos se reconocen como configuración de cadena, con alcance pendiente de definir.

| Sección | Contrato pendiente |
| --- | --- |
| Datos generales | GET de detalle administrativo y PATCH /api/staff/gyms/{id}/ (ruta propuesta; confirmar/implementar), dirección/contacto y validaciones. |
| Horarios | GET/PUT de horarios, cerrado por día, operación nocturna y 24/7; cerrar contrato antes de persistir. |
| Planes/precios | CRUD administrativo, conceptos y asignación a sucursal. No confundir el listado público de planes con edición administrativa. |
| Personal | Listado por sucursal, invitación, rol y asignaciones; permisos y alcance en servidor. |
| Áreas/accesos | CRUD de áreas/puntos y asociación de dispositivos; estado y autorización de apertura remota por separado. |
| Cobros/reglas | Confirmar contrato vigente de configuración y Stripe Connect; existe staff/tenant/stripe/ en el backend revisado, pero no se asume compatible con las reglas nuevas. |
| Marca | Lectura/edición de branding de cadena y política de personalización por sucursal. Colores del portal: propuesta `GET/PUT staff/brand/` (docs/16 §10; front y mock listos). Nombre y logotipo pendientes. |
| Estado de configuración | Respuesta del servidor con requisitos satisfechos/pendientes y elegibilidad de activación. No calcular avance ficticio a partir de formularios sin guardar. |

1. **E0** (base), **E3** (Planes, Conceptos, Reglas de cobro y Áreas) y **E7** (Personal). Stripe Connect (ADM-309) queda pendiente de decisión. Sin esta configuración no se puede vender.
2. **E2** (alta asistida, validación de invitados, venta del plan por visitas, apertura remota y entrada manual) y **E1** (ficha ampliada).
3. **E5** (cobranza) y **E8** (organizaciones).
4. **E4** (clases) y **E6** (reportes).
5. Tarjetas MIFARE y pase de día (P2).

## Paquete de un solo gimnasio: experiencia del owner — implementado en front, pendiente de backend

Decisión del usuario: la capacidad contratada del tenant determina si el portal ofrece una experiencia de un solo gym o de múltiples gyms. No deducir el modo únicamente del número de sucursales creadas.

Contrato propuesto, pendiente de confirmar/implementar en el contexto de tenant (por ejemplo GET /api/me/): gym_limit, gym_count, gym_management_mode (single/multi), primary_gym_id y can_create_gym. El backend calcula estos valores a partir del paquete y las asignaciones autorizadas; los nombres definitivos quedan por acordar.

- Paquete con límite de un gym y gym existente: abrir directamente /admin/gimnasios/{id}, con su ID autorizado. Mostrar «Configurar mi gimnasio»; no volver a ofrecer creación.
- Paquete con límite de un gym y sin gym: dirigir a /admin/gimnasios/nuevo para configurar el primero.
- En modo single, no mostrar la barra lateral de administración de cadena, el selector/listado de gimnasios ni el dashboard agregado que únicamente indicaría «1 gimnasio». Diseñar navegación propia del gym para conservar socios, operación, horarios, personal, planes y cobros, además de sesión y ayuda. No basta con cambiar la redirección: también debe adaptarse el shell. La distribución final de esta navegación está pendiente de diseño.
- Si se abre /admin/gimnasios manualmente en modo single, redirigir a configurar el gym existente o crear el primero, según el contexto confirmado.
- Paquete multi: mantener listado, navegación de cadena y dashboard agregado aunque todavía tenga solo un gym creado.
- El backend valida el límite al crear, incluso ante peticiones concurrentes. El front no autoriza por ocultar botones ni acepta capacidades o tenant arbitrarios del navegador.
- Si un paquete single tiene más de un gym por migración o reducción del paquete, devolver una discrepancia explícita: no elegir uno arbitrariamente ni eliminar/ocultar definitivamente registros. Definir conteo de suspendidos/archivados y reglas de cambio de paquete.
- Si falla la consulta del contexto, mostrar error recuperable; no inferir modo single, acceso autorizado ni permiso para crear.
- Alcance: owner. Los destinos operativos de manager/recepción y la consola de superadmin se mantienen sujetos a sus propias reglas.

Criterios de validación pendientes: single con cero/uno, multi con uno/varios, URL directa del listado, límite concurrente, cambio de paquete y respuesta inconsistente. Ver el estado de implementación en la sección siguiente.

## Seguimiento de implementación (21 de noviembre de 2026, develop-fco)

### Paquete de un solo gimnasio

Implementado en el front; **depende de que `GET /api/me/` devuelva `tenant`** con `gym_limit`, `gym_count`, `gym_management_mode`, `primary_gym_id` y `can_create_gym`. Mientras el backend no lo envíe, el modo es `unknown` y el portal se comporta como hasta ahora (listado de gimnasios), con un aviso al owner.

| Pieza | Archivo | Comportamiento |
| --- | --- | --- |
| Regla de decisión | `lib/gym-experience.ts` | Calcula `single`, `multi`, `unknown` o `invalid` y el destino. Nunca elige un gym arbitrario. |
| Hook | `app/admin/(portal)/shell.tsx` → `useGymExperience()` | Solo aplica al owner; otros roles devuelven `null`. |
| Destino al entrar | `admin-home.tsx` | Single → `/admin/gimnasios/{id}` o `/admin/gimnasios/nuevo`. Multi o unknown → listado. Invalid → aviso, sin redirigir. |
| Navegación | `shell.tsx` | En single se oculta "Gimnasios" y aparece "Mi gimnasio" (o "Configurar mi primer gimnasio"). |
| Listado abierto por URL | `gimnasios/gym-experience-guard.tsx` | En single redirige al destino; en unknown o invalid muestra el aviso. |
| Botón "Crear sucursal" | `gimnasios/create-gym-link.tsx` | Con paquete confirmado, solo si `canCreate`. En unknown se conserva; el servidor valida el límite al crear (409). |
| Página de creación | `gimnasios/nuevo/create-gym.tsx` | Bloqueada si el paquete no permite crear. En single sin gym: título "Configura tu gimnasio" y sin enlaces al listado. |
| Configuración del gym | `gimnasios/[id]/gym-settings.tsx` | En single se ocultan los enlaces "Todos los gimnasios". |
| Pruebas | `tests/gym-experience.test.cjs` | Single con cero y un gym, discrepancias, multi con y sin límite, valores inválidos. |

Pendiente: contrato `tenant` en `/api/me/`, validación concurrente del límite al crear (backend), reglas de cambio de paquete y diseño final de la navegación propia del gym en modo single.

### Módulos del backlog en el portal (ADM-001)

Los módulos definidos en `lib/admin-modules.ts` ya son navegables:

- La barra lateral muestra los grupos **Operación, Configuración, Administración y Plataforma**, filtrados por rol (`modulesByGroup`).
- Cada módulo abre `/admin/modulos/{id}` (`app/admin/(portal)/modulos/[id]/`), con selector de sucursal si el staff tiene varias. Los módulos de Plataforma no piden sucursal.
- El contenido es la **vista previa en memoria** de `module-workbench.tsx` (`PrototypeProvider` montado en el shell): datos de ejemplo, validaciones locales y auditoría simulada. **No llama a la API, no guarda, no cobra ni abre puertas**; al recargar se pierde.
- Las pantallas reales existentes (Verificaciones, Gimnasios, Socios) siguen en el menú principal.

| Historia | Estado en el front |
| --- | --- |
| ADM-001 Menú por grupos | Hecho |
| ADM-002 Permisos por acción (`lib/staff.ts`) | Hecho (falta usarlos cuando haya API) |
| ADM-201 Alta asistida | Vista previa de 6 pasos; pendiente API y reutilizar la captura existente |
| ADM-206/207 Apertura remota y entrada manual | Vista previa con estados de espera, confirmación y sin respuesta |
| ADM-301 a ADM-311 Configuración | Formularios de vista previa con validaciones (ventana de cobro, reintentos, cupo vs. aforo, empalmes, aviso de 48 h) |
| ADM-401 a ADM-405 Clases | Programar y cancelar ("solo esta" / "esta y las siguientes") en vista previa; la generación real de la serie es del backend |
| ADM-501 a ADM-504 Cobranza | Tabla de ejemplo y export CSV de la demo |
| ADM-701/702 Personal y auditoría | Vista previa; la auditoría muestra las acciones simuladas |
| ADM-801 a ADM-803 Superadmin | Vista previa en el grupo Plataforma |
| ADM-101 a ADM-109 Ficha del socio ampliada | **Pendiente** (siguiente bloque sugerido, junto con conectar los módulos a sus endpoints) |

Pruebas agregadas: `tests/admin-modules.test.cjs` (ids únicos, visibilidad por rol, orden de grupos, validaciones). Se agregó `npm test` y se permitió `require()` en `tests/**/*.cjs` en ESLint.

Pendientes de lint que ya existían antes de este bloque (no introducidos aquí): `setState` dentro de `useEffect` en `shell.tsx`, `members-list.tsx`, `verificaciones/queue.tsx`, `gym-view.tsx` y `access.tsx`; `Date.now()` en render en `access.tsx`; `window.location.assign` en `staff-api.ts`.

### Guía de configuración inicial (22 de noviembre de 2026)

Implementada en `app/admin/(portal)/gimnasios/[id]/setup-guide.tsx`, en el Resumen de la sucursal, contra los mocks de `GET /api/staff/gyms/{id}/setup/` (D-52, RN-82):

- Avance de pasos obligatorios, botón al siguiente paso y estado de cada paso (pendiente, completo, por revisar, omitido, lo configura Axessa).
- Cada paso lleva a su módulo (`/admin/modulos/{id}?gym=`) o a la sección de la ficha.
- Pagos: "Volver a verificar" (las llaves se cargan en Django) y "Omitir por ahora" con motivo.
- "Activar sucursal" solo cuando el servidor responde `can_activate`, con confirmación; 409 `SETUP_INCOMPLETE` se muestra al owner.
- La tarjeta "Estado de configuración" ya muestra Borrador o Activa con el avance real.
- Orden: obligatorios 1–6 (datos generales, reglas de cobro, conceptos, planes, contrato, pagos); recomendados: 7 personal y 8 horarios y áreas; 9 lectores, a cargo de Axessa. Horarios y áreas dejó de ser obligatorio.

Pendiente: que los pasos guarden datos de verdad (hoy los módulos son vista previa) y el contrato de cada paso.

### Políticas de cobro (22 de noviembre de 2026, D-54)

Pantalla propia en `app/admin/(portal)/modulos/[id]/billing-policies.tsx` (módulo `politicas`, reemplaza a `reglas`), conectada al contrato `GET/POST /api/staff/gyms/{id}/billing-policies/` y `PUT .../{policy_id}/` con mocks:

- Lista con tipo, versión, resumen y cuántos planes la usan. Estado vacío "Aún no tienes políticas de cobro".
- Formulario en blanco. Primero el **tipo de cobro**; solo se muestran sus campos. Opciones con texto para el owner (nada de `same_charge` ni `calendar_year` en pantalla).
- Recurrente: cobro mensual, si el pago falla, reconexión, baja y plazo forzoso opcional. Pago único: vigencia y días extra.
- Editar pide motivo y guarda la versión N+1; el tipo no se cambia.
- La guía marca "Políticas de cobro" completo cuando la sucursal tiene al menos una (en el mock; en real lo calcula el servidor).
- Validaciones en `lib/billing-policies.ts` (`tests/billing-policies.test.cjs`).

Pendiente: en **Planes**, elegir la política (y validar compatibilidad con los conceptos), invitados por mes y precio por día extra (hoy campos de vista previa); pantalla de configuración de la sucursal para aviso de cierres, compensación y apertura de reservas; venta de días extra en recepción y en la app.

### Personal e invitaciones — D-59 (24 de noviembre de 2026)

Frontend y contratos de demostración de ADM-701/702 en `modulos/personal`: correo, rol, sucursal única según paquete, límites 3/5/5, invitaciones de 3 días, detalle e historial, cambio de acceso y baja con motivo. Liga de aceptación con Clerk fuera del layout de staff. Sin horarios visibles ni transferencia. Backend y correo reales pendientes; ver [11](11-Personal-invitaciones-y-accesos-v1.md).

### Navegación por sucursal — D-60 (24 de noviembre de 2026)

Un solo menú por contexto (docs/12 §8): sucursal en `/admin/s/{id}/…` con Operar, Configurar y Reportes; organización en `/admin/organizacion/…`; "Toda la cadena" en `/admin/cadena` con selector en la barra superior para owner de varias sucursales y superadmin. Las rutas anteriores de `/admin/modulos/*` redirigen a su sección. Pendiente: Inicio por rol, comparativo de reportes y copiar configuración.

### Cobros sueltos y reembolsos — D-61 (25 de noviembre de 2026)

Pestañas de Planes y cobros reescritas para el owner: cobros sueltos solo con tarjeta perdida u otro (lo del plan se queda en el plan, con enlace), y reembolsos con porcentaje por cobro, plazo desde el pago en días naturales o hábiles, quién autoriza y aviso de que el caso entra al contrato (enlace a Documentos). Pendiente de backend: `charge-concepts` y `refund-cases`.

### Clases, salones, actividades y áreas — D-62 (25 de noviembre de 2026)

Agenda de clases con requisitos visibles (salón y actividad), selección desde listas, hora de fin y cupo calculados, validación de aforo, horario del salón y empalmes, repetición semanal con resumen y cancelación con alcance y motivo (`lib/class-schedule.ts`, pruebas en `tests/class-schedule.test.cjs`). Salones con horario desde–hasta; actividades con quién puede reservar; áreas con horario en tres modos y planes que pueden entrar. Tarjetas en Operar › Accesos. Pendiente de backend: rooms, activities, session-series, sessions, reservations y access-areas; horario de salón por día.

### Menú Operar — D-63 (25 de noviembre de 2026)

Socios junta la lista, Por verificar y el Alta de socio (botón, no menú). Accesos pasa a Bitácora de accesos y Cobranza a Estado de cuenta. Pendiente: rediseñar la bitácora (filtros por fecha, resultado y área; detalle del rechazo) y el estado de cuenta con datos reales de la API.

### D-64 — ajustes aprobados, pendientes de implementación (25 de noviembre de 2026)

Fuente: [13 · Clases, reservas y sucursales](13-Clases-reservas-y-sucursales-v1.md).

- Asistencia de superadmin desde `console.` con contexto y carga de sucursales autorizadas.
- Borrador: configuración disponible al staff autorizado; acciones de GymPartner bloqueadas.
- Salones y actividades vacíos, aforo máximo obligatorio, sin lista de espera.
- Estados iguales para todas las sucursales: Programada, Cancelada y Concluida. Automatización de conclusión por confirmar.
- Tres tiempos configurables por sucursal, iguales para sus clases: apertura de reservas, cierre de reservas y límite de cancelación.
- Cancelar reserva libera lugar, disponible para otra persona mientras la ventana siga abierta.
- Confirmar endpoints, persistencia, validaciones y pruebas antes de marcar completado.

### Datos simulados por modo (25 de noviembre de 2026)

Los mocks muestran datos coherentes con el modo del owner y el estado de cada sucursal (doc 08, "Datos simulados según el modo"): una sucursal en operación con socios, pagos, accesos y clases; una en preparación vacía. Socios y verificación ya tienen simulador. Sigue pendiente pasar a contrato (OpenAPI) las pantallas en vista previa: áreas, cierres, motivos, cobros sueltos, reembolsos, bitácora, tarjetas, estado de cuenta, salones, actividades, sesiones, reportes y auditoría.

### Modo demo local sin Clerk — etapa 1 (26 de noviembre de 2026)

`npm run dev:demo` → `/demo`: propietario de una o varias sucursales, gerente, recepción y superadmin con datos simulados, sin Clerk ni backend. Detalle y pendientes en [14](14-Modo-demo-local-sin-Clerk-v1.md) §12.


Ajuste 26/11/2026: gerente consulta Planes sin editar; recepción consulta estados individuales en Socios, sin Estado de cuenta. Implementación y pendientes de revisión: [doc 12, ajuste de permisos](12-Navegacion-sucursal-y-cadena-v1.md).

### Revisión de navegación — ajustes (26 de noviembre de 2026)

Implementados los ajustes pendientes del doc 12 ("Ajuste de permisos y revisión visual"): Socios en móvil sin desborde, aviso de la demo sin tapar la barra lateral, "Ver pendientes" filtrado de verdad, Inicio por rol con origen de cada indicador, asistencia del superadmin con organización y alcance, y docs 06/13 conciliados.

### Acciones y filtros duplicados — doc 15 (27 de noviembre de 2026)

DUP-01 a DUP-06 implementados: Socios (Directorio, Validación de identidad, Estado de pagos y Nueva inscripción), selector de estado de identidad, una sola acción de mostrador, una sola acción de crear en vacío, "Ver planes" y editor de documentos con "Cerrar edición" / "Eliminar borrador".
