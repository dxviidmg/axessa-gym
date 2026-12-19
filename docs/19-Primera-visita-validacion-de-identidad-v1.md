# Primera visita: validación de identidad en mostrador — v1

Fecha: 29 de noviembre de 2026.

**Estado: implementado en el front.** Corregir datos personales (`PATCH /api/staff/members/{id}/`) es una propuesta de contrato. Captura y validación usan los endpoints que ya existen.

## 1. Problema

- No se volvían a confirmar los datos personales.
- Las fotos de la revisión se veían recortadas y todas con la misma proporción.
- Si el socio ya tenía una fotografía (por ejemplo, de la app), no se pedía tomarla en mostrador.
- No había indicaciones de cómo colocar la INE ni el rostro.

## 2. Flujo

La pantalla muestra una barra de pasos: **Datos → Identificación → Fotografía → Revisión**. El avance se puede retomar: las identificaciones salen del servidor, y los datos confirmados y la foto de esta visita se guardan en la pestaña.

1. **Datos.**
   - Se muestran nombre(s), apellidos, fecha de nacimiento, teléfono y correo, para compararlos con la identificación original.
   - Cada campo corregido se marca con «Corregido» y el botón cambia a «Guardar correcciones y continuar».
   - Si cambia el correo, se avisa que el socio debe confirmarlo, porque con él inicia sesión.
   - Las correcciones quedan en la auditoría.
2. **Identificación.** INE frente y reverso, o pasaporte, con marco de tarjeta (1.58:1).
3. **Fotografía.** Siempre se toma en esta visita, con cámara frontal y óvalo. Si ya existía una foto anterior, se avisa y se pide una nueva. La foto se guarda sin el efecto espejo de la cámara frontal.
4. **Revisión.**
   - La fotografía va en vertical (3:4) a la izquierda; la INE frente y reverso a la derecha, en formato de tarjeta.
   - Las imágenes se ven completas, sin recorte.
   - Abajo, el resumen de los datos con «Corregir» y la confirmación «Revisé la identificación original: los datos coinciden y la fotografía corresponde a la persona».

## 3. Guías de captura

| Momento | Identificación | Rostro |
| --- | --- | --- |
| Cámara apagada | Frente: la credencial entra al marco y aparece la palomita de «¡No te muevas!». Reverso: la credencial se voltea («Voltea la credencial») y queda el reverso genérico, con código de barras, QR, firma, huella y líneas de lectura. | Animación: el rostro se centra en el óvalo y el anillo se completa («Mira a la cámara») |
| Cámara abierta | Esquinas verdes, línea de escaneo y «Alinea la identificación con el marco» | Óvalo con fondo oscurecido, anillo animado y «Centra el rostro dentro del óvalo» |

Cada captura muestra tres consejos con palomita, por ejemplo: legible, sin sombras ni reflejos, documento original; en el rostro, de frente y sin lentes oscuros ni gorra. Con «reducir movimiento» activado, las animaciones se quitan.

## 4. Contrato y mock

- **Propuesta:** `PATCH /api/staff/members/{id}/` con `MemberPersonalDataInput`: `first_name`, `last_name`, `birth_date`, `email`, `phone`.
  - Responde con errores por campo (`VALIDATION_ERROR`).
  - Pueden usarlo owner, gerente y recepción de la sucursal.
  - El servidor registra la corrección en la auditoría y pide confirmar un correo nuevo.
- **Respuesta de `GET staff/members/{id}/`:** hoy no incluye estos campos y deberá agregar `first_name`, `last_name` y `birth_date`. Mientras no lleguen, el front parte el nombre completo.
- **Mock:**
  - Genera la fecha de nacimiento sin alterar los nombres que ya tenía la demo.
  - La fotografía simulada es vertical.
  - La ficha del socio también muestra la foto en vertical.

## 5. Pendiente

- Detección automática de la credencial o del rostro (hoy la foto se toma con el botón).
- Validación de vigencia de la INE.
- Comparación automática de rostro con la credencial. Eso requiere un proveedor y una decisión de privacidad.
