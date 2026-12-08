// Banderas de funciones del front. Una función detrás de bandera ya tiene pantallas, contrato y
// mocks, pero no se muestra a los socios hasta que su backend esté listo para publicarse.
// Las variables NEXT_PUBLIC_* se fijan al compilar: cambiar una requiere reiniciar o recompilar.

export const FEATURES = {
  // Pagar el saldo pendiente o reconectarse (APP-304) y actualizar la tarjeta (APP-303) desde
  // GymPartner (docs/18 §9). Apagada: la app indica pagar en recepción.
  paymentRecovery: process.env.NEXT_PUBLIC_GP_PAYMENT_RECOVERY === "enabled",
  // Agenda de clases y reservas del socio (APP-601 a 603). Apagada: no aparece «Reservar una clase».
  classBooking: process.env.NEXT_PUBLIC_GP_CLASS_BOOKING === "enabled",
} as const;
