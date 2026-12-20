"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAppSession } from "../../session-context";

import Access from "../access";
import { type Gym, homeGym, useApi } from "../use-api";
import EnrollForm, { clearEnrollDraft } from "./enroll-form";

export default function GymView() {
  const { id } = useParams<{ id: string }>();
  const { ready } = useAppSession();
  const api = useApi();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const cardResult = searchParams.get("card");
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentProblem, setPaymentProblem] = useState(false);
  const [gym, setGym] = useState<Gym | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Si este es el único gimnasio posible del socio no se ofrece «Volver a gimnasios»: no hay
  // otro que elegir. Mientras se consulta, tampoco se muestra (evita que aparezca y desaparezca).
  const [home, setHome] = useState<number | null | undefined>(undefined);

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
    if (!ready) return;
    let active = true;
    api("/api/gyms/")
      .then(({ res, body }) => active && setHome(res.ok && Array.isArray(body) ? homeGym(body as Gym[]) : null))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ready, api]);

  useEffect(() => {
    if (!ready) return;
    if (cardResult === "success" && sessionId) {
      // Regreso de Stripe: cobra y crea la membresia.
      (async () => {
        const { res, body } = await api(`/api/gyms/${id}/enroll/finish/`, {
          method: "POST",
          body: JSON.stringify({ session_id: sessionId }),
        });
        if (res.ok) {
          clearEnrollDraft(Number(id));
          setGym(body);
          if (body.membership?.verification_status === "pending") {
            // Solo confirma el pago: los pasos de la validación los muestra la tarjeta de acceso,
            // para no repetir el mismo aviso dos veces en la pantalla.
            setNotice("Pago recibido. Tu membresía quedó creada; solo falta tu validación en mostrador.");
          }
        } else {
          setNotice(body?.message ?? "No pudimos completar el pago. No se creó tu membresía.");
          setPaymentProblem(true);
          await load();
        }
        router.replace(`/gimnasios/${id}`);
      })();
      return;
    }
    if (cardResult === "cancel") {
      setNotice("Cancelaste el pago, así que no se creó tu membresía. Tus datos siguen aquí.");
      setPaymentProblem(true);
      router.replace(`/gimnasios/${id}`);
    }
    void load();
  }, [ready, load, api, id, cardResult, sessionId, router]);

  return (
    <>
      {home !== undefined && home !== Number(id) && (
        <Link
          href="/gimnasios"
          className="mb-[15px] inline-block min-h-12 py-[11px] font-bold underline"
        >
          Volver a gimnasios
        </Link>
      )}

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
              className="notice mb-6"
            >
              {notice}
            </p>
          )}
          {gym.setup_state === "draft" ? (
            <p role="status" className="notice mb-6">
              Este gimnasio se está preparando. Todavía no puedes inscribirte, comprar, reservar ni entrar. Vuelve pronto.
            </p>
          ) : gym.membership?.subscription ? (
            <Access gymId={gym.id} />
          ) : (
            <>
              {/* Sin membresía vigente (nuevo, alta en mostrador sin terminar o membresía terminada). */}
              {!paymentProblem && (
                <p role="status" className="notice mb-6">
                  {gym.membership?.suggested_plan_id
                    ? "En recepción iniciaron tu inscripción. Revisa tu plan, acepta los documentos y registra tu tarjeta para terminar."
                    : gym.membership
                      ? "No tienes una membresía vigente en este gimnasio. Elige un plan para inscribirte de nuevo."
                      : "No tienes membresía en este gimnasio. Elige un plan para inscribirte."}
                </p>
              )}
              <EnrollForm gym={gym} onDone={load} paymentProblem={paymentProblem} />
            </>
          )}
        </>
      )}
    </>
  );
}
