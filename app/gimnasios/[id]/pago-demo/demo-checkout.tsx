"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import type { PendingCharges } from "@/lib/api/types";
import { useAppSession } from "../../../session-context";
import { type Gym, mxn, useApi } from "../../use-api";

// Pago simulado de la demo local (docs/14 §13). Sustituye a Stripe Checkout solo en la demo: no
// imita a Stripe, no pide tarjeta y no cobra. Regresa a la app con el mismo resultado que Stripe.
// Tres flujos: inscripción, pago del saldo pendiente (APP-304) y cambio de tarjeta (APP-303).
type Flow = "enroll" | "pay" | "card";

const COPY: Record<Flow, { eyebrow: string; title: string; production: string; ok: string; fail: string; cancel: string }> = {
  enroll: {
    eyebrow: "Inscripción · Pago simulado",
    title: "Pago de demostración",
    production: "En producción aquí guardarías tu tarjeta en Stripe y se haría el cobro de hoy.",
    ok: "Simular pago aprobado",
    fail: "Simular cobro rechazado",
    cancel: "Simular que cancelo el pago",
  },
  pay: {
    eyebrow: "Saldo pendiente · Pago simulado",
    title: "Pago de demostración",
    production: "En producción aquí pagarías tu saldo en Stripe.",
    ok: "Simular pago aprobado",
    fail: "Simular cobro rechazado",
    cancel: "Simular que cancelo el pago",
  },
  card: {
    eyebrow: "Tarjeta · Simulación",
    title: "Tarjeta de demostración",
    production: "En producción aquí guardarías tu tarjeta nueva en Stripe. No se hace ningún cobro.",
    ok: "Simular tarjeta guardada",
    fail: "Simular tarjeta rechazada",
    cancel: "Simular que cancelo",
  },
};

export default function DemoCheckout() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { mode } = useAppSession();
  const api = useApi();
  const session = params.get("session_id") ?? "";
  const member = params.get("member");
  const flow: Flow = params.get("flow") === "pay" ? "pay" : params.get("flow") === "card" ? "card" : "enroll";
  const copy = COPY[flow];
  const [gym, setGym] = useState<Gym | null>(null);
  const [pending, setPending] = useState<PendingCharges | null>(null);
  const planId = Number(session.match(/^demo_(\d+)_/)?.[1]);
  const plan = gym?.plans.find((p) => p.id === planId);

  useEffect(() => {
    if (mode !== "demo") return;
    void api(`/api/gyms/${id}/`).then(({ res, body }) => res.ok && setGym(body));
    if (flow === "pay" && member) void api(`/api/me/memberships/${member}/pending-charges/`).then(({ res, body }) => res.ok && setPending(body));
  }, [api, id, mode, flow, member]);

  if (mode !== "demo" || !session.startsWith("demo_"))
    return (
      <div className="grid gap-4">
        <p role="alert" className="notice">Esta pantalla solo existe en la demo local.</p>
        <Link href={`/gimnasios/${id}`} className="secondary w-full">Volver al gimnasio</Link>
      </div>
    );

  // Regreso igual que desde Stripe: cada flujo vuelve a su pantalla con el resultado.
  const back = (result: "success" | "declined" | "cancel") => {
    const sid = encodeURIComponent(result === "declined" ? `${session}_rechazada` : session);
    if (flow === "enroll") return router.replace(`/gimnasios/${id}?${result === "cancel" ? "card=cancel" : `card=success&session_id=${sid}`}`);
    const page = flow === "pay" ? "pagar" : "tarjeta";
    router.replace(`/gimnasios/${id}/${page}?member=${member}&result=${result === "cancel" ? "cancel" : "success"}&session_id=${sid}`);
  };

  return (
    <section className="grid gap-5" aria-labelledby="demo-pay-title">
      <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">{copy.eyebrow}</p>
      <h1 id="demo-pay-title" className="title">{copy.title}</h1>
      <p role="note" className="notice">
        <strong>Esto no es Stripe.</strong> {copy.production} En la demo no se pide tarjeta ni se cobra: elige qué resultado quieres probar.
      </p>
      {flow !== "card" && (
        <div className="card">
          <p className="text-sm text-neutral-300">{gym?.name ?? "Cargando gimnasio…"}</p>
          {flow === "enroll" && plan && gym && (
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-2 text-neutral-200">
              <dt>Inscripción</dt>
              <dd>{mxn(gym.enrollment_fee)}</dd>
              <dt>Primer mes · {plan.name}</dt>
              <dd>{mxn(plan.monthly_price)}</dd>
              <dt className="font-bold text-white">Total hoy</dt>
              <dd className="font-bold text-white">{mxn(Number(gym.enrollment_fee) + Number(plan.monthly_price))}</dd>
            </dl>
          )}
          {flow === "pay" && pending && (
            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-2 text-neutral-200">
              {pending.lines.map((line) => (
                <div key={line.label} className="contents">
                  <dt>{line.label}</dt>
                  <dd>{mxn(line.amount)}</dd>
                </div>
              ))}
              <dt className="font-bold text-white">Total</dt>
              <dd className="font-bold text-white">{mxn(pending.total)}</dd>
            </dl>
          )}
        </div>
      )}
      <div className="grid gap-3">
        <button type="button" className="primary w-full" onClick={() => back("success")}>{copy.ok}</button>
        <button type="button" className="secondary w-full" onClick={() => back("declined")}>{copy.fail}</button>
        <button type="button" className="secondary w-full" onClick={() => back("cancel")}>{copy.cancel}</button>
      </div>
    </section>
  );
}
