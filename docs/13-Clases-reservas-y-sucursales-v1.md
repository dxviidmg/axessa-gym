# Clases, reservas y sucursales — decisiones confirmadas v1

Fecha: 25 de noviembre de 2026.
Estado: decisiones aprobadas. **Front implementado con mocks** el 25 de noviembre de 2026 (§7); backend pendiente.
Referencia: D-64; complementa D-60 y D-62.

## 1. Asistencia desde la consola

El superadmin puede consultar y asistir a las sucursales autorizadas desde `console.`. El recorrido consola → sucursales → detalle debe funcionar, incluyendo selector y contexto de sucursal. No requiere cambiar al hostname `admin.` ni concede automáticamente facultades de owner: se conservan los permisos de asistencia y publicación de D-58.

## 2. Sucursal en borrador

Mientras la sucursal esté en borrador, GymPartner no permite acciones sobre ella: inscripción, compra, reserva ni acceso. El personal autorizado sí puede preparar y editar la configuración de la sucursal, según su rol. No se bloquea todo el portal administrativo por el estado de borrador.

La interfaz debe distinguir “Sucursal en preparación” de una restricción por permisos. La activación conserva los requisitos existentes de la guía. El bloqueo de acciones también debe validarse en el servidor.

## 3. Configuración inicial y capacidad

Salones y actividades empiezan vacíos: sin registros de ejemplo ni valores precargados. Antes de programar una clase se requiere crear un salón y una actividad. El estado vacío explica qué falta y lleva al formulario correspondiente cuando el rol puede configurarlo.

El aforo máximo del salón es obligatorio. Ninguna clase ni sus reservas puede superar la capacidad permitida. No hay lista de espera.

## 4. Estados de una sesión

Los mismos tres estados aplican a todas las sucursales; no son configurables por el owner:

| Estado | Significado |
|---|---|
| Programada | Sesión definida con actividad, salón, fecha, horario y cupo. No necesita otro estado “Creada”. |
| Cancelada | No se impartirá; cierra reservas, conserva historial y notifica a quienes reservaron, según RN-78. |
| Concluida | Sesión finalizada, conservada para consulta e historial. |

No se agregan estados Retrasada ni Pospuesta. Cancelar una sesión es distinto de cancelar la reserva individual de una persona.

Propuesta pendiente de confirmación: pasar automáticamente a Concluida al llegar la hora de fin, sin interpretarlo como comprobación de asistencia. La confirmación del usuario cubre los tres estados, no el mecanismo de transición.

## 5. Tiempos de reservas por sucursal

Cada sucursal configura sus propios tiempos. Se aplican por igual a todas sus clases; no se capturan por actividad ni por sesión. Otra sucursal puede tener tiempos diferentes.

| Campo visible | Qué define |
|---|---|
| Abrir reservas con anticipación de | Cuánto antes del inicio se habilita la reserva. |
| Cerrar reservas antes del inicio | La anticipación mínima para realizar una reserva. |
| Permitir cancelaciones hasta | La anticipación mínima para cancelar una reserva desde la app. |

No hay valores precargados. Las unidades, límites y reglas exactas del instante de corte deben definirse en el contrato antes de implementar; no se fijan números con esta decisión.

Una cancelación permitida libera el lugar. Otra persona puede reservarlo si sigue abierto el periodo de reservas, quedan lugares y cumple los requisitos del plan. Sin lista de espera ni reasignación automática. Se mantiene RN-79: sin sanciones por inasistencia, invitados sin reserva y reserva independiente del control de acceso.

## 6. Pendientes de implementación

- Corregir carga y selector de sucursales en la consola del superadmin.
- Separar configuración del staff y bloqueo de acciones de GymPartner durante el borrador.
- Retirar salones y actividades de ejemplo del flujo inicial.
- Agregar la configuración de los tres tiempos a nivel sucursal, su persistencia y validaciones.
- Representar Programada, Cancelada y Concluida; confirmar el mecanismo de conclusión.
- Validar cupo y liberación de lugares también en servidor, evitando sobrecupo ante reservas simultáneas.
- Confirmar endpoints y actualizar contrato, mocks y pruebas antes de declarar integración completa.

No se afirma que estos cambios ya estén implementados por haber actualizado este documento.

## 7. Implementación en el front (25 de noviembre de 2026)

Con mocks; el servidor debe repetir todas las validaciones.

| Punto | Qué se hizo |
|---|---|
| Asistencia desde la consola (§1) | En `console.` el superadmin carga las sucursales autorizadas y entra a "Toda la cadena" y a cada sucursal con selector y migas. Franja fija "Asistencia de Axessa" que aclara que publicar y los cambios de dinero los hace el propietario. Sus secciones siguen limitadas por rol (D-58). |
| Borrador (§2) | Ya no se atenúa Operar. Aviso "Sucursal en preparación": el equipo puede trabajar y los socios aún no pueden inscribirse, comprar, reservar ni entrar. Es distinto del mensaje de permisos ("no disponible para tu rol"). En GymPartner, una sucursal con `setup_state: draft` muestra "Próximamente" y no ofrece inscripción ni acceso. |
| Configuración vacía (§3) | Salones y actividades sin registros de ejemplo. Estado vacío propio con botón para crear el primero; "Antes de programar clases" lleva directo al formulario (`?nuevo=1`). Aforo obligatorio con su explicación. |
| Estados (§4) | Programada, Cancelada y Concluida. "Concluida" se muestra al pasar la hora de fin y no indica asistencia; vista "Anteriores". Botón "Cancelar clase" para distinguirlo de cancelar una reserva. |
| Tiempos de reserva (§5) | Pestaña **Tiempos de reserva** en Configurar › Clases y reservas, solo owner, sin valores precargados, con ejemplo del efecto. La agenda avisa si faltan ("tus socios aún no pueden reservar") o muestra los tiempos vigentes. |

**Contrato propuesto (por confirmar con backend):** `GET/PUT /api/staff/gyms/{gymId}/class-settings/` con `ClassSettings` / `ClassSettingsInput`. Cada tiempo es `{ value, unit }` con unidad `minutes`, `hours` o `days`; `null` = sin configurar. Límites: apertura de 1 hora a 60 días; cierre menor que la apertura (0 = hasta el inicio); cancelación de 0 a 7 días. Corte, con I = inicio de la clase: se reserva si `I − apertura ≤ ahora < I − cierre` y hay lugar; se cancela si `ahora < I − límite`. Cambiar tiempos ya configurados pide motivo y aplica a reservas nuevas. Lógica compartida en `lib/class-settings.ts`; pruebas en `tests/class-settings.test.cjs`; escenario "Tiempos de reserva" en el panel de mocks.

**Sigue pendiente:** API de salones, actividades, sesiones y reservas (hoy la agenda vive en memoria del navegador); mecanismo de conclusión en servidor; lista de reservados; bloqueo en servidor de acciones de GymPartner en borrador; horario del salón por día.

## 8. Qué está aprobado y qué es propuesta (conciliado con doc 06, 26 de noviembre de 2026)

| Tema | Aprobado (D-64) | Propuesta (se muestra en la demo, no es regla) |
|---|---|---|
| Estados de una sesión | Programada, Cancelada y Concluida; sin retrasada ni pospuesta | Pasar a Concluida automáticamente al terminar la hora de fin |
| Tiempos de reserva | Tres tiempos por sucursal, iguales para todas sus clases, sin valores precargados | Unidades (minutos, horas, días), límites (apertura 1 h–60 días; cierre menor que la apertura; cancelación 0–7 días) y fórmula de corte |
| Cancelar una reserva | Permitido dentro del límite de la sucursal; libera el lugar; sin lista de espera ni sanciones | — |
| Cancelar una sesión | "Solo esta" o "esta y las siguientes", con aviso a los reservados (RN-78) | — |
| Cupo | Nunca mayor que el aforo del salón | Control atómico en servidor (`CLASS_FULL`) según doc 06 §13 |

El doc 06 §13 y su tabla de configuración ya remiten a esta tabla: "cancelar hasta la hora de inicio" y `reservation_open_days` quedan sustituidos por D-64.
