"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { API_BASE } from "@/lib/api-base";

type Me = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  user_type: string;
};

export default function Me() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;

    (async () => {
      try {
        const token = await getToken();
        const res = await fetch(`${API_BASE}/api/me/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
        const data: Me = await res.json();
        if (!cancelled) setMe(data);
      } catch (err) {
        if (!cancelled) setError(String(err));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, getToken]);

  if (error) return <p className="mt-4 text-sm text-red-600 break-words">{error}</p>;
  if (!me) return <p className="mt-4 text-sm">Cargando…</p>;

  return (
    <pre className="mt-4 rounded border p-3 text-sm">
      {JSON.stringify(me, null, 2)}
    </pre>
  );
}
