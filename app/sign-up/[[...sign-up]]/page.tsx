"use client";

import Link from "next/link";
import { Suspense, type FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSignUp, useUser } from "@clerk/nextjs";

import ChainHeader from "../../chain-header";

// Registro de socios (GymPartner) con correo y contraseña: Clerk crea la cuenta, manda un código al
// correo y, ya verificado, entra igual que al iniciar sesión (/auth/callback decide a dónde va).
// Con Google no hace falta registrarse: "Continuar con Google" en el inicio de sesión crea la cuenta.
// El personal no se registra aquí: entra con la liga de su invitación.

// La liga del alta en mostrador trae ?email= y ?next=/gimnasios/<id>: se respeta solo dentro de /gimnasios.
const safeNext = (value: string | null) => (value && /^\/gimnasios(\/\d+)?$/.test(value) ? value : null);

type ClerkErr = { code?: string; longMessage?: string; message?: string } | null;

const MESSAGES: Record<string, string> = {
  form_identifier_exists: "Ya existe una cuenta con ese correo. Inicia sesión.",
  form_password_pwned: "Esa contraseña apareció en una filtración conocida. Elige otra.",
  form_password_length_too_short: "La contraseña es muy corta: usa al menos 8 caracteres.",
  form_password_validation_failed: "La contraseña no cumple los requisitos: usa al menos 8 caracteres.",
  form_param_format_invalid: "Revisa que el correo esté bien escrito.",
  form_code_incorrect: "El código no es correcto. Revísalo e intenta de nuevo.",
  verification_expired: "El código venció. Pide uno nuevo.",
  verification_failed: "Demasiados intentos con ese código. Pide uno nuevo.",
  too_many_requests: "Demasiados intentos. Espera un momento e intenta de nuevo.",
  captcha_invalid: "No pudimos comprobar que no eres un robot. Recarga la página e intenta de nuevo.",
  captcha_missing_token: "No pudimos comprobar que no eres un robot. Recarga la página e intenta de nuevo.",
};

const describe = (error: ClerkErr) =>
  error ? MESSAGES[error.code ?? ""] ?? error.longMessage ?? error.message ?? "No pudimos crear tu cuenta." : null;

function SignUpForm() {
  const { signUp, fetchStatus } = useSignUp();
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const AFTER = next ? `/auth/callback?next=${encodeURIComponent(next)}` : "/auth/callback";
  const invitedEmail = params.get("email") ?? "";
  const [step, setStep] = useState<"form" | "code">("form");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const busy = !isLoaded || fetchStatus === "fetching" || !!isSignedIn;

  useEffect(() => {
    if (isSignedIn) router.replace(AFTER);
  }, [isSignedIn, router, AFTER]);

  const finish = async () => {
    const { error: err } = await signUp.finalize({
      navigate: ({ decorateUrl }) => {
        const url = decorateUrl(AFTER);
        if (url.startsWith("http")) window.location.href = url;
        else router.push(url);
      },
    });
    if (err) setError(describe(err));
  };

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    setNotice(null);
    const address = String(form.get("email")).trim();
    const { error: err } = await signUp.password({
      emailAddress: address,
      password: String(form.get("password")),
      firstName: String(form.get("first_name")).trim() || undefined,
      lastName: String(form.get("last_name")).trim() || undefined,
    });
    if (err) return setError(describe(err));
    if (signUp.status === "complete") return finish();
    if (signUp.unverifiedFields.includes("email_address")) {
      const { error: sendErr } = await signUp.verifications.sendEmailCode();
      if (sendErr) return setError(describe(sendErr));
      setEmail(address);
      setStep("code");
      return;
    }
    setError(`Falta un dato que pide la configuración de cuentas: ${signUp.missingFields.join(", ") || signUp.status}.`);
  };

  const verify = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    setNotice(null);
    const { error: err } = await signUp.verifications.verifyEmailCode({ code: String(form.get("code")).trim() });
    if (err) return setError(describe(err));
    if (signUp.status === "complete") return finish();
    setError(`Falta un dato que pide la configuración de cuentas: ${signUp.missingFields.join(", ") || signUp.status}.`);
  };

  const resend = async () => {
    setError(null);
    const { error: err } = await signUp.verifications.sendEmailCode();
    if (err) setError(describe(err));
    else setNotice(`Te enviamos un código nuevo a ${email}.`);
  };

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-[520px] flex-col sm:my-6 sm:min-h-[calc(100svh-3rem)] sm:overflow-hidden sm:rounded-[20px] sm:border sm:border-neutral-700">
      <ChainHeader />
      <main className="flex-1 px-6 py-8 sm:px-9">
        <h1 className="title mb-2">{step === "form" ? "Crea tu cuenta" : "Revisa tu correo"}</h1>
        <p className="muted mb-6">
          {step === "form"
            ? "Con tu cuenta te inscribes, pagas y entras al gimnasio con tu código."
            : `Escribe el código de 6 dígitos que enviamos a ${email}. Si no lo ves, revisa spam o promociones.`}
        </p>
        {!isLoaded && <p role="status" className="notice mb-4">Cargando…</p>}

        {step === "form" ? (
          <form onSubmit={create} className="grid gap-[9px]">
            <div className="grid gap-[9px] sm:grid-cols-2 sm:gap-3">
              <label className="label grid gap-[9px]">
                Nombre
                <input name="first_name" autoComplete="given-name" className="input" />
              </label>
              <label className="label grid gap-[9px]">
                Apellidos
                <input name="last_name" autoComplete="family-name" className="input" />
              </label>
            </div>
            <label htmlFor="email" className="label">Correo electrónico</label>
            <input id="email" name="email" type="email" required autoComplete="email" placeholder="Tu correo electrónico" className="input"
              defaultValue={invitedEmail} aria-describedby={invitedEmail ? "email-hint" : undefined} />
            {invitedEmail && <p id="email-hint" className="caption">Usa este correo: es con el que te registraron en recepción.</p>}
            <label htmlFor="password" className="label">Contraseña</label>
            <div className="flex items-stretch gap-2">
              <input id="password" name="password" type={showPassword ? "text" : "password"} required minLength={8}
                autoComplete="new-password" placeholder="Mínimo 8 caracteres" className="input" aria-describedby="password-hint" />
              <button type="button" className="secondary shrink-0" aria-controls="password" aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}>{showPassword ? "Ocultar" : "Mostrar"}</button>
            </div>
            <p id="password-hint" className="caption">Usa al menos 8 caracteres.</p>
            {/* Protección contra bots de Clerk (producción): aquí se monta su verificación. */}
            <div id="clerk-captcha" />
            <button type="submit" disabled={busy} className="primary mt-2 w-full">
              {fetchStatus === "fetching" ? "Creando cuenta…" : "Crear cuenta"}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="grid gap-[9px]">
            <label htmlFor="code" className="label">Código de verificación</label>
            <input id="code" name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              pattern="[0-9]{6}" placeholder="000000" className="input tracking-[0.3em]" />
            <button type="submit" disabled={busy} className="primary mt-2 w-full">
              {fetchStatus === "fetching" ? "Verificando…" : "Verificar y entrar"}
            </button>
            <button type="button" className="secondary w-full" disabled={busy} onClick={() => void resend()}>Enviar otro código</button>
            <button type="button" className="quiet w-full" onClick={() => { setStep("form"); setError(null); setNotice(null); }}>Cambiar correo</button>
          </form>
        )}

        {notice && <p role="status" className="notice mt-4">{notice}</p>}
        {error && (
          <p role="alert" className="error mt-4 break-words">
            {error}
            {error === MESSAGES.form_identifier_exists && <> <Link href="/sign-in" className="underline">Ir a iniciar sesión</Link></>}
          </p>
        )}

        {step === "form" && (
          <p className="caption mt-6 text-center">
            ¿Ya tienes cuenta? <Link href={next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in"} className="underline">Inicia sesión</Link>. Con Google no necesitas registrarte: usa
            «Continuar con Google» al iniciar sesión.
          </p>
        )}
      </main>
      <footer className="mx-6 border-t border-neutral-800 py-5 text-xs text-neutral-400 sm:mx-9">Tecnología Axessa</footer>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}
