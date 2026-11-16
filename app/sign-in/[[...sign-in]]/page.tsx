"use client";

import { Suspense, type FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSignIn, useUser } from "@clerk/nextjs";

const SUCCESS_REDIRECT = "/dashboard";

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
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-semibold">Iniciar sesión</h1>

        <button
          type="button"
          onClick={signInWithGoogle}
          disabled={loading}
          className="w-full rounded border px-4 py-2 disabled:opacity-50"
        >
          Continuar con Google
        </button>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            name="email"
            type="email"
            required
            placeholder="Correo electrónico"
            className="w-full rounded border px-3 py-2"
          />
          <input
            name="password"
            type="password"
            required
            placeholder="Contraseña"
            className="w-full rounded border px-3 py-2"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-foreground px-4 py-2 text-background disabled:opacity-50"
          >
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </form>

        {error && <p className="text-sm text-red-600 break-words">{error}</p>}
      </div>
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
