"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";

import Access from "../access";
import { type Gym, useApi } from "../use-api";
import EnrollForm from "./enroll-form";

export default function GymView() {
  const { id } = useParams<{ id: string }>();
  const { isLoaded, isSignedIn } = useAuth();
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const cardResult = searchParams.get("card");
  const [validationNotice, setValidationNotice] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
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
    if (!isLoaded || !isSignedIn) return;
    if (cardResult === "success" && sessionId) {
      // Regreso de Stripe: cobra y crea la membresia.
      (async () => {
        const { res, body } = await api(`/api/gyms/${id}/enroll/finish/`, {
          method: "POST",
          body: JSON.stringify({ session_id: sessionId }),
        });
        if (res.ok) {
          setGym(body);
          if (body.membership?.verification_status === "pending") {
            setValidationNotice(true);
            setNotice(
              "Tu pago se recibió. Falta completar tu validación en mostrador. Lleva tu INE, pasaporte u otra identificación oficial; el personal revisará tus datos y tomará tu fotografía antes de habilitar el acceso.",
            );
          }
        } else {
          setNotice(body?.detail ?? "No pudimos completar el pago. No se creó tu membresía.");
          await load();
        }
        router.replace(`/gimnasios/${id}`);
      })();
      return;
    }
    if (cardResult === "cancel") {
      setNotice("No guardaste tu tarjeta, así que no se creó tu membresía.");
      router.replace(`/gimnasios/${id}`);
    }
    void load();
  }, [isLoaded, isSignedIn, load, api, id, cardResult, sessionId, router]);

  return (
    <>
      <Link
        href="/gimnasios"
        className="mb-[15px] inline-block min-h-12 py-[11px] font-bold underline"
      >
        Volver a gimnasios
      </Link>

      {error && <p role="status">{error}</p>}
      {!error && !gym && <p className="text-neutral-400">Cargando…</p>}

      {gym && (
        <>
          <h1 className="mb-[14px] title">
            {gym.name}
          </h1>
          {notice && (
            <p
              role="status"
              className={validationNotice ? "validation-required rounded-2xl p-5 mb-6" : "notice mb-6"}
            >
              {notice}
            </p>
          )}
          {gym.membership ? (
            <Access gymId={gym.id} />
          ) : (
            <>
              <p
                role="status"
                className="notice mb-6"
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
