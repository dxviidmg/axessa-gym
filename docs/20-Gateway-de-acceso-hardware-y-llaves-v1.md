# Gateway de acceso: hardware, red y llaves — v1

Fecha: 7 de diciembre de 2026.

**Estado: propuesta.** Diseño del programa del gateway con el hardware recibido: lector QR de pared (SDK en `gym/qr_sdk`) y tarjeta de relés Dingtian DT-R008 (SDK `gym/relay_sdk/sdk_v2_0_0`). No hay código todavía. Cierra parte de T3 y propone T5. Las reglas de negocio siguen en el doc 00 (§7, RN-43 a RN-49) y la regla de acceso en el doc 06 (§11).

## 1. Resumen

- El **lector** no decide nada: lee el QR (o la tarjeta) y hace un `GET` HTTP al gateway. Con la respuesta suena **2 pitidos** (válido) o **1** (rechazado).
- El **gateway** (mini PC por sucursal, programa en Go) verifica la firma del QR sin internet, aplica la regla de acceso con su copia local, responde al lector y manda abrir al relé.
- El **relé** da un pulso a la chapa o al torniquete. Sus entradas leen el sensor de puerta y el botón de salida.
- Ni el lector ni el relé tienen seguridad real (HTTP sin cifrar, contraseña de 4 dígitos). Por eso **la protección es la red**: cada equipo va en su propio cable directo al gateway, y nada más los alcanza.
- El gateway solo hace conexiones de salida al servidor, con certificado propio guardado en el TPM. Las llaves se rotan **cada año** (§6).

## 2. Lo que dicen los SDK

### 2.1 Lector QR (`qr_sdk`)

| Dato | Valor |
|---|---|
| Interfaces | RJ45 (modo HTTP), Wiegand 26/34, RS485, RS232, USB |
| Lee | QR, código de barras y tarjetas EM/MIFARE (IC/ID) |
| Velocidad / distancia | < 200 ms; QR a 0–20 cm, tarjeta a 3–6 cm |
| Alimentación | 12 V DC (4–15 V), 800 mA |
| IP de fábrica | `192.168.1.99`; se configura con `QRCode_v1_6_5.exe` |
| Reset de fábrica | Botón `REST` en la parte trasera (hay que desmontarlo) |

**Cómo entrega una lectura** (modo HTTP, `qrcode_HTTP_GET.txt`):

```
GET /qa/mcardsea.php?cardid=<contenido>&mjihao=1&cjihao=HW256097&status=11&time=1540402036 HTTP/1.0
```

- `cardid`: el contenido del QR o el número de la tarjeta.
- `mjihao`: número de equipo; `cjihao`: número de serie del lector.
- `status`: lo calcula el propio lector; lo ignoramos.
- `time`: hora UTC del lector.

**Respuesta que espera** (JSON):

```json
{"data":[{"cardid":"…","cjihao":"HW256097","mjihao":"1","status":1,"time":1765100000,"output":0}],"code":0,"message":"success"}
```

- `status`: `1` = válido (2 pitidos), `0` = rechazado (1 pitido).
- `time`: ajusta el reloj del lector; mandamos la hora del gateway.
- `output`: salida del lector (0 acceso, 1 Wiegand 26, 2 Wiegand 34). Mandamos 0; no cableamos Wiegand.

**Luz blanca** (`udp_ON_OFF_light.txt`): por UDP al puerto 24680 se enciende o apaga la luz del lector. Es opcional, por ejemplo para apagarla fuera de horario.

**Limitaciones:**

- El lector no tiene pantalla. El motivo del rechazo solo se ve en la app o en el portal.
- No se sabe qué hace con un QR largo, con caracteres especiales ni cuánto espera la respuesta. Todo eso entra en la prueba de banco (§9).

### 2.2 Relé Dingtian DT-R008 (`relay_sdk`)

8 relés y 8 entradas. Acepta muchos protocolos a la vez: texto por UDP (60001), binario por UDP (60000), HTTP CGI, Modbus TCP (502), MQTT, CoAP, RS485 y CAN. Además trae **Wi-Fi en modo AP encendido de fábrica**.

**Mandar un pulso** (HTTP CGI, programming manual §3.2):

```
GET /relay_cgi.cgi?type=1&relay=<n>&on=1&time=<décimas>&pwd=<pin>&
Cookie: session=<id>
→ &0&1&<n>&1&<décimas>&        (0 = correcto)
```

- `type=1` es pulso (*jogging*): enciende y apaga solo después de `time × 100 ms`. Ejemplo: `time=30` es 3 s.
- `pwd`: contraseña numérica de 0 a 9999. `session`: cookie de 8 dígitos, si se activa en la configuración.
- La respuesta **confirma** la orden. Eso sirve para el acuse de la apertura remota (RN-48, BE-608).
- El manual usa `relay=0` y `relay=1` en ejemplos distintos. Hay que confirmar en banco si la numeración empieza en 0 o en 1.

**Estado:**

- `relay_cgi_load.cgi` devuelve el estado de los relés.
- `input.cgi` devuelve el estado de las entradas.

**Configuración completa:**

- Se lee con `GET /api/v2/config.cgi` y se escribe con `POST /api/v2/config_set.cgi`. Es JSON compacto y el orden de los nodos importa.
- Esto permite que el gateway aplique y **verifique** una configuración endurecida (§7.2).

**Seguridad del relé:** cualquiera que llegue a su red puede mandar `11` por UDP y activar el relé 1. La contraseña de 4 dígitos y la cookie viajan sin cifrar. Lo tratamos como un equipo **sin autenticación**.

## 3. Red y montaje físico

```
        LADO PÚBLICO                 │            LADO SEGURO (gabinete con llave)
                                     │
  ┌─────────┐  cable directo         │  ┌──────────────────────────────┐   cable directo   ┌──────────────┐
  │ Lector  │────────────────────────┼─▶│ NIC A   GATEWAY (mini PC)   │◀──────────────────│ Relé DT-R008 │──▶ chapa / torniquete
  │   QR    │  10.10.1.0/30          │  │ NIC B   Go + SQLite + TPM   │   10.10.2.0/30     │  entradas:   │◀── sensor de puerta
  └─────────┘                        │  │ NIC C ──────────────────────┼──▶ internet       │  botón salida│◀── botón de salida
                                     │  └──────────────────────────────┘   (solo salida)  └──────────────┘
```

- **Un puerto de red por función.**
  - NIC A: solo lectores.
  - NIC B: solo relés.
  - NIC C: internet.
  - Un mini PC con 3 o 4 puertos Ethernet resuelve esto. Si hay varios lectores, NIC A va a un switch administrable con aislamiento de puertos, o a una VLAN por lector.
- **Por qué importa:** el cable del lector sale al lado público. Si alguien lo desconecta y conecta una laptop:
  - Con el diseño propuesto, solo llega al puerto del gateway que recibe lecturas. Ahí solo puede mandar QR, y un QR falso no pasa la firma.
  - Si el lector y el relé compartieran red, esa laptop podría abrir la puerta mandando `11` por UDP.
- El gateway **no enruta** entre NIC A, NIC B y NIC C, y su firewall solo permite:
  - en NIC A, entrada TCP al puerto del lector, y solo desde la IP del lector;
  - en NIC B, salida HTTP a la IP del relé;
  - en NIC C, salida al servidor y a NTP.
- El **relé, el gateway y la fuente** van del lado seguro. Afuera solo queda el lector, que no puede abrir nada por sí mismo.
- **Botón de salida:** se cablea a una entrada del relé ligada localmente a su canal (`input_link_relay`). Así la salida funciona aunque el gateway esté apagado. Confirmar con Protección Civil el tipo de chapa (falla segura o falla asegurada).

## 4. Flujo de un escaneo

1. El lector hace `GET /qa/mcardsea.php?cardid=…`.
2. El gateway valida que la petición venga de la IP del lector registrado y obtiene su punto de acceso.
3. Clasifica `cardid`:
   - **QR de Axessa:** 48 caracteres Base32 (§5). Verifica el HMAC con la llave del `kid` de su sucursal, la vigencia y que no se haya usado antes.
   - **Tarjeta MIFARE:** cadena corta en hexadecimal. La busca en el inventario de tarjetas de la copia local.
   - **Otra cosa:** se rechaza con `INVALID_CREDENTIAL`.
4. Aplica la regla de acceso del doc 06 §11 con la copia local: área del punto de acceso, horario en la zona horaria de la sucursal, estado, visitas, pase de invitado y anti-rebote.
5. Si se permite:
   - manda el pulso al relé (`relay`, `time` del punto de acceso) sin esperar;
   - responde al lector con `status:1`.
6. Si se rechaza: responde `status:0`.
7. Guarda el evento en la bandeja de salida (outbox) con:
   - clave de idempotencia;
   - motivo;
   - `credential_type`;
   - resultado del relé (confirmado o sin respuesta).
8. Si el sensor de puerta no cambia después del pulso, el evento queda como "abierto, sin paso".
9. Si la puerta se abre sin un pulso previo, se registra "puerta forzada" y se manda alerta.

**Meta de tiempo:** responder al lector en menos de 100 ms (verificar una firma Ed25519 toma microsegundos).

## 5. Formato del QR firmado

**Implementado en el backend (diciembre 2026, `access/tokens.py`).** En pruebas, el lector sí leía el JWT de
~286 caracteres (QR versión 11, 61 × 61 módulos), pero le costaba. El formato corto queda en **30 bytes**, que en
**Base32 mayúsculas sin relleno son 48 caracteres**: QR **versión 3, de 29 × 29 módulos** (con corrección M), con
cada módulo casi del doble de tamaño. Base32 solo usa `A-Z` y `2-7`: cabe en el modo alfanumérico del QR y no
usa `&`, `=`, `?`, `%` ni espacios, así que no rompe la URL del lector.

| Bytes | Campo | Notas |
|---|---|---|
| 1 | `v` y `kid` | Versión del formato (4 bits altos, hoy 1) y llave con la que se firmó (4 bits bajos, 0 a 15) |
| 1 | `typ` | 1 socio, 2 invitado |
| 4 | `sub` | Socio que entra (`members.Member`, uint32) |
| 4 | `ref` | Pase de invitado; 0 para socios |
| 4 | `iat` | Emisión, segundos Unix |
| 16 | `mac` | HMAC-SHA256 de los 14 bytes anteriores con la llave de la sucursal, recortado a 128 bits |

- **Llave por sucursal**, no par público/privado. El QR no lleva la sucursal: firmado con la llave de otra no pasa.
  Si se roba un gateway solo se podrían fabricar QR de esa sucursal, y ese gateway ya controla su relé, así que el
  riesgo casi no crece. Con 128 bits, adivinar una firma es inviable.
- **Vigencia:** 30 s (T4) con ±5 s de tolerancia de reloj.
- **Anti-reuso (RN-43):** el gateway guarda en memoria el hash de cada QR usado hasta que vence. Al reiniciar,
  rechaza los QR emitidos antes del arranque.
- **Reloj:** el gateway sincroniza la hora por NTP. Si se desfasa más de 5 s, manda alerta.
- La respuesta de `POST /access/qr` sigue igual para el front: entrega el texto del QR.
- **En la app:** margen blanco de 4 módulos, módulos de pixeles enteros, negro sobre blanco, pantalla encendida
  (Wake Lock) y modo escaneo a pantalla completa (`app/gimnasios/scan-qr.tsx`).

## 6. Llaves y rotación anual

| Llave | Dónde vive | Qué protege | Rotación |
|---|---|---|---|
| **Firma de QR** (HMAC-SHA256, una por sucursal) | En el servidor, cifrada con `FIELD_ENCRYPTION_KEY` (`access.AccessKey`); en el gateway, en el TPM. | Que nadie fabrique un QR válido | **Cada 180 días**, sola (`rotate_access_keys` diario en Heroku Scheduler), y **de inmediato** si se roba o se pierde el gateway (`--gym <id>` o el admin). La llave nueva toma el siguiente `kid`; la anterior se acepta solo mientras vence el último QR (segundos). Falta el canal para entregarla al gateway. |
| **Identidad del gateway** (certificado de cliente mTLS) | TPM 2.0 del mini PC; no se puede exportar | Que solo ese equipo hable con el servidor | **Anual.** 30 días antes de vencer, el gateway pide la renovación con una solicitud firmada por su certificado vigente. Si vence, hay que volver a darlo de alta. |
| **Disco** | LUKS ligado al TPM con Secure Boot | La copia local (datos de socios) si roban el equipo | Con el equipo |

**Llave comprometida:** el superadmin emite un `kid` nuevo de inmediato y revoca el anterior. Los gateways lo reciben por la conexión permanente en segundos. Un gateway robado se revoca por número de serie de su certificado.

**Alta de un gateway:**

1. El superadmin genera un código de un solo uso que vence en 24 h.
2. El gateway crea su llave en el TPM y manda una solicitud de certificado con el código.
3. El servidor la firma y registra el equipo en BE-609.

**Secretos locales del relé:**

- La contraseña y la cookie se generan al azar por equipo, se guardan en el disco cifrado y se cambian junto con el certificado.
- Son una barrera menor: la protección real es §3.

## 7. Configuración endurecida

### 7.1 Lector

- IP fija en la red de NIC A. Servidor: IP del gateway en NIC A, con un puerto no estándar.
- Cambiar la contraseña de la herramienta de configuración, si la tiene.
- Si alguien lo resetea, vuelve a `192.168.1.99` y deja de llegar al gateway. El gateway lo detecta como "lector sin señal" y manda alerta. Falla cerrado.

### 7.2 Relé

El gateway aplica esta configuración con `config_set.cgi` al darlo de alta. Cada hora la lee con `config.cgi` y, si cambió, manda alerta.

| Ajuste | Valor |
|---|---|
| Wi-Fi AP y estación (`ap.en`, `sta.en`) | 0 (apagado) |
| UDP 1 y 2, TCP cliente y servidor, MQTT, CAN (`p`) | 255 (sin protocolo) |
| HTTP | Activo solo en NIC B, `session_en: 1`, cookie y `relay_pw` al azar |
| `input_link_url`, `ip_watchdog`, `relay_task` | Desactivados |
| `pwr_f_rec` (recuperar estado tras apagón) | 0: los relés arrancan apagados |
| `input_link_relay` | Solo la entrada del botón de salida ligada a su canal; la del sensor de puerta, sin liga |
| `ntp_server` | IP del gateway en NIC B |
| Contraseña de la página web | Cambiar la de fábrica |

## 8. Programa del gateway

Un solo binario en Go (`axgw`), con servicio de systemd en Linux y actualización firmada.

```
cmd/axgw
internal/reader     listener HTTP en NIC A, parseo tolerante (HTTP/1.0), respuesta JSON
internal/relay      interfaz Pulse(canal, duración) → acuse, Status(), Inputs(); driver Dingtian CGI
internal/token      decodificar el QR, llavero por kid, firma, vigencia, anti-reuso
internal/rules      regla de acceso RN-40 (doc 06 §11), mismos vectores de prueba que el backend
internal/store      SQLite: copia local, outbox, inventario de tarjetas, configuración
internal/sync       conexión de salida mTLS: copia completa, cambios, órdenes, llaves
internal/health     latido de lectores y relés, edad de la copia, reloj, alertas
internal/identity   llave en TPM, renovación del certificado
```

- **Lector y relé detrás de interfaces.** Si después se cambia de marca, solo se agrega un driver.
- **Misma regla, mismos resultados:** el backend y el gateway corren el mismo archivo de casos de prueba (entrada → código de motivo). Si el gateway da otra respuesta, CI falla.
- **Configuración por sucursal** (viene del servidor): punto de acceso ↔ IP del lector ↔ relé y canal ↔ duración del pulso ↔ entrada del sensor de puerta.

### Contratos gateway ↔ servidor (propuesta)

No van en `openapi.yaml` porque el front no los usa. Se documentan aparte cuando se cierre T5.

| Ruta | Qué hace |
|---|---|
| `POST /api/gateway/enroll` | Alta con código de un solo uso; devuelve el certificado |
| `POST /api/gateway/certificate/renew` | Renovación anual (mTLS) |
| `GET /api/gateway/snapshot` | Copia completa (doc 06 §10, «Sincronización con el gateway») |
| `GET /api/gateway/stream` | Conexión permanente: cambios, apertura remota, llaves nuevas, revocaciones |
| `POST /api/gateway/events` | Lote de eventos de la outbox, idempotente |
| `POST /api/gateway/commands/{id}/ack` | Acuse de apertura remota con el resultado del relé |
| `GET /api/gateway/keys` | Llaves públicas vigentes y próximas por `kid` |

**T5, recomendación:** WebSocket sobre mTLS. Basta un solo canal de salida y no hace falta operar un broker MQTT. El relé soporta MQTT, pero se queda apagado (§7.2).

## 9. Prueba de banco (amplía T3)

Antes de escribir el driver:

1. **QR de 48 caracteres** en Base32 y, para comparar, el JWT anterior de ~286. Revisar si llegan completos y sin cambios en `cardid`, y cuánto tarda cada uno.
2. **Tiempo máximo de respuesta** del lector: responder a los 0,5, 1, 2 y 5 s, y ver cuándo falla.
3. Si el lector **reintenta** cuando no hay respuesta, aceptar el reintento sin duplicar el evento.
4. Confirmar que la **ruta y el puerto** del servidor se pueden configurar.
5. Ver si la **tarjeta MIFARE** llega en hexadecimal o en decimal, y con qué largo.
6. Confirmar que `status:1` da 2 pitidos y `status:0` da 1 pitido.
7. **Relé:** confirmar si la numeración empieza en 0 o en 1, cuánto tarda el pulso y el texto de la respuesta.
8. Con `session_en`, confirmar que el relé rechaza una cookie incorrecta (`&302&/&`).
9. Con UDP desactivado, confirmar que `11` al puerto 60001 **no** hace nada.
10. **Apagón:** el relé debe arrancar apagado y el gateway debe recuperar su outbox.
11. **Ataque:** desconectar el lector, conectar una laptop y comprobar que no llega al relé.

## 10. Pendientes

| # | Tema | Quién |
|---|---|---|
| T3 | Prueba de banco de §9 | Hardware / back |
| T4 | Vigencia del QR (30 s propuesto) | Producto, con T3 |
| T5 | WebSocket (recomendado) o MQTT | Back |
| G1 | Mini PC con TPM 2.0 y 3–4 puertos Ethernet | Compras |
| G2 | Sensor de puerta en cada acceso (para «puerta forzada» y «abierto, sin paso») | Producto / instalación |
| G3 | Tipo de chapa (falla segura o asegurada) y botón de salida, con Protección Civil | Instalación |
| G4 | Qué datos de los socios guarda la copia local (solo lo que pide la regla: ids, estado, áreas, visitas; sin nombres ni fotos) | Producto / privacidad |
| G5 | Zona horaria IANA por sucursal en la copia local | Back |
