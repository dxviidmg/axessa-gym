# Contrato, aviso de privacidad y políticas por sucursal — v1

Fecha: 24 de noviembre de 2026.

Estado: decisiones de producto confirmadas en conversación y propuestas pendientes identificadas por separado. Este documento no acredita una implementación del frontend o backend ni una revisión jurídica. Complementa el documento maestro; señala las reglas anteriores que requieren sincronización.

Pantalla: `/admin/modulos/contratos?gym={id}`.

## 1. Decisiones confirmadas por el cliente

| Tema | Decisión |
|---|---|
| Preparación y responsabilidad del contenido | El cliente y su abogado entregan y autorizan los documentos. La relación con el abogado es responsabilidad del cliente. |
| Papel de Axessa | Proporciona el espacio para la comunicación entre el gimnasio y sus usuarios, la publicación y el registro de aceptaciones. No redacta ni revisa jurídicamente el contenido. |
| Alcance | Los documentos se administran por sucursal, aunque varias pertenezcan a la misma razón social. |
| Revisión y aprobación | Las realiza el owner. Se elimina la revisión o aprobación obligatoria por Axessa/superadmin de la propuesta anterior. |
| Borradores | Como máximo un borrador activo por documento. |
| Checkout abierto | En una publicación normal conserva los documentos que se presentaron hasta que caduque. |
| Cambio del aviso de privacidad para usuarios existentes | Se envía correo notificando el cambio y se solicita volver a firmar, virtualmente o de manera física en recepción. |
| Cambio de precio programado | Se debe subir un nuevo contrato vinculado al cambio. |
| Reglamento y demás políticas | El owner decide cuáles actualiza y cuáles mantiene; no se sustituyen automáticamente por cambiar el contrato. |
| Formato del reglamento y las políticas | También se cargan como archivos PDF, por sucursal. Cada documento conserva su propio borrador, versiones e historial. |
| Observaciones jurídicas y coordinación con abogado | No se incorpora un flujo de coordinación, revisión o notificaciones jurídicas a cargo de Axessa. Esto no elimina el correo al usuario solicitado para cambios de privacidad. |

## 2. Reglas que se conservan

- Aviso de privacidad: aceptación antes de capturar identificación y fotografía.
- Contrato con su anexo técnico: aceptación en el checkout de contratación y pago.
- Cada documento tiene versiones. Una versión publicada no se edita ni se sobrescribe; se prepara otra.
- Cada usuario o contratación conserva la versión exacta que aceptó y su evidencia: fecha, canal, IP cuando corresponda y personal que asistió, si aplica.
- El contrato debe reflejar las condiciones del plan contratado sin obligar a redactar un contrato completo por plan. Las condiciones comerciales se consultan de su configuración, no se recapturan en esta pantalla.
- Los días hábiles de revocación pertenecen al contrato.
- La configuración inicial comienza vacía, sin documentos de otro gimnasio ni cláusulas precargadas.
- Toda publicación exige motivo y queda en auditoría.
- La sucursal nueva no se activa mientras falten contrato con anexo y aviso de privacidad vigentes.
- Publicar una versión no reemplaza retrospectivamente los documentos aceptados. Solicitar una nueva aceptación de privacidad es un proceso independiente y trazable.

## 3. Flujo UX resultante

Propuesta simplificada a partir de las respuestas del cliente:

**Preparar documento → Vista previa → Confirmar y publicar por el owner.**

Se eliminan los estados de revisión jurídica por Axessa, la aprobación del superadmin y la evidencia de revisión del abogado como requisitos del portal.

La pantalla presenta:

1. Aviso de privacidad.
2. Contrato con anexo técnico.
3. Reglamento y otras políticas que el gimnasio decida gestionar, con carga de PDF en la tarjeta de cada documento.

Cada documento muestra versión vigente, fecha de publicación, quién publicó, motivo, historial y, cuando corresponda, borrador en preparación.

Acciones del owner propuestas: preparar borrador, guardar, previsualizar, publicar y consultar historial. No existe edición directa de una versión publicada.

La carga en PDF del reglamento y las demás políticas está confirmada. Sigue el mismo flujo de preparación, vista previa y publicación por el owner: subir un archivo nuevo prepara una nueva versión y no sobrescribe la publicada. Esta decisión no exige editar su contenido en un editor de texto.

### Cambios de privacidad

Separar dos estados visibles:

- **Documento publicado.**
- **Usuarios pendientes de aceptar.**

El envío de correo no equivale a aceptación. Conservar los registros de notificación y de aceptación por separado.

En recepción firma el usuario. El personal registra la evidencia correspondiente; una casilla marcada por el staff no sustituye la firma del usuario. Falta definir el mecanismo de evidencia para la firma física.

### Cambios de precio

Relacionar el nuevo contrato con el cambio de precio programado. Mantener identificadas las versiones de reglamento y políticas que el owner decide conservar, junto con las que decide actualizar.

No asumir que subir el nuevo contrato autoriza por sí solo el siguiente cargo ni que modifica la aceptación histórica. El requisito de nueva aceptación para socios actuales sigue pendiente.

## 4. Retiro excepcional de documentos — propuesta pendiente de aprobación

El cliente preguntó por el procedimiento; no lo ha aprobado todavía.

Se propone una acción **“Retirar de nuevas contrataciones”**, para casos como un archivo equivocado, información publicada por error o una corrección importante.

1. Solo el owner, con motivo obligatorio y auditoría.
2. El documento deja de utilizarse en nuevas contrataciones.
3. No se borran el documento ni sus aceptaciones anteriores.
4. Si falta un documento obligatorio vigente, se bloquean nuevas inscripciones hasta publicar un reemplazo. No se cancelan automáticamente membresías existentes.
5. Como excepción a la publicación normal, se invalidan los checkouts pendientes que contienen el documento retirado y se pide revisar el reemplazo antes de pagar. Este tratamiento requiere aprobación expresa de producto.

Microcopy propuesto:

> Este documento dejará de usarse para nuevas contrataciones. Las aceptaciones anteriores se conservarán. Los registros pendientes deberán revisar el documento de reemplazo.

No implementar esta propuesta como regla confirmada sin resolver su aprobación.

## 5. Pendientes de producto

- Plazo para que los usuarios existentes vuelvan a aceptar un aviso de privacidad actualizado.
- Qué ocurre si no lo aceptan: no se ha autorizado bloqueo de acceso ni aceptación automática.
- En un cambio de precio, si basta la notificación del nuevo contrato o debe aceptarse antes del siguiente cargo.
- Aprobación del retiro excepcional y su efecto en checkouts abiertos.
- Cómo se registra y conserva la firma física realizada en recepción.
- Tratamiento accesible de archivos PDF y límites de carga. El formato PDF para reglamento y políticas ya está confirmado.
- Qué reglamentos y políticas requieren aceptación independiente, y en qué momento.
- Permisos de consulta del manager y facultades excepcionales del superadmin. No se infieren de la aprobación del owner.

## 6. Sincronización documental e implementación pendiente

- `docs/05-Backlog-portal-gymadmin.md`: actualizar ADM-311 y ADM-803 para quitar la publicación exclusiva del superadmin y la configuración contractual de condiciones que pertenecen al plan.
- `docs/00-Documento-maestro-reglas-de-negocio.md` y `docs/01-Registro-de-decisiones.md`: incorporar formalmente las decisiones confirmadas de este documento y conciliar permisos anteriores.
- `lib/setup-steps.ts`: corregir la ayuda que sitúa ambas aceptaciones al pagar; privacidad se acepta antes de capturar identidad.
- `lib/admin-modules.ts`: sustituir el formulario genérico de contrato por el flujo aprobado, cuando se solicite su implementación.
- Diseñar contratos de API para borradores, versiones, publicación, auditoría, documentos aceptados y nuevas solicitudes de aceptación. No se afirma que ya existan.
- El correo de actualización de privacidad y el registro de firma virtual o física necesitan implementación e integración. No se han enviado notificaciones desde esta tarea.

Esta entrega guarda las decisiones. No cambia código ni publica documentos del gimnasio.

## 7. Implementación del front (24 de noviembre de 2026)

Hecho con mocks en `/admin/modulos/contratos` (`legal-documents.tsx`, `lib/legal-docs.ts`): obligatorios (privacidad, contrato con anexo) y políticas; versión vigente, publicación, motivo, borrador e historial con texto; flujo preparar → vista previa → publicar; carga en PDF o por secciones de texto con índice (D-58: el owner sube el PDF en la tarjeta del documento, visor con token, huella sha256, aviso de escaneado, confirmación del archivo al publicar; el superadmin puede subir un PDF como asistencia y publica el owner). Reglamento y políticas también en PDF: "Agregar política" pide nombre y PDF juntos; el superadmin puede agregarlas con PDF como asistencia; contrato sin condiciones comerciales y con días de revocación; contrato ligado a un cambio de precio, con aviso en Planes; privacidad con "Documento publicado" y "Usuarios pendientes de aceptar" por separado. Sincronizados `lib/setup-steps.ts`, `lib/admin-modules.ts`, ADM-311/803, BE-306, D-57 y RN-10 bis. **No implementado**: retiro excepcional (§4), plazo y efecto de no reaceptar, registro de firma física, visor de PDF accesible en el checkout de la app, permisos de manager y superadmin (solo lectura para superadmin).
