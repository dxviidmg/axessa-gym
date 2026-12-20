// Entrada con huella o Face ID (passkeys de Clerk). Solo se ofrece en teléfonos y equipos con un
// lector biométrico o PIN del sistema; la llave queda guardada en el propio dispositivo.

const DEVICE_KEY = "axessa:passkey-device";
const DISMISSED_KEY = "axessa:passkey-offer-dismissed";

export async function biometricsAvailable(): Promise<boolean> {
  try {
    const pkc = typeof window === "undefined" ? undefined : window.PublicKeyCredential;
    return !!pkc && (await pkc.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

const write = (key: string) => {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Sin almacenamiento (modo privado): el aviso puede volver a salir, nada más.
  }
};

// Este dispositivo ya tiene una passkey de esta cuenta (se creó o se usó aquí). Se guarda el id del
// usuario; al entrar con huella desde el login aún no se conoce y queda "pending" hasta que cargue.
export function deviceHasPasskey(userId: string): boolean {
  try {
    const value = window.localStorage.getItem(DEVICE_KEY);
    return value === userId || value === "pending" || value === "1";
  } catch {
    return false;
  }
}

// Sin esperar a la sesión: ¿alguna cuenta activó la huella en este teléfono?
export function deviceMayHavePasskey(): boolean {
  try {
    return window.localStorage.getItem(DEVICE_KEY) !== null;
  } catch {
    return false;
  }
}

export function markDeviceHasPasskey(userId?: string) {
  try {
    window.localStorage.setItem(DEVICE_KEY, userId ?? "pending");
  } catch {
    // Sin almacenamiento: no se recuerda, nada más.
  }
  lockListeners.forEach((listener) => listener());
}
export const offerDismissed = () => read(DISMISSED_KEY);
export const dismissOffer = () => write(DISMISSED_KEY);

const MESSAGES: Record<string, string> = {
  passkey_registration_cancelled: "Se canceló. Puedes activarla cuando quieras.",
  passkey_retrieval_cancelled: "Se canceló. Intenta de nuevo o entra con tu correo.",
  passkey_operation_aborted: "Se canceló. Intenta de nuevo.",
  passkey_already_exists: "Este teléfono ya tiene tu huella o Face ID activada.",
  passkey_not_supported: "Este navegador no permite entrar con huella o Face ID.",
  passkey_pa_not_supported: "Este dispositivo no tiene huella, Face ID o PIN configurado.",
  passkey_invalid_rp: "La huella solo funciona en la dirección oficial de la app.",
  passkey_retrieval_failed: "No encontramos una huella o Face ID para esta app en este teléfono. Entra con tu correo y actívala.",
  passkey_registration_failed: "No pudimos guardar la huella. Intenta de nuevo.",
  feature_not_enabled: "La entrada con huella o Face ID todavía no está activada para esta app. Avisa al gimnasio.",
};

type ErrorLike = { code?: string; message?: string; longMessage?: string; errors?: { code?: string; longMessage?: string; message?: string }[] };

export function passkeyErrorCode(error: unknown): string | undefined {
  const e = error as ErrorLike | null;
  return e?.code ?? e?.errors?.[0]?.code;
}

export function describePasskeyError(error: unknown): string {
  const e = error as ErrorLike | null;
  const code = passkeyErrorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  const detail = e?.errors?.[0]?.longMessage ?? e?.longMessage ?? e?.message;
  return `No pudimos usar la huella o Face ID${detail ? `: ${detail}` : "."}`;
}

// Candado al abrir la app instalada: prendido por defecto en el teléfono con la huella activada; el
// socio lo apaga desde el menú de su cuenta. Es de este teléfono, no de la cuenta.
const LOCK_OFF_KEY = "axessa:app-lock-off";
const lockListeners = new Set<() => void>();

export function appLockEnabled(): boolean {
  return !read(LOCK_OFF_KEY);
}

export function setAppLockEnabled(enabled: boolean) {
  try {
    if (enabled) window.localStorage.removeItem(LOCK_OFF_KEY);
    else window.localStorage.setItem(LOCK_OFF_KEY, "1");
  } catch {
    // Sin almacenamiento no se puede recordar la elección.
  }
  lockListeners.forEach((listener) => listener());
}

export function subscribeAppLock(listener: () => void) {
  lockListeners.add(listener);
  return () => {
    lockListeners.delete(listener);
  };
}
