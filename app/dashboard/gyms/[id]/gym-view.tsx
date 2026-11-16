"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

import Access from "../../access";
import { type Gym, useApi } from "../../use-api";
import EnrollForm from "./enroll-form";

export default function GymView() {
  const { id } = useParams<{ id: string }>();
  const { isLoaded, isSignedIn } = useAuth();
  const api = useApi();
  const [gym, setGym] = useState<Gym | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { res, body } = await api(`/api/gyms/${id}/`);
      if (res.status === 404) throw new Error("not_found");
      if (!res.ok) throw new Error(String(res.status));
      setGym(body);
    } catch (err) {
      setError(
        err instanceof Error && err.message === "not_found"
          ? "Este gimnasio no existe."
          : "No pudimos cargar el gimnasio. Intenta de nuevo.",
      );
    }
  }, [api, id]);

  useEffect(() => {
    if (isLoaded && isSignedIn) void load();
  }, [isLoaded, isSignedIn, load]);

  return (
    <>
      <Link
        href="/dashboard"
        className="mb-[15px] inline-block min-h-12 py-[11px] font-bold underline"
      >
        Volver a gimnasios
      </Link>

      {error && <p role="status">{error}</p>}
      {!error && !gym && <p className="text-[#A3A3A3]">Cargando…</p>}

      {gym && (
        <>
          <h1 className="mb-[14px] font-display text-[clamp(2.4rem,9vw,3.65rem)] font-semibold leading-[1.05]">
            {gym.name}
          </h1>
          {gym.membership ? (
            <Access gymId={gym.id} />
          ) : (
            <>
              <p
                role="status"
                className="mb-6 rounded-r-lg border-l-[3px] border-[#CECECE] bg-[#212121] px-4 py-[14px]"
              >
                No tienes membresía en este gimnasio. Crea una para entrar.
              </p>
              <EnrollForm gym={gym} onDone={load} />
            </>
          )}
        </>
      )}
    </>
  );
}
