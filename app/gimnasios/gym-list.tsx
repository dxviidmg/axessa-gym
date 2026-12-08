"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppSession } from "../session-context";

import { type Gym, homeGym, mxn, useApi } from "./use-api";

export default function GymList() {
  const { ready } = useAppSession();
  const api = useApi();
  const router = useRouter();
  const [gyms, setGyms] = useState<Gym[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        const { res, body } = await api("/api/gyms/");
        if (!res.ok) throw new Error(String(res.status));
        // Con un solo gimnasio posible no hay nada que elegir: se entra directo.
        const home = homeGym(body as Gym[]);
        if (home !== null) return router.replace(`/gimnasios/${home}`);
        setGyms(body);
      } catch {
        setError("No pudimos cargar los gimnasios. Intenta de nuevo.");
      }
    })();
  }, [ready, api, router]);

  if (error) return <p role="status">{error}</p>;
  if (!gyms) return <p className="text-neutral-400">Cargando…</p>;
  if (gyms.length === 0) return <p>No hay gimnasios disponibles.</p>;

  return (
    <>
    <h1 className="mb-[14px] title">Gimnasios</h1>
    <p className="mb-6 text-neutral-400">Elige un gimnasio para entrar.</p>
    <ul className="grid gap-[14px]">
      {gyms.map((gym) => {
        // El precio más bajo y a qué plan corresponde (docs/18 GP-UX-05).
        const cheapest = [...gym.plans].sort((a, b) => Number(a.monthly_price) - Number(b.monthly_price))[0];
        const draft = gym.setup_state === "draft";
        // La etiqueta anticipa el destino (GP-UX-04).
        const action = draft ? "Ver información" : gym.membership ? "Ver mi acceso" : "Ver planes";
        return (
          <li key={gym.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-[1.75rem] font-medium">{gym.name}</h2>
              {gym.setup_state === "draft" ? (
                <span className="rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300">Próximamente</span>
              ) : gym.membership && (
                <span className="rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300">
                  {gym.membership.verification_status === "pending" ? "Por validar" : "Socio"}
                </span>
              )}
            </div>
            {cheapest && !draft ? (
              <p className="mb-[18px] mt-1 text-neutral-300">
                Desde {mxn(cheapest.monthly_price)} al mes
                {gym.plans.length > 1 && <span className="block text-sm">Plan {cheapest.name} · {gym.plans.length} planes disponibles</span>}
              </p>
            ) : (
              <p className="mb-[18px] mt-1 text-neutral-300">{draft ? "Aún no abre inscripciones." : "Sin planes a la venta por ahora."}</p>
            )}
            <button
              type="button"
              onClick={() => router.push(`/gimnasios/${gym.id}`)}
              className={draft ? "secondary w-full" : "primary w-full"}
            >
              {action}
            </button>
          </li>
        );
      })}
    </ul>
    </>
  );
}
