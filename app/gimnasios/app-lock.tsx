"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useClerk, useSession, useUser } from "@clerk/nextjs";
import { Fingerprint } from "lucide-react";

import { useAppSession } from "../session-context";
import {
  appLockEnabled,
  describePasskeyError,
  deviceHasPasskey,
  deviceMayHavePasskey,
  markDeviceHasPasskey,
  subscribeAppLock,
} from "@/lib/passkeys";

// Candado de la app instalada: si este teléfono tiene la huella o Face ID activada, al abrir la app
// (o al volver después de un rato) se pide antes de mostrar nada. La sesión sigue abierta debajo y
// la pantalla ya cargó, así que al desbloquear aparece al instante. En el navegador normal no aplica.
const UNLOCKED_KEY = "axessa:unlocked";
// Volver a la app después de esto en segundo plano pide la huella otra vez.
const RELOCK_AFTER_MS = 5 * 60 * 1000;
// Una sesión recién iniciada (con contraseña, Google o huella) no pide la huella de nuevo.
const FRESH_SESSION_MS = 2 * 60 * 1000;
// Momento en que se abrió la app (se carga el código una vez por arranque).
const LAUNCHED_AT = typeof window === "undefined" ? 0 : Date.now();

const standalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

const unlockedThisLaunch = () => {
  try {
    return window.sessionStorage.getItem(UNLOCKED_KEY) === "1";
  } catch {
    return false;
  }
};

const rememberUnlocked = () => {
  try {
    window.sessionStorage.setItem(UNLOCKED_KEY, "1");
  } catch {
    // Sin almacenamiento: se volverá a pedir al recargar, nada más.
  }
};

const forgetUnlocked = () => {
  try {
    window.sessionStorage.removeItem(UNLOCKED_KEY);
  } catch {
    // Igual que arriba.
  }
};

// La app instalada sin desbloquear se cubre desde el primer pintado (en el servidor, nunca).
const coveredAtLaunch = () => standalone() && appLockEnabled() && deviceMayHavePasskey() && !unlockedThisLaunch();
const notCovered = () => false;

export default function AppLock() {
  const { mode } = useAppSession();
  return mode === "real" ? <Lock /> : null;
}

function Lock() {
  const { isLoaded, user } = useUser();
  const { session } = useSession();
  const { signOut } = useClerk();
  // Mientras se sabe si toca pedir la huella, la pantalla queda cubierta para no enseñarla un instante.
  const covered = useSyncExternalStore(subscribeAppLock, coveredAtLaunch, notCovered);
  const [released, setReleased] = useState(false);
  const [relocked, setRelocked] = useState(false);
  // Ya con la sesión: sin huella de esta cuenta en el teléfono, o con la sesión recién iniciada
  // (se acaba de entrar con contraseña, Google o huella), no hay nada que pedir.
  const hasPasskey = !!user && deviceHasPasskey(user.id);
  const fresh = !!session && new Date(session.createdAt).getTime() >= LAUNCHED_AT - FRESH_SESSION_MS;
  const skip = isLoaded && (!session || !hasPasskey || fresh || !appLockEnabled());
  const locked = relocked || (covered && !released && !skip);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hiddenAt = useRef<number | null>(null);
  const autoTried = useRef(false);

  const release = useCallback(() => {
    rememberUnlocked();
    setRelocked(false);
    setReleased(true);
  }, []);

  const unlock = useCallback(async () => {
    if (!session) return;
    setPending(true);
    setError(null);
    try {
      await session.startVerification({ level: "first_factor" });
      const result = await session.verifyWithPasskey();
      if (result.status !== "complete") throw new Error("La verificación no terminó.");
      release();
    } catch (err) {
      setError(describePasskeyError(err));
    } finally {
      setPending(false);
    }
  }, [session, release]);

  // Con la sesión cargada: sin huella en este teléfono o con sesión recién iniciada no hay candado;
  // si no, se pide la huella de inmediato (si el teléfono no la deja sin un toque, queda el botón).
  useEffect(() => {
    if (covered && skip) rememberUnlocked();
    if (hasPasskey && user) markDeviceHasPasskey(user.id);
  }, [covered, skip, hasPasskey, user]);

  useEffect(() => {
    if (!locked || !isLoaded || !session || autoTried.current) return;
    autoTried.current = true;
    void unlock();
  }, [locked, isLoaded, session, unlock]);

  // Al volver de segundo plano después de un rato, se pide otra vez.
  useEffect(() => {
    if (!standalone()) return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
        return;
      }
      const away = hiddenAt.current === null ? 0 : Date.now() - hiddenAt.current;
      hiddenAt.current = null;
      if (away >= RELOCK_AFTER_MS && appLockEnabled() && user && deviceHasPasskey(user.id)) {
        forgetUnlocked();
        autoTried.current = false;
        setError(null);
        setRelocked(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [user]);

  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [locked]);

  if (!locked) return null;
  const ready = isLoaded && !!session;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="app-lock-title" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black px-8 text-center text-white">
      <p className="mb-10 font-display text-[1.4rem] font-semibold tracking-[0.19em]">BELLWORT</p>
      {ready ? (
        <>
          <button
            type="button"
            onClick={() => void unlock()}
            disabled={pending}
            aria-label="Desbloquear con huella o Face ID"
            className="mb-6 rounded-full border border-neutral-600 p-6 disabled:opacity-60"
          >
            <Fingerprint size={56} aria-hidden />
          </button>
          <h1 id="app-lock-title" className="mb-2 text-xl font-semibold">
            {pending ? "Esperando tu huella o Face ID…" : "Toca para desbloquear"}
          </h1>
          {error && <p role="alert" className="error mt-2 max-w-sm">{error}</p>}
          <button type="button" className="mt-10 text-sm text-neutral-400 underline" onClick={() => void signOut({ redirectUrl: "/sign-in" })}>
            Entrar con otra cuenta
          </button>
        </>
      ) : (
        <p id="app-lock-title" role="status" className="text-neutral-400">Cargando…</p>
      )}
    </div>
  );
}
