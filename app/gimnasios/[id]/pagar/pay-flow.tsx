"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { PendingCharges } from "@/lib/api/types";
import { FEATURES } from "@/lib/features";
import { mxn, useApi } from "../../use-api";
import RecoveryUnavailable from "../recovery-unavailable";

// Pagar el saldo que bloquea el acceso o reconectarse (APP-304, docs/18 §9). El servidor decide
// conceptos y montos; el cobro ocurre en Stripe y al volver se aplica con pay/finish.

const TITLE: Record<PendingCharges["kind"], string> = {
  overdue: "Pagar saldo pendiente",
  maintenance: "Pagar mantenimiento",
  reconnection: "Reconectar mi membresía",
};

const longDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
};

export default function PayFlow() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const api = useApi();
  const member = params.get("member");
  // El resultado del regreso de Stripe se lee una vez; luego se limpia la URL sin volver a montar.
  const [{ result, session }] = useState(() => ({ result: params.get("result"), session: params.get("session_id") }));
  const [pending, setPending] = useState<PendingCharges | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error" | "paid" | "nothing">("loading");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Una sola llamada a finish aunque el efecto se monte dos veces (modo estricto de React).
  const finishing = useRef<ReturnType<typeof api> | null>(null);

  const fetchPending = useCallback(async () => {
    const { res, body } = await api(`/api/me/memberships/${member}/pending-charges/`);
    if (res.status === 409) return "nothing" as const;
    return res.ok && body?.lines ? (body as PendingCharges) : null;
  }, [api, member]);

  const apply = (value: PendingCharges | "nothing" | null) => {
    if (value === "nothing") return setState("nothing");
    setPending(value);
    setState(value ? "ready" : "error");
  };

  useEffect(() => {
    if (!FEATURES.paymentRecovery || !member) return;
    let active = true;
    (async () => {
      // Regreso de Stripe: aplicar el pago una sola vez.
      if (result === "success" && session) {
        finishing.current ??= api(`/api/me/memberships/${member}/pay/finish/`, { method: "POST", body: JSON.stringify({ session_id: session }) });
        const { res, body } = await finishing.current;
        window.history.replaceState(null, "", `/gimnasios/${id}/pagar?member=${member}`);
        if (!active) return;
        if (res.ok) return setState("paid");
        setNotice(body?.message ?? "No pudimos completar el pago. Tu saldo sigue pendiente.");
      } else if (result === "cancel") {
        setNotice("Cancelaste el pago. Tu saldo sigue pendiente.");
        window.history.replaceState(null, "", `/gimnasios/${id}/pagar?member=${member}`);
      }
      const value = await fetchPending();
      if (active) apply(value);
    })();
    return () => {
      active = false;
    };
  }, [api, fetchPending, id, member, result, session]);

  if (!FEATURES.paymentRecovery || !member) return <RecoveryUnavailable gymId={id} />;

  const pay = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const { res, body } = await api(`/api/me/memberships/${member}/pay/`, { method: "POST", body: "{}" });
      if (res.ok && body?.url) {
        window.location.href = body.url;
        return;
      }
      setNotice(body?.message ?? "No pudimos iniciar el pago. Intenta de nuevo.");
    } catch {
      setNotice("No pudimos iniciar el pago. Intenta de nuevo.");
    }
    setBusy(false);
  };

  return (
    <>
      <Link href={`/gimnasios/${id}`} className="mb-[15px] inline-block min-h-12 py-[11px] font-bold underline">
        Volver a mi acceso
      </Link>

      {state === "paid" ? (
        <section className="grid gap-4" aria-labelledby="paid-title">
          <h1 id="paid-title" className="title">Pago recibido</h1>
          <p role="status" className="notice">Tu membresía está al corriente y ya puedes entrar. Te enviaremos el recibo por correo.</p>
          <Link href={`/gimnasios/${id}`} className="primary w-full">Ver mi acceso</Link>
        </section>
      ) : (
        <section className="grid gap-4" aria-labelledby="pay-title">
          <h1 id="pay-title" className="title">{pending ? TITLE[pending.kind] : "Pagar saldo pendiente"}</h1>
          {notice && <p role="alert" className="notice">{notice}</p>}
          {state === "loading" && <p className="text-neutral-300" role="status">Consultando tu saldo…</p>}
          {state === "error" && (
            <div role="alert" className="grid gap-3">
              <p>No pudimos consultar tu saldo.</p>
              <button type="button" className="secondary w-full" onClick={() => { setState("loading"); void fetchPending().then(apply); }}>Reintentar</button>
            </div>
          )}
          {state === "nothing" && <p role="status" className="notice">No tienes saldo pendiente.</p>}
          {state === "ready" && pending && (
            <>
              <div className="card">
                <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
                  {pending.lines.map((line) => (
                    <div key={line.label} className="contents">
                      <dt>
                        {line.label}
                        {line.note && <span className="block text-sm text-neutral-300">{line.note}</span>}
                      </dt>
                      <dd className="text-right">{mxn(line.amount)}</dd>
                    </div>
                  ))}
                  <dt className="border-t border-neutral-700 pt-2 text-lg font-bold">Total</dt>
                  <dd className="border-t border-neutral-700 pt-2 text-right text-lg font-bold">{mxn(pending.total)}</dd>
                </dl>
                {pending.reconnection_deadline && (
                  <p className="mt-3 text-sm text-neutral-300">Puedes reconectarte hasta el {longDate(pending.reconnection_deadline)}. Después necesitarás una inscripción nueva.</p>
                )}
              </div>
              <p className="text-neutral-200">{pending.reason}</p>
              {pending.can_pay && (
                <button type="button" className="primary w-full" disabled={busy} onClick={() => void pay()}>
                  {busy ? "Preparando pago…" : `Pagar ${mxn(pending.total)}`}
                </button>
              )}
              <Link href={`/gimnasios/${id}/tarjeta?member=${member}`} className="secondary w-full">Cambiar mi tarjeta</Link>
            </>
          )}
        </section>
      )}
    </>
  );
}
