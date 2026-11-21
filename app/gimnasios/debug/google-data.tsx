"use client";

import { useEffect, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";

import { API_BASE as API } from "@/lib/api-base";

export default function GoogleData() {
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const [raw, setRaw] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !user) return;
    (async () => {
      try {
        const res = await fetch(`${API}/api/me/clerk/`, {
          headers: { Authorization: `Bearer ${await getToken()}` },
        });
        if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
        setRaw(await res.json());
      } catch (err) {
        setError(String(err));
      }
    })();
  }, [isLoaded, user, getToken]);

  if (!isLoaded || !user) return null;

  const google = user.externalAccounts.find((a) => a.provider === "google");

  return (
    <section className="mt-6 space-y-4">
      <div>
        <h2 className="font-semibold">Cuenta de Google (navegador, useUser)</h2>
        <pre className="mt-2 overflow-auto rounded border p-3 text-xs">
          {JSON.stringify(
            google && {
              provider: google.provider,
              providerUserId: google.providerUserId,
              emailAddress: google.emailAddress,
              firstName: google.firstName,
              lastName: google.lastName,
              username: google.username,
              imageUrl: google.imageUrl,
              approvedScopes: google.approvedScopes,
              verification: google.verification,
              publicMetadata: google.publicMetadata,
            },
            null,
            2,
          )}
        </pre>
      </div>

      <div>
        <h2 className="font-semibold">Usuario completo (backend, API de Clerk)</h2>
        {error && <p className="text-sm text-red-600 break-words">{error}</p>}
        <pre className="mt-2 overflow-auto rounded border p-3 text-xs">
          {raw ? JSON.stringify(raw, null, 2) : "Cargando…"}
        </pre>
      </div>
    </section>
  );
}
