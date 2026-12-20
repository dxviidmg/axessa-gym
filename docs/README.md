# Documentación del proyecto

Documentos de negocio, decisiones y backlogs de Axessa Gym. El código vive en la raíz del repo; las reglas de diseño y de trabajo para el código están en [`../CLAUDE.md`](../CLAUDE.md).

| Documento | Para qué sirve | Quién lo usa |
|---|---|---|
| [00 · Documento maestro de reglas de negocio](00-Documento-maestro-reglas-de-negocio.md) | **Fuente única de verdad.** Reglas RN-xx, estados, configuración y pendientes. | Todos |
| [01 · Registro de decisiones](01-Registro-de-decisiones.md) | Cada decisión (D-xx), qué documento anterior reemplaza y cambios al modelo de datos. | Todos |
| [03 · Validación UI/UX](03-Validacion-UI-UX.md) | Decisiones de pantalla y contratos de API que pidió el front, con su estado. | Front, back |
| [04 · Backlog app-gympartner](04-Backlog-app-gympartner.md) | Historias APP-xxx de la app de socios. | Front |
| [05 · Backlog portal-gymadmin](05-Backlog-portal-gymadmin.md) | Historias ADM-xxx del portal del personal y su avance. | Front |
| [06 · Contexto para backend v1.1](06-Contexto-backend-v1.1.md) | Explicación detallada de las reglas para implementarlas en Django. | Back |
| [07 · Backlog backend](07-Backlog-backend.md) | Historias BE-xxx, ligadas a las pantallas del front. Reemplaza a `axessa_gym/TASKS.md`. | Back |
| [08 · Flujo contract-first](08-Flujo-contract-first.md) | Cómo diseñar endpoints desde las pantallas con mocks, contrato y pruebas. | Front, back |
| [09 · Planes, cobros e invitados v1.2](09-Planes-cobros-e-invitados-v1.2.md) | Decisiones confirmadas, UX, contratos y pendientes de esta entrega. | Producto, front, back |
| [10 · Contrato, privacidad y políticas](10-Contrato-privacidad-y-politicas-v1.md) | Documentos legales por sucursal, PDF, versiones y aceptaciones. | Producto, front, back |
| [11 · Personal e invitaciones](11-Personal-invitaciones-y-accesos-v1.md) | Roles, asignación única, límites, invitaciones y estado de implementación. | Producto, front, back |
| [12 · Navegación: sucursal y cadena](12-Navegacion-sucursal-y-cadena-v1.md) | Navegación aprobada D-60; ajustes de asistencia y borrador D-64 pendientes. | Producto, front |
| [13 · Clases, reservas y sucursales](13-Clases-reservas-y-sucursales-v1.md) | Decisiones D-64: asistencia, borrador, estados y tiempos por sucursal. Front con mocks; backend pendiente. | Producto, front, back |
| [14 · Modo demo local sin Clerk](14-Modo-demo-local-sin-Clerk-v1.md) | Revisar perfiles con sesión y API simuladas, aislado del backend real. Etapas 1 y 2 implementadas (`npm run dev:demo`): portal, consola y GymPartner en `app.localhost`. | Front, QA |
| [15 · Revisión de acciones y filtros duplicados](15-Revision-acciones-y-filtros-duplicados-v1.md) | Hallazgos, referencias ScreensDesign y simplificación del portal. Implementado en el front (§8 y §11); abiertos los puntos de producto/backend. | Producto, front, QA |
| [16 · Tema, paleta y personalización del portal](16-Tema-paleta-y-personalizacion-del-portal-v1.md) | Colores de marca, estados fijos y controles legibles. Implementado en el front (§10); endpoint de marca pendiente en el backend. | Producto, diseño, front, QA |
| [17 · Jerarquía de controles y catálogo](17-Jerarquia-de-controles-y-catalogo-v1.md) | Qué es botón, campo, pestaña, filtro o estado; jerarquía de botones y catálogo vivo en `/admin/componentes`. Implementado en el front. | Diseño, front, QA |
| [18 · Revisión UI/UX de GymPartner](18-Revision-UI-UX-GymPartner-Bellwort-v1.md) | Documentos antes de aceptar, cobros con fecha, reintentar pago, etiquetas y causas de bloqueo. Implementado en el front (§8). Decisiones en §9: sin horario por plan, invitados bloqueados mientras el titular no tenga acceso, y pagar o cambiar tarjeta detrás de bandera. | Producto, diseño, front |
| [19 · Primera visita: validación de identidad](19-Primera-visita-validacion-de-identidad-v1.md) | Confirmar datos, INE y fotografía en mostrador con guías de captura y revisión final. Implementado en el front; corregir datos es una propuesta de contrato. | Producto, front, backend |
| [20 · Gateway de acceso: hardware, red y llaves](20-Gateway-de-acceso-hardware-y-llaves-v1.md) | Cómo se integran el lector QR y el relé Dingtian, red aislada por función, formato del QR firmado, rotación anual de llaves y prueba de banco (T3). Propuesta. | Back, hardware, producto |
| [21 · Cambios del front, diciembre 2026](21-Cambios-diciembre-2026-v1.md) | Registro de socios, alta en mostrador, publicación de documentos en 2 pasos, datos de la sucursal, rutas nuevas del contrato y configuración de producción (subdominios, Clerk). | Front, producto |
| [API · índice de contratos](api/README.md) | Qué endpoints faltan en el backend (estado `propuesta`), por tema, con historias y el doc que los explica. El contrato es `api/openapi.yaml`. | Backend, front |
| [API · Contrato OpenAPI](api/openapi.yaml) | El contrato de la API: rutas, esquemas, ejemplos y estado de cada endpoint. | Front, back |

## Convenciones

- Los números de archivo indican el orden de lectura. El 02 no existe; no renumerar los demás para no romper referencias.
- Las reglas (RN-xx), decisiones (D-xx) e historias (APP-, ADM-, BE-) **no cambian de número**. Una regla modificada conserva su número; una nueva toma el siguiente libre.
- Si un documento contradice al 00, manda el 00. Si hay que cambiar una regla, se agrega una decisión nueva en el 01.
- ⚙️ configurable · ⚠️ pendiente del cliente · ⏳ pendiente técnico o de decisión.
