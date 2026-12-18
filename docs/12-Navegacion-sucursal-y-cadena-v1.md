# Navegación del portal: sucursal primero, cadena aparte — propuesta v1

Fecha: 24 de noviembre de 2026. Estado: **aprobada (D-60)**. Navegación implementada en el front con mocks el 24 de noviembre de 2026 (ver §8); el Inicio por rol, el comparativo de reportes y copiar configuración quedan para entregas posteriores.

Alcance: portal GymStaff (`admin.`) y, según D-64, consulta y asistencia a sucursales autorizadas desde la consola Axessa (`console.`). El recorrido de asistencia requiere corrección; no concede permisos adicionales.

## 1. Diagnóstico

La navegación actual mezcla tres alcances distintos (organización, configuración de una sucursal y operación diaria) en dos menús que no se ponen de acuerdo.

**Duplicidades concretas**

| Lo que el owner busca | Menú lateral | Menú de la ficha de sucursal | Problema |
|---|---|---|---|
| Planes | Configuración → Planes | Planes y precios | Dos entradas, dos nombres, una sola pantalla real (`/admin/modulos/planes`) |
| Personal | Administración → Personal | Personal | La ficha muestra un formulario de prueba; el módulo real está en el menú lateral |
| Áreas | Configuración → Áreas de acceso | Áreas y accesos | Igual |
| Cobros | Configuración → Planes / Cobros sueltos / Casos de reembolso | Cobros y reglas | El calendario de cobro vive dentro de Planes; "Cobros y reglas" ya no tiene contenido propio |
| Horarios | — (Cierres programados en Configuración) | Horarios | Horario y cierres de la misma sucursal, en dos lugares |
| Marca | — | Identidad visual | La marca es de la cadena, pero está dentro de una sucursal |

**Por qué confunde**

1. **El contexto está al revés.** Los módulos del menú lateral piden la sucursal *dentro* de la página (`/admin/modulos/planes?gym=7` y un selector "Sucursal"). El menú comunica "Planes es de toda la cadena" y la página dice "elige una sucursal". Con dos sucursales, el owner duda si un plan se comparte.
2. **Dos menús compiten.** En `/admin/gimnasios/{id}` hay menú lateral + menú de ficha. Ninguno es la fuente de verdad; las migas dicen "Operación / Mi gimnasio" aunque estés configurando.
3. **Los grupos no corresponden a cómo trabaja la gente.** "Configuración" junta cosas de la cadena (Stripe, motivos) con cosas de una sucursal (salones, tarjetas). "Operación" junta la lista de gimnasios (cadena) con el mostrador (sucursal).
4. **Demasiadas entradas.** 19 módulos para el owner en un solo menú. Recepción con una sucursal ve "Mi gimnasio" con una ficha de configuración que no puede usar.
5. **El modo single solo cambia la portada.** El resto del portal sigue hablando de sucursales (selector en cada módulo, "Gimnasios" en migas).

## 2. Inventario: de dónde viene cada opción y a dónde va

Leyenda de alcance: **Org** = tu organización (cadena) · **Suc·Config** = configuración de la sucursal · **Suc·Operar** = operación diaria de la sucursal.

| Hoy | Alcance | Nombre final | Acción |
|---|---|---|---|
| Mi gimnasio / Gimnasios (menú) | Org (multi) / Suc (single) | **Sucursales** (multi) · **Inicio** de la sucursal (single) | Se divide: la lista va a la cadena; la portada de la sucursal es su Inicio |
| Resumen (ficha) | Suc | **Inicio** | Se fusiona con Mi gimnasio. Aquí vive la guía "Prepara tu sucursal" |
| Verificaciones | Suc·Operar | **Verificaciones** | Se queda |
| Socios | Suc·Operar (+ ficha de persona Org) | **Socios** | Se queda; ver §4.7 |
| Recepción | Suc·Operar | **Recepción** | Se queda (alta asistida, venta, mostrador) |
| Accesos | Suc·Operar | **Accesos** | Se queda (en vivo, apertura remota, entrada manual) |
| Clases | Suc·Operar | **Clases** | Se queda (agenda y reservas) |
| Cobranza | Suc·Operar | **Cobranza** | Se queda |
| Socios en riesgo | Suc·Operar | Pestaña **En riesgo** de Cobranza | ⚠️ Se fusiona: es la misma lista filtrada |
| Datos generales (ficha) | Suc·Config | **Datos de la sucursal** | Se mueve al menú único |
| Horarios (ficha) + Cierres programados | Suc·Config | **Horarios y cierres** | ⚠️ Se fusionan (pestañas Horario general / Cierres) |
| Planes + Planes y precios (ficha) + Cobros y reglas (ficha) | Suc·Config | **Planes y cobros** | Se fusionan. Incluye calendario de cobro |
| Cobros sueltos | Suc·Config | Pestaña **Cobros sueltos** de Planes y cobros | ⚠️ Se fusiona |
| Casos de reembolso | Suc·Config | Pestaña **Reembolsos** de Planes y cobros | ⚠️ Se fusiona |
| Contrato y privacidad | Suc·Config | **Documentos** (contrato, privacidad y políticas) | Se renombra |
| Áreas de acceso + Áreas y accesos (ficha) | Suc·Config | **Áreas y accesos** | Se fusionan. Pestañas Áreas / Lectores |
| Tarjetas MIFARE | Suc·Config (inventario) / Suc·Operar (asignar) | Pestaña **Tarjetas** de Áreas y accesos; asignar desde Recepción | ⚠️ Se divide por uso |
| Salones + Actividades | Suc·Config | **Clases: salones y actividades** (pestañas) | ⚠️ Se fusionan |
| Personal (menú) + Personal (ficha) | Org | **Personal** | Se queda solo en Org, con filtro por sucursal. Se elimina de la ficha |
| Identidad visual (ficha) | Org | **Marca** | ⚠️ Se mueve a Org |
| Pagos (Stripe) | Org, con opción por sucursal (§7) | **Pagos** en Org + estado "usa la cuenta de la cadena / cuenta propia" en Datos de la sucursal | ⚠️ Se mueve a Org |
| Catálogos de motivos | Suc·Config (confirmado, §7) | Pestaña **Motivos** de Datos de la sucursal | ⚠️ Se mueve dentro de la sucursal |
| Auditoría | Org, filtrable por sucursal | **Auditoría** | Se queda en Org |
| Reportes | Org (consolidado) y Suc | **Reportes** | Una sola pantalla; toma la sucursal del contexto y el owner puede ver "Toda la cadena" |
| (nuevo) Paquete y facturación con Axessa | Org | **Paquete** | Nuevo, solo lectura por ahora |

Resultado: de 27 entradas entre los dos menús a **14 en la sucursal + 6 en la organización**, sin repetir ninguna.

## 3. Alternativas

### A. Sucursal como contexto en la barra superior (estilo "workspace") — **recomendada**

Un selector arriba ("Sucursal Centro ▾") fija el contexto. El menú lateral es **uno solo** y muestra lo de esa sucursal, agrupado en **Operar** y **Configurar**. Lo de la cadena está en el mismo selector como primera opción **"Toda la cadena"**, que cambia el menú a las opciones de la organización.

- ✅ Cumple "primero elijo la sucursal, luego veo sus cosas". Nadie piensa que un plan se comparte: el menú cambia con la sucursal.
- ✅ En una sucursal el selector simplemente no existe; el menú es idéntico al de multi.
- ✅ Patrón conocido (Shopify ubicaciones, Vercel/Slack workspaces).
- ⚠️ Cambiar de sucursal es un clic extra arriba; se compensa conservando la sección (§4.3).

### B. Árbol en el menú lateral (cadena → sucursales desplegables)

Cada sucursal es un nodo con sus secciones debajo.

- ✅ Muy explícito sobre la jerarquía.
- ❌ Con 5+ sucursales el menú crece sin control; el drawer móvil se vuelve una lista larguísima.
- ❌ Mismas 13 secciones repetidas por sucursal: vuelve la sensación de duplicidad.

### C. Separar "Operar" y "Configurar" como dos modos (pestañas arriba)

Arriba, dos modos; cada uno con su menú y su selector de sucursal.

- ✅ Recepción solo ve Operar.
- ❌ El owner salta de modo constantemente (vendo un plan → reviso el plan).
- ❌ No resuelve dónde vive lo de la cadena; habría un tercer modo.

**Recomendación: A**, tomando de C la separación visual Operar / Configurar dentro del menú.

## 4. Propuesta recomendada

### 4.1 Mapa del sitio

```
UNA SUCURSAL (owner)                    VARIAS SUCURSALES (owner)
─────────────────────────────           ─────────────────────────────────────
[sin selector]                          Selector: [Sucursal Centro ▾]
                                          ├ Toda la cadena
                                          ├ Sucursal Centro   · Activa
                                          ├ Sucursal Norte    · Borrador 3/6
                                          └ + Nueva sucursal

Inicio (guía si está en borrador)       ── Contexto: una sucursal ──
OPERAR                                  Inicio (guía si está en borrador)
  Recepción                             OPERAR
  Verificaciones                          Recepción · Verificaciones · Socios
  Socios                                  Accesos · Clases · Cobranza
  Accesos                               CONFIGURAR
  Clases                                  Datos de la sucursal
  Cobranza                                Horarios y cierres
CONFIGURAR                                Planes y cobros
  Datos de la sucursal                    Documentos
  Horarios y cierres                      Áreas y accesos
  Planes y cobros                         Clases: salones y actividades
  Documentos                            Reportes
  Áreas y accesos
  Clases: salones y actividades         ── Contexto: Toda la cadena ──
Reportes                                Resumen de la cadena
TU ORGANIZACIÓN                         Sucursales
  Personal                              Personal
  Marca                                 Marca
  Pagos                                 Pagos
  Auditoría                             Reportes (comparativo, §7)
  Paquete                               Auditoría
                                        Paquete
```

En **una sucursal**, lo de la organización aparece al final del mismo menú bajo "Tu organización" (son pocas cosas y no hay "cadena" que explicar). En **varias**, se mueve al contexto "Toda la cadena" del selector.

### 4.2 Un solo menú, selector y migas

- **Se elimina el menú interno de la ficha** (`gym-settings.tsx`). Cada sección es una página con su propia URL.
- **Selector de sucursal** en la barra superior, a la derecha del logo, solo en multi. Muestra nombre + estado (Activa / Borrador n/m). Tiene búsqueda si hay más de 6 sucursales. Atajo: el último contexto usado se recuerda por usuario.
- **Menú lateral**: Inicio, grupo **Operar**, grupo **Configurar**, Reportes y (en single) **Tu organización**. Las pestañas internas (Cobros sueltos, Reembolsos, En riesgo, Cierres) no ocupan lugar en el menú.
- **Migas**: siempre empiezan por el contexto. `Sucursal Centro › Configurar › Planes y cobros › Mensual`. En single: `Configurar › Planes y cobros`. En cadena: `Toda la cadena › Personal`.
- **Título de la página** repite el contexto en multi ("Planes y cobros · Sucursal Centro") para que una captura de pantalla no sea ambigua.

### 4.3 URLs

```
/admin                                   → redirige al último contexto (o al único)
/admin/s/{sucursal}/                     Inicio de la sucursal
/admin/s/{sucursal}/recepcion
/admin/s/{sucursal}/verificaciones
/admin/s/{sucursal}/socios               lista de socios con membresía aquí
/admin/s/{sucursal}/accesos
/admin/s/{sucursal}/clases               agenda; ?tab=salones|actividades en Configurar
/admin/s/{sucursal}/cobranza             ?tab=en-riesgo
/admin/s/{sucursal}/datos
/admin/s/{sucursal}/horarios             ?tab=cierres
/admin/s/{sucursal}/planes               ?tab=cobros-sueltos|reembolsos
/admin/s/{sucursal}/documentos
/admin/s/{sucursal}/areas                ?tab=lectores|tarjetas
/admin/s/{sucursal}/reportes
/admin/cadena                            Resumen de la cadena (solo multi)
/admin/cadena/sucursales                 lista + "Nueva sucursal"
/admin/organizacion/personal             ?sucursal={id} para filtrar
/admin/organizacion/marca
/admin/organizacion/pagos
/admin/organizacion/auditoria            ?sucursal={id}
/admin/organizacion/paquete
/admin/socios/{persona}                  ficha de la persona (cuenta de la organización)
/admin/invitacion?token=…                pública (doc 11)
```

- **La sucursal va en la ruta**, no en `?gym=`. En single la URL es la misma con el único id: al pasar a multi nada se rompe.
- **Cambiar de sucursal desde el selector** te deja **en la misma sección** de la otra sucursal (`/admin/s/7/planes` → `/admin/s/8/planes`). Si estabas en un detalle (`/planes/15`) vuelves a la lista de la sección, porque el plan 15 no existe en la otra. Si la sección no existe para tu rol en esa sucursal, vas a su Inicio.
- Las rutas viejas (`/admin/modulos/{id}?gym=`, `/admin/gimnasios/{id}`) redirigen a las nuevas durante la transición.

### 4.4 Guía "Prepara tu sucursal" y sucursal en borrador

- La guía vive en el **Inicio** de la sucursal mientras está en **borrador**. Al activarla, el Inicio se convierte en el tablero del día (socios, verificaciones pendientes, accesos de hoy).
- En el menú, una sucursal en borrador muestra un aviso arriba: **"Borrador · 3 de 6 pasos"** que lleva al Inicio.
- Los pasos de la guía enlazan a las secciones de **Configurar** de la misma sucursal (ya no a `/admin/modulos/...?gym=`).
- **Borrador (D-64):** GymPartner no permite inscripción, compra, reserva ni acceso. El staff autorizado puede preparar y editar la configuración de la sucursal. No bloquear globalmente Operar ni comunicar indisponibilidad de toda la administración. Ver [13](13-Clases-reservas-y-sucursales-v1.md); ajuste pendiente de implementación.
- En el selector: "Sucursal Norte · Borrador 3/6". En "Sucursales" de la cadena, una tarjeta por sucursal con su estado y botón "Continuar configuración".

### 4.5 Qué ve cada rol

Según el doc 11, **una persona de staff tiene una sola sucursal**. Eso simplifica mucho: solo el owner puede ver varias.

| Rol | Paquete de una sucursal | Paquete de varias sucursales |
|---|---|---|
| **Owner** | Sin selector. Inicio, Operar, Configurar, Reportes, Tu organización | Selector con "Toda la cadena" + todas las sucursales que administra |
| **Manager** | Sin selector. Inicio, Operar (incluye Cobranza), Clases: salones y actividades (programar), Reportes | Igual: su única sucursal, sin selector |
| **Recepción** | Sin selector. Inicio (su día), Operar sin Cobranza completa (solo mostrador: reconexión y cancelación) | Igual |
| **Superadmin** | Usa la consola. Si entra a asistir, una franja fija "Asistencia de Axessa en *Organización X*" y el mismo menú del owner, solo con las acciones que le permite D-58 | Igual, con selector |

Las secciones que el rol no puede usar **no aparecen** en el menú (no se muestran deshabilitadas), salvo Operar en borrador para el owner.

### 4.6 Wireframes

**a) Owner, una sucursal — Inicio (escritorio)**

```
┌──────────────────────────────────────────────────────────────────────┐
│ ☰  Axessa                                   ◐  [FM] Mi sesión ▾      │
├──────────────┬───────────────────────────────────────────────────────┤
│ Inicio   ●   │ Inicio                                                │
│ OPERAR       │ ┌─ Borrador · 3 de 6 pasos ──────────────────────────┐│
│  Recepción   │ │ Prepara tu sucursal                                ││
│  Verificac.  │ │ [██████░░░░] Siguiente: Documentos  [Continuar →]  ││
│  Socios      │ └────────────────────────────────────────────────────┘│
│  Accesos     │ 1 Datos de la sucursal ........ ✓                     │
│  Clases      │ 2 Planes y cobros ............. ✓                     │
│  Cobranza    │ 3 Documentos .................. Pendiente [Ir]       │
│ CONFIGURAR   │ ...                                                   │
│  Datos       │                                                       │
│  Horarios    │                                                       │
│  Planes y c. │                                                       │
│  Documentos  │                                                       │
│  Áreas       │                                                       │
│  Clases: sal.│                                                       │
│ Reportes     │                                                       │
│ TU ORGANIZ.  │                                                       │
│  Personal    │                                                       │
│  Marca · Pag.│                                                       │
└──────────────┴───────────────────────────────────────────────────────┘
```

**a) Owner, una sucursal — Planes y cobros (móvil)**

```
┌──────────────────────────┐
│ ☰  Axessa          [FM]  │
│ Configurar › Planes y c. │
├──────────────────────────┤
│ Planes y cobros          │
│ [Planes][Cobros sueltos] │
│ [Reembolsos]             │
│ ┌ Calendario de cobro ┐  │
│ │ Corte día 1 …       │  │
│ └─────────────────────┘  │
│ ┌ Mensual  $800/mes  ┐   │
│ └────────────────────┘   │
└──────────────────────────┘
(☰ abre el drawer con el mismo menú lateral)
```

**b) Owner, varias sucursales — Toda la cadena**

```
┌──────────────────────────────────────────────────────────────────────┐
│ ☰  Axessa  │ [Toda la cadena ▾]                 ◐  [FM] Mi sesión ▾  │
├──────────────┬───────────────────────────────────────────────────────┤
│ Resumen      │ Toda la cadena › Resumen                              │
│ Sucursales   │ ┌ Sucursal Centro ┐ ┌ Sucursal Norte  ┐ ┌ + Nueva ┐   │
│ Personal     │ │ Activa          │ │ Borrador 3/6    │ │ sucursal│   │
│ Marca        │ │ 428 socios      │ │ [Continuar →]   │ └─────────┘   │
│ Pagos        │ │ 6 por verificar │ └─────────────────┘               │
│ Reportes     │ │ [Entrar →]      │                                   │
│ Auditoría    │ └─────────────────┘                                   │
│ Ajustes      │                                                       │
└──────────────┴───────────────────────────────────────────────────────┘
```

**b) Selector abierto**

```
[Sucursal Centro ▾]
┌──────────────────────────────┐
│ 🔍 Buscar sucursal           │
│ ◇ Toda la cadena             │
│ ─────────────────────────────│
│ ● Sucursal Centro   Activa   │
│ ○ Sucursal Norte    Borrador │
│ ─────────────────────────────│
│ + Nueva sucursal             │
└──────────────────────────────┘
```

**b) Una sucursal dentro de la cadena**

```
┌──────────────────────────────────────────────────────────────────────┐
│ ☰  Axessa  │ [Sucursal Centro ▾]                ◐  [FM] Mi sesión ▾  │
├──────────────┬───────────────────────────────────────────────────────┤
│ Inicio       │ Sucursal Centro › Configurar › Planes y cobros        │
│ OPERAR …     │ Planes y cobros · Sucursal Centro                     │
│ CONFIGURAR   │ …                                                     │
│  Planes y c.●│                                                       │
│ Reportes     │                                                       │
└──────────────┴───────────────────────────────────────────────────────┘
(Sin "Tu organización" aquí: está en "Toda la cadena")
```

**c) Recepcionista, una sucursal (escritorio y móvil)**

```
┌──────────────────────────────────────────────┐   ┌──────────────────────┐
│ ☰  Axessa                     [RC] Mi sesión │   │ ☰ Axessa       [RC]  │
├────────────┬─────────────────────────────────┤   ├──────────────────────┤
│ Inicio     │ Hoy en Sucursal Centro          │   │ Hoy                  │
│ Recepción  │ [Nueva alta]  [Buscar socio]    │   │ [Nueva alta]         │
│ Verificac. │ 6 por verificar   [Ver →]       │   │ [Buscar socio]       │
│ Socios     │ Accesos de hoy: 142             │   │ 6 por verificar →    │
│ Accesos    │ Clases de hoy: 3                │   │ Clases de hoy: 3     │
│ Clases     │                                 │   └──────────────────────┘
└────────────┴─────────────────────────────────┘
6 entradas, sin "Operar/Configurar" (todo es operar), sin selector.
```

**d) Manager con dos sucursales**

No aplica con la regla vigente: el doc 11 asigna **una sola sucursal** por persona de staff. El manager ve lo mismo que en una sucursal, sin selector. Si producto revierte esa regla (pregunta 1), el manager vería el selector **solo con sus sucursales y sin "Toda la cadena"**:

```
[Sucursal Centro ▾]
┌───────────────────────────┐
│ ● Sucursal Centro         │
│ ○ Sucursal Norte          │
└───────────────────────────┘
Menú: Inicio · Operar (con Cobranza) · Clases: salones y actividades · Reportes
```

### 4.7 Socios sin duplicar

- **Socios** (Operar) lista a quienes tienen **membresía en esta sucursal**.
- Al abrir a alguien se va a la **ficha de la persona** (`/admin/socios/{persona}`), que es de la organización: arriba su identidad y verificación (RN-12, una sola vez para toda la cadena); abajo una tarjeta por membresía, cada una con su sucursal.
- En multi, el owner busca socios en toda la cadena desde **Toda la cadena › Resumen** ("Buscar socio en todas las sucursales"). No hay una segunda lista de socios en la cadena.

### 4.8 Cambio de paquete de una a varias sucursales

1. Las URLs no cambian: la sucursal existente conserva `/admin/s/{id}/…`.
2. Aparece el selector en la barra superior con la sucursal actual seleccionada.
3. "Tu organización" sale del menú de la sucursal y pasa a **Toda la cadena**. Un aviso de una sola vez lo explica: "Ahora tienes varias sucursales. Personal, Marca y Pagos están en *Toda la cadena*, desde el selector de arriba."
4. Nada de la configuración se mueve ni se copia: cada sucursal nueva empieza en blanco (D-53) con su guía.

De varias a una (reducción de paquete): no se borra nada; si quedan sucursales de más, se aplica la regla "paquete inconsistente" que ya existe y se avisa al owner.

## 5. Preguntas abiertas para producto

1. **¿Se mantiene "una persona, una sucursal" (doc 11)?** Si un manager supervisa dos sucursales, hace falta el selector para managers (§4.6 d).
2. **Pagos (Stripe)**: ¿cuenta por organización o por sucursal (D-51)? Decide si vive en la cadena o en Configurar.
3. **Catálogo de motivos**: ¿uno para la cadena o uno por sucursal?
4. **Reportes de cadena**: ¿el owner necesita comparar sucursales lado a lado desde el lanzamiento, o basta el filtro?
5. **Qué podría compartirse en el futuro** (planes de cadena, documentos de la razón social, reglamento común). Propuesta: nunca mezclarlo con lo de la sucursal; se crearía en **Toda la cadena** como "plantilla de la cadena" y cada sucursal lo **copia** de forma explícita (mismo criterio que D-55), mostrando "Copiado de la cadena el …".
6. **Recepción y cobranza**: ¿recepción ve algo de Cobranza (cobros fallidos para cobrar en mostrador) o todo lo hace desde la ficha del socio?
7. **Tablero del Inicio** de una sucursal activa: qué indicadores quiere ver cada rol.

## 6. Impacto en el código

- `app/admin/(portal)/shell.tsx`: selector de contexto en la barra superior, menú único por contexto y migas desde el contexto.
- `lib/admin-modules.ts`: agregar a cada módulo su **alcance** (`org`, `branch-operate`, `branch-configure`) y sus pestañas; el menú se arma desde ahí.
- Nuevas rutas `app/admin/(portal)/s/[sucursal]/…`, `cadena/…`, `organizacion/…`; redirecciones desde `/admin/modulos/*` y `/admin/gimnasios/*`.
- `gym-settings.tsx` desaparece; su contenido útil pasa a **Datos de la sucursal** y **Horarios y cierres**.
- `module-page.tsx` deja de tener selector de sucursal: la toma de la ruta.
- `lib/setup-steps.ts`: `stepHref` apunta a `/admin/s/{id}/…`.
- `lib/gym-experience.ts`: el modo decide si hay selector y dónde vive "Tu organización".

## 7. Respuestas de producto (24 de noviembre de 2026)

1. **Alcance del staff.** Solo el owner ve varias sucursales. Manager y recepción se registran en **una sucursal y un rol** (doc 11). Un owner pertenece a **una sola organización**. Consecuencia: el selector de sucursal existe solo para owners con paquete de varias sucursales; el wireframe d) no aplica.
2. **Pagos (Stripe): por organización o por sucursal.** Se admiten los dos. Propuesta de pantalla: **Pagos** vive en la organización y muestra la cuenta de la cadena; cada sucursal indica en *Datos de la sucursal* si cobra con **la cuenta de la cadena** o con **una cuenta propia**. La conexión sigue pendiente de D-51. ⚠️ Confirmar que esta es la lectura correcta de "uno u otro".
3. **Catálogo de motivos: por sucursal.** Pasa a una pestaña de *Datos de la sucursal*.
4. **Reportes.** Ver §7.1.
5. **Copiar configuración entre sucursales.** Sí, sin personas. Ver §7.2.

### 7.1 Reportes: filtro o comparación

| Opción | Qué ve el owner con varias sucursales | Esfuerzo |
|---|---|---|
| **Solo filtro** | Un reporte a la vez: "Sucursal Centro" o "Todas" sumadas. Para comparar, cambia el filtro y recuerda los números | Bajo |
| **Comparativo** (recomendado) | En *Toda la cadena › Reportes*, una tabla con una fila por sucursal y una fila de **Total**; clic en una fila abre el reporte de esa sucursal | Medio |

Indicadores propuestos para el comparativo (mismo periodo para todas: este mes, mes anterior o rango):

| Grupo | Indicadores |
|---|---|
| Dinero | Cobrado · Pendiente de cobro (en ventana) · Cobros fallidos · Ingreso por tipo (mensualidad, pago único, inscripción, mantenimiento, cobros sueltos) |
| Socios | Activos · Altas del periodo · Bajas · Suspendidos · En gracia · Por verificar |
| Uso | Accesos del periodo · Horas pico · Accesos por área |
| Clases | Ocupación promedio de las clases · Clases llenas |
| Planes | Cupo usado por plan (solo planes con cupo) |

Reglas: un owner con una sola sucursal no ve comparativo (solo el reporte de su sucursal); manager ve solo su sucursal; recepción no ve reportes. Exportar a CSV desde cualquier vista. Los números los calcula el servidor (BE-803).

### 7.2 Copiar configuración de otra sucursal

Al crear una sucursal o desde *Inicio* de una sucursal en borrador: **"Copiar configuración de otra sucursal"**. El owner elige la sucursal de origen y marca qué copia. Todo llega como **borrador editable**: nada queda ligado al origen y los cambios posteriores no se propagan (mismo criterio que D-55). Cada elemento copiado muestra "Copiado de Sucursal Centro el …".

| Se puede copiar | Cómo llega |
|---|---|
| Calendario de cobro | Igual, editable |
| Planes (con sus cobros, reglas, visitas, invitados y cupo) | Como **borrador**, sin socios inscritos ni cambios de precio programados |
| Cobros sueltos | Igual, editables |
| Casos de reembolso | Igual, editables |
| Áreas de acceso y sus horarios | Sin lectores ni puntos de acceso físicos |
| Horario general de la sucursal | Igual, editable |
| Salones y actividades | Nombres, aforo, duración y planes permitidos; sin sesiones programadas ni instructor asignado |
| Catálogo de motivos | Igual, editable |
| Contrato, aviso de privacidad y políticas | Como **borrador**; el owner revisa y publica en la sucursal nueva (D-57/D-58). No copia aceptaciones |

| No se copia nunca | Por qué |
|---|---|
| Personal, socios, invitados y visitantes | Son personas; cada sucursal tiene su equipo (doc 11) |
| Membresías, cobros, pagos y reembolsos hechos | Es historial de dinero de otra sucursal |
| Lectores, gateway y tarjetas MIFARE | Son equipo físico de cada sucursal; los instala Axessa |
| Sesiones de clases programadas y reservas | Tienen fechas y personas |
| Cierres programados | Son fechas de esa sucursal |
| Datos generales (dirección, teléfono) | Son propios de cada sucursal |
| Cuenta de pagos propia | Se configura por sucursal (§7, punto 2) |

Pendiente: si también se podrá copiar **desde una plantilla de la cadena** (pregunta 5 de §5) o solo de sucursal a sucursal. Propuesta: empezar de sucursal a sucursal.

### 7.3 Recepción y cobranza (propuesta, pregunta 6)

Recepción **no tiene el módulo Cobranza**. Ve el dinero **de la persona que tiene enfrente**, nunca listas ni totales de la sucursal.

| Dónde | Qué ve | Qué puede hacer |
|---|---|---|
| Ficha del socio | Estado de pago: al corriente · en gracia (días que quedan) · suspendido · el banco pide confirmación (3D Secure) · por verificar. Qué debe y de qué (mensualidad, mantenimiento, reconexión), con montos. Tarjeta: marca y últimos 4 dígitos | Enviar liga para actualizar tarjeta o confirmar el pago. Mostrar el QR del checkout para que el socio pague en su celular. Iniciar la **reconexión** (cobra la reconexión y lo pendiente, según el plan). **Finalizar la baja en mostrador** (revisa adeudos y penalización) |
| Accesos en vivo | Entrada rechazada con su motivo ("pago pendiente", "suspendido") | Abrir la ficha del socio |
| Inicio | — | — |

No ve ni hace: totales cobrados, listas de morosos, exportaciones, reembolsos, anular cargos ni descuentos. No cobra en efectivo: todo pago pasa por el checkout de Stripe en el celular del socio.

Opcional a decidir: una lista "**Llegan con pago pendiente**" sin montos (nombre, estado y desde cuándo) para avisar al socio al llegar. Recomendación: no en el lanzamiento; el rechazo en Accesos ya lo avisa.

### 7.4 Inicio de una sucursal activa (propuesta, pregunta 7)

Principios: lo de **hoy** primero; **alertas arriba**; cada número lleva a la lista que lo explica; los calcula el servidor; una sucursal nueva muestra estados vacíos en lugar de ceros sin sentido.

| Rol | Alertas (solo si aplican) | Indicadores | Accesos rápidos |
|---|---|---|---|
| **Owner** (sucursal) | Pagos sin conectar · documento por publicar · aviso de privacidad con usuarios pendientes · cambio de precio sin contrato · plan con cupo lleno · lector o gateway sin conexión · gracias que vencen hoy | Socios activos · altas y bajas del mes · cobrado del mes vs. pendiente en la ventana · cobros fallidos · accesos de hoy · por verificar | Crear plan · Ver cobranza · Reportes |
| **Owner** (Toda la cadena) | Las mismas, agrupadas por sucursal | Tabla corta por sucursal: activos, cobrado del mes, fallidos, accesos de hoy (el detalle va en Reportes, §7.1) | Entrar a una sucursal · Nueva sucursal |
| **Manager** | Ventana de cobro abierta (días que quedan) · gracias que vencen esta semana · suspendidos nuevos · clases llenas · lector sin conexión | Cobrado vs. pendiente · fallidos · en gracia · accesos de hoy · ocupación de las clases de hoy · por verificar | Cobranza · Clases · Reportes |
| **Recepción** | Verificaciones pendientes · altas esperando pago · invitados por validar | Accesos de hoy · clases de hoy con reservas · entradas rechazadas recientes (con motivo) | **Nueva alta** · **Buscar socio** · **Vender pase** (botones grandes) |

Recepción no ve montos en el Inicio. El manager ve dinero de su sucursal; el owner, de todas.

## 8. Implementación de la navegación (24 de noviembre de 2026)

Alcance acordado: **solo la navegación**. Hecho con mocks:

- `lib/navigation.ts`: secciones de sucursal (grupo, pestañas, roles) y de organización; `placeOf`, `switchBranchHref`, `moduleHref`. Pruebas en `tests/navigation.test.cjs`.
- `shell.tsx`: un menú por contexto, selector de sucursal (owner de varias y superadmin) con "Toda la cadena" y "+ Nueva sucursal", migas desde el contexto, aviso de borrador y secciones de Operar atenuadas.
- Rutas nuevas: `/admin/s/{id}` (Inicio con la guía para el owner), `/admin/s/{id}/{sección}?tab=`, `/admin/organizacion/{sección}`, `/admin/cadena`.
- `branches.tsx`: sucursales del staff compartidas y la última sucursal usada.
- Socios y Verificaciones toman la sucursal de la ruta (sin selector propio). Datos generales y horario pasan a `branch-settings.tsx` (vista previa).
- Redirecciones: `/admin/modulos/{id}?gym=` → su sección; `/admin/gimnasios` → `/admin/cadena`; `/admin/gimnasios/{id}` → `/admin/s/{id}`; `/admin/socios` y `/admin/verificaciones` → los de la sucursal. Los módulos de plataforma siguen en `/admin/modulos/{id}`.
- Contrato: `StaffGym.setup_state` opcional (`draft` | `active`) para el selector y el atenuado.
- `lib/setup-steps.ts`: los pasos de la guía apuntan a `/admin/s/{id}/…` o `/admin/organizacion/personal`.

Ajuste D-63: Operar = **Socios** (Todos, Por verificar y botón Alta de socio), **Bitácora de accesos** (Entradas, Tarjetas), **Clases** y **Estado de cuenta** (Pagos, Socios en riesgo).

Ajuste D-62: **Tarjetas** pasa de Configurar › Áreas a Operar › Accesos (pestaña), y la sección de Configurar se llama **Áreas de acceso**.

Pendiente: Inicio por rol de una sucursal activa (§7.4), comparativo de reportes (§7.1), copiar configuración (§7.2), pantallas de Marca y Paquete con API, y la franja de asistencia del superadmin.


### Aclaración posterior D-64 (25 de noviembre de 2026)

El apartado 8 describe la implementación anterior, no certifica los ajustes de D-64. El recorrido de asistencia desde `console.` y el tratamiento de borrador de §4.4 quedaron en el front con mocks (doc 13 §7). Configurar › "Salones y actividades" se llama ahora **Clases y reservas** (Salones, Actividades, Tiempos de reserva). Clases, estados y tiempos por sucursal se detallan en [13](13-Clases-reservas-y-sucursales-v1.md).


## Ajuste de permisos y revisión visual — 26 de noviembre de 2026

Esta aclaración sustituye cualquier indicación anterior de que el gerente no puede consultar planes.

### Implementado en el front

- **Gerente:** puede consultar Planes, precios, calendario y condiciones de su sucursal. No puede crear, editar, duplicar, publicar, retirar, programar ni cancelar cambios de precio. Cobros sueltos y Reembolsos de configuración siguen siendo del owner.
- **Recepción:** no tiene Estado de cuenta, ingresos, comisiones ni movimientos financieros, tampoco mediante URL directa. En **Socios → Estado de pagos** consulta el estado individual, busca por nombre/correo/número y filtra por estado. La validación de identidad permanece separada.
- Estados de pago: Al corriente, Pago pendiente, Pago fallido y Sin información. Ausencia de datos o error nunca equivale a pagado. Un fallo no implica negar acceso: se respeta el periodo de gracia calculado por el servidor.
- El owner y gerente también pueden consultar esta pestaña; el estado de cuenta permanece disponible para ellos.

### Integración pendiente

`GET /api/staff/gyms/{gymId}/member-payment-statuses/` es **propuesta**, documentada en OpenAPI con fixtures y escenarios MSW. Solo devuelve `member_id` y `status`; no expone importes. Confirmar o implementar en Django, validar pertenencia a sucursal y los roles owner/manager/receptionist. La demo usa estados ficticios; no son conciliación de Stripe ni autorización de acceso.
Confirmar en backend GET de planes/calendario para gerente y rechazo de todas las mutaciones para ese rol. Ocultar botones no reemplaza autorización del servidor.

### Ajustes restantes de la revisión — implementados el 26 de noviembre de 2026 (detalle abajo)

- [x] Socios móvil: corregir desbordamiento de 420 px en viewport de 390 px y evitar recortes de pestañas, acciones y estados.
- [x] Shell demo: considerar la altura del aviso superior para no tapar la marca de la barra lateral.
- [x] Consola: “Ver pendientes” debe filtrar realmente la consulta; no llevar a Todos silenciosamente.
- [x] Inicio owner: ingresos, inscripciones por periodo, cobranza y pendientes; distinguir pendientes de integración de métricas disponibles.
- [x] Inicio recepción: búsqueda inmediata, primeras visitas y actividad reciente. Inicio gerente: pendientes operativos de su sucursal.
- [x] Asistencia console: indicar explícitamente organización, sucursal y alcance permitido, sin confundir varias organizaciones con “Toda la cadena”.
- [x] Conciliar docs 06 y 13 sobre cancelación de reservas, límites numéricos y conclusión automática: distinguir decisiones aprobadas de propuestas mostradas en demo.

### Detalle de los ajustes de la revisión (26 de noviembre de 2026)

| Ajuste | Cómo quedó |
|---|---|
| Socios en móvil | El desborde venía de la barra superior: con el selector de sucursal medía 493 px en 390 px. En móvil el selector y la marca se recortan, y los hijos de grids y menús del contenido pueden encogerse. Verificado a 390 px en Socios (Todos, Estado de pagos, Por verificar), Inicio y Cadena: ancho de página = 390 px. |
| Aviso de la demo | Franja de 36 px pegada arriba; la barra superior y la lateral se recorren esa altura (`--a-demo`), así ya no tapa la marca. En móvil se compacta en una línea. |
| "Ver pendientes" | Para quien tiene la pestaña Por verificar, abre esa pestaña. El superadmin no la tiene: abre Socios ya filtrado (`?estado=pending`, "Primera visita pendiente"). Si una URL pide una pestaña que no es de tu rol, se avisa en lugar de cambiar en silencio. |
| Inicio por rol (§7.4) | Sucursal activa: alertas arriba, "Hoy" con indicadores que llevan a su lista y accesos rápidos. Cada indicador dice su origen: sin etiqueta = API o contrato propuesto; **Vista previa** = pantalla sin API con datos de ejemplo; **Pendiente de integración** = no hay de dónde obtenerlo, no se inventa. **Owner:** validados, altas del mes, por verificar, pagos de socios (al corriente, pendientes, fallidos, sin información), cobrado del periodo (vista previa) y accesos de hoy (vista previa); alertas de pagos fallidos, borradores sin publicar, aceptaciones pendientes, cambio de precio sin contrato, plan lleno, tiempos de reserva faltantes y Stripe (D-51). **Gerente:** lo operativo de su sucursal, con clases de hoy. **Recepción:** botones Nueva alta y Vender pase de día, búsqueda inmediata, primeras visitas con "Validar" y actividad reciente; sin montos ni totales (§7.3). En preparación sigue la guía. |
| Asistencia en consola | Franja "Asistencia de Axessa · Organización X · Sucursal Y" con el alcance permitido. Para el superadmin, "Toda la cadena" se llama **Sucursales autorizadas**, el selector agrupa por organización y cada tarjeta muestra su organización. Contrato: `StaffGym.organization` opcional (propuesta). |
| Docs 06 y 13 | Doc 06 §13 y la tabla de configuración remiten a D-64; doc 13 §8 separa lo aprobado de lo propuesto. |

Pendiente: `organization` en `GET /api/staff/gyms/` (backend); bajas del mes, cobrado del periodo y accesos de hoy dependen de APIs que aún no existen.

### Nombres en Socios (doc 15, 27 de noviembre de 2026)

Las pestañas de Socios se llaman ahora **Directorio**, **Validación de identidad** y **Estado de pagos**; la acción es **Nueva inscripción** en el encabezado. Las rutas no cambian. Detalle en [15](15-Revision-acciones-y-filtros-duplicados-v1.md).
