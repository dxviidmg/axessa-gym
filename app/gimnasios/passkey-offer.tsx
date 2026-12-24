"use client";

import { useEffect, useState } from "react";
import { useReverification, useUser } from "@clerk/nextjs";
import { isReverificationCancelledError } from "@clerk/nextjs/errors";
import { Fingerprint } from "lucide-react";

import { useAppSession } from "../session-context";
import {
  biometricsAvailable,
  describePasskeyError,
  deviceHasPasskey,
  dismissOffer,
  markDeviceHasPasskey,
  offerDismissed,
  passkeyErrorCode,
  setAppLockEnabled,
} from "@/lib/passkeys";

// Invita al socio a activar la entrada con huella o Face ID en este teléfono. Sale una vez por
// dispositivo: desaparece al activarla, al usarla para entrar o con «Ahora no». Las passkeys ya
// creadas se ven y se borran en el menú de la cuenta (botón de usuario → Seguridad).
export default function PasskeyOffer() {
  const { mode } = useAppSession();
  return mode === "real" ? <Offer /> : null;
}

function Offer() {
  const { isLoaded, user } = useUser();
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  // Crear una passkey es una acción sensible: si la sesión no es reciente, Clerk pide confirmar la
  // identidad (contraseña o código al correo) en su ventana y luego reintenta solo.
  const createPasskey = useReverification(() => user?.createPasskey());

  useEffect(() => {
    if (!isLoaded || !user || deviceHasPasskey(user.id) || offerDismissed()) return;
    let current = true;
    biometricsAvailable().then((ok) => current && setShow(ok));
    return () => {
      current = false;
    };
  }, [isLoaded, user]);

  if (!show || !user) return null;

  const activate = async () => {
    setPending(true);
    setMessage(null);
    try {
      await createPasskey();
      markDeviceHasPasskey(user.id);
      setAppLockEnabled(true);
      setMessage({ tone: "ok", text: "Listo. La próxima vez toca «Entrar con huella o Face ID» en el inicio de sesión." });
    } catch (error) {
      if (isReverificationCancelledError(error)) {
        setMessage({ tone: "error", text: "Se canceló la confirmación. Toca «Activar» para intentarlo de nuevo." });
        return;
      }
      if (passkeyErrorCode(error) === "passkey_already_exists") markDeviceHasPasskey(user.id);
      setMessage({ tone: "error", text: describePasskeyError(error) });
    } finally {
      setPending(false);
    }
  };

  const later = () => {
    dismissOffer();
    setShow(false);
  };

  return (
    <section className="card mb-6" aria-labelledby="passkey-offer-title">
      <h2 id="passkey-offer-title" className="flex items-center gap-2 text-lg font-semibold">
        <Fingerprint size={20} aria-hidden />
        Entra con tu huella o Face ID
      </h2>
      <p className="mb-4 mt-1 text-neutral-300">Sin escribir tu contraseña la próxima vez que abras la app en este teléfono.</p>
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "error mb-4" : "mb-4 text-neutral-200"}>
          {message.text}
        </p>
      )}
      {message?.tone === "ok" ? (
        <button type="button" className="secondary w-full" onClick={() => setShow(false)}>Cerrar</button>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="primary w-full" disabled={pending} onClick={activate}>
            {pending ? "Esperando tu huella…" : "Activar"}
          </button>
          <button type="button" className="secondary w-full" disabled={pending} onClick={later}>Ahora no</button>
        </div>
      )}
    </section>
  );
}
