"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

import { type Gym, mxn, useApi } from "./use-api";

export default function GymList() {
  const { isLoaded, isSignedIn } = useAuth();
  const api = useApi();
  const router = useRouter();
  const [gyms, setGyms] = useState<Gym[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    (async () => {
      try {
        const { res, body } = await api("/api/gyms/");
        if (!res.ok) throw new Error(String(res.status));
        setGyms(body);
      } catch {
        setError("No pudimos cargar los gimnasios. Intenta de nuevo.");
      }
    })();
  }, [isLoaded, isSignedIn, api]);

  if (error) return <p role="status">{error}</p>;
  if (!gyms) return <p className="text-neutral-400">Cargando…</p>;
  if (gyms.length === 0) return <p>No hay gimnasios disponibles.</p>;

  return (
    <ul className="grid gap-[14px]">
      {gyms.map((gym) => {
        const from = gym.plans[0]?.monthly_price;
        return (
          <li key={gym.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-[1.75rem] font-medium">{gym.name}</h2>
              {gym.membership && (
                <span className="rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300">
                  {gym.membership.verification_status === "pending" ? "Por validar" : "Socio"}
                </span>
              )}
            </div>
            {from && (
              <p className="mb-[18px] mt-1 text-neutral-400">
                Desde {mxn(from)} al mes
              </p>
            )}
            <button
              type="button"
              onClick={() => router.push(`/gimnasios/${gym.id}`)}
              className="primary w-full"
            >
              Entrar
            </button>
          </li>
        );
      })}
    </ul>
  );
}
