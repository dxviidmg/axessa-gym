"use client";

import { Suspense, type FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSignIn, useUser } from "@clerk/nextjs";

const SUCCESS_REDIRECT = "/auth/callback";

const isSafeRedirect = (url: string | null): url is string =>
  typeof url === "string" && /^\/[^/\\]/.test(url);

type ClerkErr = { code?: string; longMessage?: string; message?: string } | null;

const describe = (error: ClerkErr) =>
  error
    ? `${error.code ?? "error"}: ${error.longMessage ?? error.message ?? ""}`
    : null;

function SignInForm() {
  const { signIn, fetchStatus } = useSignIn();
  const { isSignedIn } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  const redirectUrl =
    searchParams.get("redirect_url") ?? searchParams.get("next");
  const target = isSafeRedirect(redirectUrl) ? redirectUrl : SUCCESS_REDIRECT;
  const loading = fetchStatus === "fetching";

  useEffect(() => {
    if (isSignedIn) router.replace(target);
  }, [isSignedIn, target, router]);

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
      const { error: finErr } = await signIn.finalize({
        navigate: ({ decorateUrl }) => {
          const url = decorateUrl(target);
          if (url.startsWith("http")) window.location.href = url;
          else router.push(url);
        },
      });
      if (finErr) setError(describe(finErr));
    } else {
      setError(`Paso adicional requerido (estado: ${signIn.status}).`);
    }
  };

  const signInWithGoogle = async () => {
    setError(null);
    const { error: err } = await signIn.sso({
      strategy: "oauth_google",
      redirectUrl: target,
      redirectCallbackUrl: "/sign-in/sso-callback",
    });
    if (err) setError(describe(err));
  };

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[520px] flex-col justify-center px-6 py-10">
      <p className="mb-6 font-display text-[1.4rem] font-semibold tracking-[0.19em]">BELLWORT</p>
      <h1 className="title mb-2">Inicia sesión</h1>
      <p className="muted mb-6">Entra a tu cuenta del gimnasio.</p>

      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={loading}
        className="secondary w-full"
      >
        Continuar con Google
      </button>

      <p className="caption my-5 text-center">O inicia sesión con correo</p>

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
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="Tu contraseña"
          className="input"
        />
        <button type="submit" disabled={loading} className="primary mt-2 w-full">
          {loading ? "Entrando…" : "Iniciar sesión"}
        </button>
      </form>

      {error && <p role="alert" className="error mt-4 break-words">{error}</p>}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
