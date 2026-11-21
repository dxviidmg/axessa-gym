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

## Convenciones

- Los números de archivo indican el orden de lectura. El 02 no existe; no renumerar los demás para no romper referencias.
- Las reglas (RN-xx), decisiones (D-xx) e historias (APP-, ADM-, BE-) **no cambian de número**. Una regla modificada conserva su número; una nueva toma el siguiente libre.
- Si un documento contradice al 00, manda el 00. Si hay que cambiar una regla, se agrega una decisión nueva en el 01.
- ⚙️ configurable · ⚠️ pendiente del cliente · ⏳ pendiente técnico o de decisión.
