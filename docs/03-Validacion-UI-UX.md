# Validación UI/UX — GymPartner

## Arquitectura de portales y subdominios — implementación local parcial

### Estado al 21 de noviembre de 2026

Implementado en develop-fco: un proyecto Next.js, selección del portal por hostname, login identificado por portal, retorno de Google a /auth/callback y comprobación del rol informado por /api/me/. Los fallos al consultar permisos muestran error y reintento. La consola exige superadmin; GymStaff admite owner, manager y receptionist. La navegación por hostname no reemplaza las comprobaciones de permisos y tenant en Django.

Arranque en PowerShell:

```powershell
cd C:\Users\pako_\Documents\ChatGPT\gym\axessa-gym
npm.cmd run dev
```

| URL local | Destino después del login |
| --- | --- |
| http://app.localhost:3000 | /gimnasios — GymPartner |
| http://admin.localhost:3000 | /admin — GymStaff |
| http://console.localhost:3000 | /platform — Consola Axessa |

Las tres raíces llevan a /sign-in en su propio hostname. localhost:3000 conserva las rutas anteriores. La consola reutiliza las vistas existentes de gimnasios y socios bajo /admin; su portada está separada y señala como pendientes las altas de tenants, invitaciones de owners, módulos y límites. No se crearon endpoints ni cuentas ni se asignaron privilegios.

Configuración: next.config.ts admite estos hosts de desarrollo. Para un dominio real, NEXT_PUBLIC_PORTAL_DOMAIN debe contener solo el dominio raíz (por ejemplo axessa.com, sin protocolo, puerto ni diagonal); todavía se requieren DNS, HTTPS, despliegue y configuración de Clerk. Usar la misma aplicación/instancia de Clerk para los tres portales de un mismo entorno. No cambiar claves de desarrollo por claves de producción para probar localhost.

Pendiente externo: autorizar en CORS del backend los orígenes http://app.localhost:3000, http://admin.localhost:3000 y http://console.localhost:3000, y comprobar su validación de tokens y roles. La consulta /api/me/ debe responder con el perfil y staff.role cuando corresponda. Clerk maneja sesiones de desarrollo de forma distinta a producción: puede requerir login por hostname; no se ha validado SSO entre estos tres hosts ni el OAuth completo con una cuenta real.

Validación local: pruebas automatizadas de host/rutas/roles, TypeScript y revisión en navegador de los tres logins y del bloqueo sin sesión de /platform. Queda pendiente la prueba autenticada de cada rol contra Django y el despliegue de subdominios reales.

### Propuesta y pendientes de infraestructura

Propuesta original del 18 de noviembre de 2026, aprobada para implementación local el 21 de noviembre. El estado implementado se describe arriba; DNS, configuración externa de Clerk y despliegues siguen pendientes.

Propuesta de distribución (dominio ilustrativo, pendiente de confirmar):

| Subdominio | Experiencia | Alcance |
| --- | --- | --- |
| app.axessa.com | GymPartner | Socios y registro en una cadena/sucursal |
| admin.axessa.com | GymStaff | Owner, manager y recepción dentro de sus asignaciones |
| console.axessa.com | Consola Axessa | Superadmin de la plataforma |

Se recomienda una sola aplicación de Clerk compartida por los portales, con entornos de desarrollo y producción separados. El subdominio determina la experiencia solicitada, nunca concede un rol. El backend valida la identidad de Clerk, el estado de la cuenta, el tenant y los permisos en cada operación. La consola puede compartir repositorio y componentes con admin; no requiere duplicar todo el frontend. La separación en subdominios no constituye por sí sola aislamiento de seguridad.

Jerarquía solicitada: Axessa/superadmin → organización (tenant o cadena) → sucursales (gyms) → personal asignado. Un tenant no equivale a una sucursal. Los subdominios anteriores son globales por portal: crear una cadena no requiere crear un nuevo registro DNS. La cadena se resuelve por un identificador/slug y por las asignaciones autenticadas; el branding público nunca autoriza acceso.

- Superadmin: da de alta el tenant, invita/asigna a su owner, define módulos habilitados, límites y estado del servicio. Puede administrar asignaciones de personal cuando corresponda. Sus facultades se validan en servidor; registrarse con Google no concede este rol.
- Owner: configura su cadena, crea sucursales dentro del límite contratado y administra su personal, roles y asignaciones dentro de las capacidades habilitadas por Axessa. No puede elevarse a superadmin ni habilitar módulos bloqueados para el tenant.
- Manager y recepción: operan únicamente dentro de sus permisos y sucursales asignadas. Conservar las restricciones específicas de las reglas de negocio.
- Permiso efectivo: capacidad habilitada para el tenant + permiso del rol + alcance asignado + estado permitido del recurso. Cumplir un límite de cantidad también debe comprobarse en servidor. Ocultar botones es solo una parte de la experiencia.

Flujo pendiente: entrar desde un portal conserva ese destino después del login; comprobar autorización antes de mostrar sus datos. Mostrar cambio de portal solo a cuentas con acceso correspondiente. Una cuenta sin permiso de staff ve una explicación y una salida a GymPartner; un fallo al consultar permisos muestra reintento, no se interpreta como ausencia de staff. Registrar las altas, cambios de capacidades, límites y asignaciones en auditoría. El acceso global del superadmin no debe implicar acceso indiscriminado a fotografías de identidad ni datos sensibles: definir permisos explícitos para esas acciones.

Pendientes de implementación:

- Confirmar dominio real; la separación local de la consola ya fue aprobada e implementada.
- Configurar DNS, HTTPS, despliegues, dominios y redirecciones de Clerk, y orígenes permitidos del backend.
- Implementar contexto de cadena y selector cuando la cuenta tenga varias asignaciones; no confiar en un tenant enviado por el navegador sin comprobar pertenencia.
- Implementar consola de tenants, invitación del owner, catálogo de capacidades, límites por tenant y su aplicación en backend/UI.
- Definir qué roles puede crear/asignar cada actor, si una cadena admite varios owners y el procedimiento de transferencia de propiedad. El superadmin inicia el tenant; el owner administra el personal cotidiano dentro de las reglas aprobadas.
- Definir el efecto de reducir límites o deshabilitar módulos sobre recursos ya existentes, sin borrar datos automáticamente.
- Actualizar el documento maestro al aprobar esta distribución: actualmente agrupa owner, staff y superadmin en portal-gymadmin. Esta propuesta separa la experiencia del superadmin y no afirma que ya esté implementada.

Rama: develop-fco. Referencia visual preferida: front/app-gympartner.

## Pantalla 1: inicio de sesión

Decisión del usuario: el texto «Gimnasio» del encabezado debe ser el nombre de la cadena configurado por su owner. BWellness es únicamente un ejemplo. No confundir cadena con sucursal ni con Axessa. Se conserva BELLWORT como marca visual del diseño revisado; revisar su personalización como logo en una iteración posterior.

Implementado: encabezado con nombre de cadena, distribución superior y pie como el prototipo, correo/contraseña primero, mostrar/ocultar contraseña y Google debajo. Se conserva la integración existente de Clerk.

Configuración transitoria: NEXT_PUBLIC_CHAIN_NAME, con BWellness como ejemplo si no se configura. El adaptador lib/chain-branding.ts centraliza esta lectura. El repo no expone todavía un contrato público de branding por cadena: por tanto, NO se afirma que el nombre ya se obtenga del owner mediante backend. Para multi-cadena, resolver organización por dominio o slug antes del login, consultar branding público y conservar ese contexto durante el flujo. El nombre mostrado nunca otorga permisos ni determina el tenant de una petición autenticada.

Clerk gestiona autenticación y sesiones; no elimina el inicio por correo ni su verificación. Se acuerda correo/contraseña y Google, verificación de correo al registrarse, sin imponer OTP en cada inicio normal salvo requerimiento de seguridad. La validación presencial de identidad es independiente.

Pendiente de implementación/validación: recuperación real de contraseña, passkeys, manejo de pasos adicionales de Clerk, mensajes de error amigables, registro con contexto de cadena y configuración del proveedor. No mostrar controles que aparenten funcionar sin integración. No se modificaron las políticas de autenticación de Clerk desde esta tarea.

## Pantalla 2: destino posterior al login — pendiente de validación

El repo envía al socio a /gimnasios (lista) y después al detalle /gimnasios/[id], donde consulta acceso o inscripción. El prototipo abre Mi acceso directamente. Propuesta: socio con una sola membresía entra a Mi acceso; varias opciones muestran selector; quien no tiene membresía explora sucursales. Mantener estados de carga, error recuperable y pendiente de validación presencial. La selección del destino debe basarse en datos autenticados del backend. No implementado en esta iteración.


## Pantalla 2: pago confirmado y validación pendiente

Decisión: mostrar un bloque rojo con texto blanco que pida completar la validación en mostrador. Excepción semántica explícita a la paleta monocromática: fondo #991b1b, texto #ffffff, independiente del tema. El significado también se comunica mediante título y texto.

Implementado en develop-fco: aviso de retorno del pago confirmado por la respuesta de enroll/finish y tarjeta persistente de acceso con motivo pending_validation. No se infiere éxito de pago únicamente del parámetro de URL. El aviso persistente no afirma por sí solo que un pago se recibió, porque el tipo Membership no incluye el comprobante del pago.

Correo requerido: después de confirmar el pago en servidor y comprobar identidad pendiente, enviar al correo registrado y verificado las instrucciones de primera visita. No enviar al montar una página ni desde el navegador. Resolver destinatario y nombre de cadena/sucursal desde datos del servidor; no aceptar una dirección arbitraria del cliente. Usar una tarea idempotente por pago/evento, registrar envío y reintentos sin duplicar correos por recargas o webhooks repetidos. No enviar este aviso si ya se verificó la identidad. Un fallo de correo no revierte el pago y el aviso debe seguir visible en la app.

Plantilla preparada en emails/validacion-pendiente.txt. Pendiente: implementación del disparador de pago, proveedor de correo, cola y seguimiento del envío en el backend Django correcto. Este repositorio frontend no contiene ese backend ni un endpoint de notificaciones; NO se ha implementado ni realizado el envío, y la UI no afirma «correo enviado».


Texto actualizado por el usuario: «Lleva tu INE, pasaporte u otra identificación oficial». Aplica al aviso de validación pendiente y al correo. El catálogo de documentos del módulo de captura/backend debe ampliarse para soportar otras identificaciones oficiales; este cambio de texto no modifica ese catálogo.
