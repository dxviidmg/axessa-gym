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
  if (!gyms) return <p className="text-[#A3A3A3]">Cargando…</p>;
  if (gyms.length === 0) return <p>No hay gimnasios disponibles.</p>;

  return (
    <ul className="grid gap-[14px]">
      {gyms.map((gym) => {
        const from = gym.plans[0]?.monthly_price;
        return (
          <li key={gym.id} className="rounded-2xl bg-[#212121] p-[25px]">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-[1.75rem] font-medium">{gym.name}</h2>
              {gym.membership && (
                <span className="rounded-full border border-[#3A3A3A] px-3 py-1 text-xs text-[#CECECE]">
                  Socio
                </span>
              )}
            </div>
            {from && (
              <p className="mb-[18px] mt-1 text-[#A3A3A3]">
                Desde {mxn(from)} al mes
              </p>
            )}
            <button
              type="button"
              onClick={() => router.push(`/dashboard/gyms/${gym.id}`)}
              className="min-h-12 w-full rounded-lg border border-white bg-white px-[14px] py-[11px] font-bold text-black focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Entrar
            </button>
          </li>
        );
      })}
    </ul>
  );
}
