# Personal, invitaciones y accesos — v1

Fecha: 24 de noviembre de 2026. Pantalla: `/admin/modulos/personal?gym={id}`.

## Decisiones confirmadas

- Solo el propietario administra personal y revisa las bajas.
- Roles: **Propietario**, **Gerente** y **Recepcionista**. Superadmin pertenece a Axessa y no se asigna desde Personal.
- Una persona/correo solo puede tener **un rol y una sucursal dentro de la organización**. No se permite trabajar como personal en varias organizaciones. No crear cuentas nuevas para eludir esta restricción.
- Límites por sucursal: **3 propietarios, 5 gerentes y 5 recepcionistas**.
- Se invita por correo: liga para registrarse o iniciar sesión con Clerk y aceptar la invitación del propietario. El owner no captura nombre ni contraseña.
- La invitación vence en **3 días**.
- Paquete de un gimnasio: asignación automática, sin preguntar sucursal. Paquete de varias sucursales: lista actualizada y selección de **una sola** sucursal.
- No implementar transferencia de propiedad.
- No incluir filtro de inactividad ni bajas automáticas por falta de actividad.
- Quitar acceso de personal conserva identidad, membresía de socio e historial.
- Alta, cambio de rol/sucursal y baja requieren motivo y auditoría.

## Horarios: capacidad futura, desactivada

Propietarios y gerentes pueden entrar en cualquier momento. Se contempla restringir a recepcionistas por turno en el futuro, mediante `enforce_work_schedule` en la asignación de personal.

**En esta etapa el campo es `false` para todos.** No se muestran turnos, controles de horario ni bloqueos de acceso en el frontend. No se implementa restricción por horario. Agregar el campo real a Django es trabajo pendiente de backend; incorporarlo al contrato del front no modifica la base de datos.

## Pantalla implementada

- Lista por persona con búsqueda por nombre/correo, filtros por estado y, solo para paquete múltiple, por sucursal.
- Estados: con acceso, invitación pendiente, vencida, cancelada y sin acceso.
- Contadores por rol en la sucursal seleccionada: activos e invitaciones vigentes que reservan cupo.
- Invitar: correo → rol explicado → sucursal única cuando aplica → motivo → revisión → confirmación.
- No hay empleados precargados en una sucursal nueva; solo se presenta el propietario existente. Los escenarios de ejemplo del panel Mocks son explícitamente de demostración.
- Detalle: permisos del rol, sucursal, última actividad del portal, vencimiento de invitación, historial y condición de socio cuando el servidor la proporciona.
- Acciones: cambiar rol o sustituir sucursal en accesos activos, reenviar/cancelar invitación y quitar acceso con confirmación de impacto.
- No se permite desde esta pantalla alterar el propio acceso ni dejar una sucursal sin propietario activo. El backend debe aplicar estas protecciones transaccionalmente.
- Para alguien sin acceso se ofrece **Invitar de nuevo**, conservando identidad e historial. No se implementa reactivación inmediata: esa decisión quedó sin respuesta. La nueva invitación requiere aceptación.
- Se mantiene el diseño del portal: Inter, tarjetas, tema claro por defecto, modo oscuro existente, diseño responsive y ayudas ⓘ.

## Liga de aceptación

Ruta frontend: `/admin/invitacion?token=...`. Está fuera del layout que exige ser staff, porque el destinatario todavía no tiene ese acceso. También es **pública en el middleware** (`isPublicPath` en `lib/portals.ts`, usado por `proxy.ts`): sin sesión no se redirige a `/sign-in`, para no perder el token; la propia página ofrece registrarse o iniciar sesión y regresa a la misma liga. La vista previa se consulta sin token (`useApi` ya no envía `Bearer null`).

1. Consultar el estado y contexto mínimo de la invitación.
2. Si no hay sesión, crear cuenta o iniciar sesión con Clerk conservando el destino de la invitación.
3. Presentar rol y sucursal; pedir **Aceptar invitación**.
4. El servidor verifica el correo de Clerk, vigencia, cancelación, cupo y unicidad de asignación antes de conceder acceso.
5. Mostrar aceptación confirmada, o explicar vencimiento/cancelación/cuenta incorrecta sin revelar datos de otras organizaciones.

Los mocks ofrecen una liga **de demostración**, visible únicamente en ese modo. No envían correos, no verifican criptográficamente tokens Clerk y no conceden permisos reales. La aceptación simulada permite recorrer el flujo y actualizar el estado de la lista; no cambia los permisos de `/api/me/`.

## Reglas de coherencia y decisiones de implementación

- Las invitaciones vigentes reservan cupo hasta su vencimiento. Es una medida propuesta para impedir sobreasignaciones; confirmar esta política al integrar backend.
- Reenviar invalida la liga anterior y renueva 3 días. Cambiar un correo equivocado se resuelve cancelando la invitación y creando otra.
- Normalizar el correo para detectar duplicados. En producción también debe comprobarse la identidad vinculada de Clerk: un correo alterno no debe permitir múltiples asignaciones.
- La baja revoca la autorización de personal de la organización, no elimina al usuario ni su sesión global de Clerk. Validar cada operación incluso si el portal quedó abierto.
- La guía marca Personal como completo cuando existe gerente o recepcionista activo en la sucursal. Invitaciones pendientes no equivalen a personal activo. Sigue siendo recomendado y nunca bloquea activación.
- El listado de sucursales administrables de un owner y su única asignación laboral son conceptos distintos. El frontend usa las sucursales que autoriza el servidor para administrar; no crea varias asignaciones de personal. Confirmar alcance administrativo del owner en Django y migrar cuentas antiguas con asignaciones múltiples sin descartarlas silenciosamente.

## Contratos propuestos

Documentados en `docs/api/openapi.yaml`, con tipos generados, fixtures y MSW:

| Operación | Ruta |
|---|---|
| Consultar equipo, sucursales disponibles, paquete y límites | `GET /api/staff/team/` |
| Crear invitación con clave de idempotencia | `POST /api/staff/team/invitations/` |
| Sustituir rol y sucursal única | `PATCH /api/staff/team/{staff_id}/access/` |
| Reenviar / cancelar / quitar acceso / volver a invitar | `POST /api/staff/team/{staff_id}/{resend,cancel,deactivate,reinvite}/` |
| Consultar invitación por token | `GET /api/staff-invitations/{token}/` |
| Aceptar con sesión Clerk | `POST /api/staff-invitations/{token}/accept/` |

La organización, identidad del actor, fecha de auditoría y permisos proceden del servidor. `revision` evita sobrescribir cambios concurrentes. `enforce_work_schedule` es informativo y `false`; no lo escribe el formulario. La lista productiva no expone tokens de invitación: `demo_invitation_url` existe solo para recorrer los mocks.

## Pendiente de integración real

- Persistencia Django, unicidad por identidad, límites y reserva de cupos bajo transacción.
- Emisión segura de tokens, correo, seguimiento de entrega y aceptación con correo verificado de Clerk.
- Revocación de permisos y conexiones abiertas; permisos de propietario y protección del último propietario.
- Auditoría persistente con identidad real del actor y conservación de nombres históricos.
- Migración del modelo actual `StaffInfo.role + gyms` a una asignación laboral única y distinción de sucursales administrables.
- Confirmación de la política de reactivación inmediata frente a nueva aceptación; no se presume reactivación inmediata.
- Campo de horario en base de datos, siempre desactivado en esta etapa.

Esta entrega implementa frontend y simulación contractual. No envía invitaciones reales ni modifica cuentas o permisos productivos.

## Verificación de esta entrega

- Rama `develop-fco`. Suite de 101 pruebas aprobada, incluyendo contratos de fixtures y reglas de personal.
- TypeScript sin errores y lint de los archivos de esta implementación aprobado.
- El build de producción no pudo completarse: primero falló la descarga de fuentes y, al reintentar con red, Turbopack falló creando su proceso de transformación CSS. No se afirma validación visual autenticada ni correo real.
- Para probar: abrir Personal y elegir en el panel Mocks “Solo propietario”, “Equipo e invitaciones” o “Recepción sin cupo”. Crear una invitación y abrir su detalle para acceder a la liga de demostración.
