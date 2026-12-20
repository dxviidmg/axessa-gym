"use client";

import { Suspense, type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSignIn, useUser } from "@clerk/nextjs";
import { Fingerprint } from "lucide-react";

import ChainHeader from "../../chain-header";
import { usePortal } from "../../portal-context";
import { PORTALS } from "@/lib/portals";
import { biometricsAvailable, describePasskeyError, markDeviceHasPasskey } from "@/lib/passkeys";

const SUCCESS_REDIRECT = "/auth/callback";

const isSafeRedirect = (url: string | null): url is string =>
  typeof url === "string" && /^\/[^/\\]/.test(url);

type ClerkErr = { code?: string; longMessage?: string; message?: string } | null;

const MESSAGES: Record<string, string> = {
  form_identifier_not_found: "No hay una cuenta con ese correo. Crea tu cuenta o entra con Google.",
  form_password_incorrect: "La contraseña no es correcta.",
  strategy_for_user_invalid: "Esa cuenta no tiene contraseña: entra con «Continuar con Google».",
  too_many_requests: "Demasiados intentos. Espera un momento e intenta de nuevo.",
};

const describe = (error: ClerkErr) =>
  error
    ? MESSAGES[error.code ?? ""] ?? `${error.code ?? "error"}: ${error.longMessage ?? error.message ?? ""}`
    : null;

function SignInForm() {
  const portal = usePortal();
  const portalInfo = PORTALS[portal];
  const admin = portal === "staff" || portal === "platform";
  const { signIn, fetchStatus } = useSignIn();
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googlePending, setGooglePending] = useState(false);
  const [passkeyPending, setPasskeyPending] = useState(false);
  // Solo en dispositivos con huella, Face ID o PIN del sistema.
  const [canUsePasskey, setCanUsePasskey] = useState(false);

  const redirectUrl =
    searchParams.get("redirect_url") ?? searchParams.get("next");
  // ?next=/gimnasios/<id> (liga del alta en mostrador): pasa por la comprobación de acceso y llega ahí.
  const next = searchParams.get("next");
  const target = portal === "legacy" && isSafeRedirect(redirectUrl)
    ? redirectUrl
    : !admin && next && /^\/gimnasios(\/\d+)?$/.test(next) ? `${SUCCESS_REDIRECT}?next=${encodeURIComponent(next)}` : SUCCESS_REDIRECT;
  const loading = !isLoaded || fetchStatus === "fetching" || googlePending || passkeyPending || !!isSignedIn;

  useEffect(() => {
    if (isSignedIn) router.replace(target);
  }, [isSignedIn, target, router]);

  useEffect(() => {
    let current = true;
    biometricsAvailable().then((ok) => current && setCanUsePasskey(ok));
    return () => {
      current = false;
    };
  }, []);

  const finish = async () => {
    const { error: finErr } = await signIn.finalize({
      navigate: ({ decorateUrl }) => {
        const url = decorateUrl(target);
        if (url.startsWith("http")) window.location.href = url;
        else router.push(url);
      },
    });
    if (finErr) setError(describe(finErr));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);

    const { error: err } = await signIn.password({
      identifier: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (err) return setError(describe(err));

    if (signIn.status === "complete") {
      await finish();
    } else {
      setError(`Paso adicional requerido (estado: ${signIn.status}).`);
    }
  };

  const signInWithPasskey = async () => {
    if (loading) return;
    setError(null);
    setPasskeyPending(true);
    try {
      const { error: err } = await signIn.passkey({ flow: "discoverable" });
      if (err) return setError(describePasskeyError(err));
      if (signIn.status !== "complete") return setError(`Paso adicional requerido (estado: ${signIn.status}).`);
      markDeviceHasPasskey();
      await finish();
    } catch (err) {
      setError(describePasskeyError(err));
    } finally {
      setPasskeyPending(false);
    }
  };

  const signInWithGoogle = async () => {
    if (loading) return;
    setError(null);
    setGooglePending(true);
    try {
      const { error: err } = await signIn.sso({
        strategy: "oauth_google",
        redirectUrl: target,
        redirectCallbackUrl: "/sign-in/sso-callback",
      });
      if (err) setError(describe(err));
    } catch {
      setError("No pudimos iniciar la conexión con Google. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setGooglePending(false);
    }
  };

  const content = (
    <>
      <h1 id="login-title" className="title mb-2">{portalInfo.title}</h1>
      <p className="muted mb-6">{portalInfo.description}</p>
      {!isLoaded && <p role="status" className="notice mb-4">Cargando inicio de sesión…</p>}
      {isSignedIn && <p role="status" className="notice mb-4">Ya tienes una sesión activa. Te estamos llevando a tu cuenta…</p>}

      <form onSubmit={handleSubmit} className="grid gap-[9px]">
        <label htmlFor="email" className="label">
          Correo electrónico
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="Tu correo electrónico"
          className="input"
        />
        <label htmlFor="password" className="label">
          Contraseña
        </label>
        <div className="flex items-stretch gap-2">
        <input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          required
          autoComplete="current-password"
          placeholder="Tu contraseña"
          className="input"
        />
        <button type="button" className="secondary shrink-0" aria-controls="password" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? "Ocultar" : "Mostrar"}</button>
        </div>
        <button type="submit" disabled={loading} className="primary mt-2 w-full">
          {loading ? "Entrando…" : "Iniciar sesión"}
        </button>
      </form>

      <p className="caption my-5 text-center">O continúa con</p>
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={loading}
        className="secondary w-full"
      >
        {googlePending ? "Conectando con Google…" : "Continuar con Google"}
      </button>
      {googlePending && <p role="status" className="caption mt-3">Google se abrirá en esta misma pestaña.</p>}
      {canUsePasskey && (
        <button type="button" onClick={signInWithPasskey} disabled={loading} className="secondary mt-3 inline-flex w-full items-center justify-center gap-2">
          <Fingerprint size={18} aria-hidden />
          {passkeyPending ? "Esperando tu huella o Face ID…" : "Entrar con huella o Face ID"}
        </button>
      )}
      {error && <p role="alert" className="error mt-4 break-words">{error}</p>}
      {!admin && (
        <p className="caption mt-6 text-center">
          ¿No tienes cuenta? <Link href={target.includes("?next=") ? `/sign-up?${target.split("?")[1]}` : "/sign-up"} className="underline">Crea tu cuenta</Link>
        </p>
      )}
    </>
  );

  // GymStaff y Consola: login del prototipo portal-admin (claro, tarjeta centrada).
  if (admin)
    return (
      <div className="admin-ui admin-login-page">
        <header className="admin-topbar">
          <div className="admin-brand">
            Axessa
            <span className="admin-brand-caption">{portalInfo.name}</span>
          </div>
        </header>
        <main className="flex-1 px-4">
          <section className="panel admin-login-card" aria-labelledby="login-title">
            <p className="eyebrow mb-3">{portal === "platform" ? "Consola Axessa" : "Portal de staff"}</p>
            {content}
          </section>
        </main>
        <footer className="admin-login-footer">
          Tecnología <strong>Axessa</strong>
        </footer>
      </div>
    );

  // GymPartner: sistema visual de Bellwort.
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-[520px] flex-col sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:overflow-hidden sm:rounded-[20px] sm:border sm:border-neutral-700">
      <ChainHeader />
      <main className="flex-1 px-6 py-8 sm:px-9">{content}</main>
      <footer className="mx-6 border-t border-neutral-800 py-5 text-xs text-neutral-400 sm:mx-9">Tecnología Axessa</footer>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
