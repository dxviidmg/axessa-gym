"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CreditCard } from "lucide-react";

import type { PaymentMethod } from "@/lib/api/types";
import { FEATURES } from "@/lib/features";
import { useApi } from "../../use-api";
import RecoveryUnavailable from "../recovery-unavailable";

// Cambiar la tarjeta (APP-303, docs/18 §9). Se guarda en Stripe sin cobrar; el saldo vencido, si
// existe, se paga aparte con «Pagar ahora».
export default function CardFlow() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const api = useApi();
  const member = params.get("member");
  // El resultado del regreso de Stripe se lee una vez; luego se limpia la URL sin volver a montar.
  const [{ result, session }] = useState(() => ({ result: params.get("result"), session: params.get("session_id") }));
  const [saved, setSaved] = useState<PaymentMethod | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Una sola llamada a finish aunque el efecto se monte dos veces (modo estricto de React).
  const finishing = useRef<ReturnType<typeof api> | null>(null);

  useEffect(() => {
    if (!FEATURES.paymentRecovery || !member || !result) return;
    let active = true;
    (async () => {
      if (result === "success" && session) {
        finishing.current ??= api("/api/me/payment-method/finish/", { method: "POST", body: JSON.stringify({ session_id: session }) });
        const { res, body } = await finishing.current;
        if (!active) return;
        if (res.ok) setSaved(body);
        else setNotice(body?.message ?? "No pudimos guardar tu tarjeta. Seguimos usando la anterior.");
      } else if (result === "cancel") {
        setNotice("Cancelaste el cambio. Seguimos usando tu tarjeta anterior.");
      }
      window.history.replaceState(null, "", `/gimnasios/${id}/tarjeta?member=${member}`);
    })();
    return () => {
      active = false;
    };
  }, [api, id, member, result, session]);

  if (!FEATURES.paymentRecovery || !member) return <RecoveryUnavailable gymId={id} />;

  const start = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const { res, body } = await api("/api/me/payment-method/", { method: "POST", body: JSON.stringify({ member_id: Number(member) }) });
      if (res.ok && body?.url) {
        window.location.href = body.url;
        return;
      }
      setNotice(body?.message ?? "No pudimos abrir el cambio de tarjeta. Intenta de nuevo.");
    } catch {
      setNotice("No pudimos abrir el cambio de tarjeta. Intenta de nuevo.");
    }
    setBusy(false);
  };

  return (
    <>
      <Link href={`/gimnasios/${id}`} className="mb-[15px] inline-block min-h-12 py-[11px] font-bold underline">
        Volver a mi acceso
      </Link>
      <section className="grid gap-4" aria-labelledby="card-title">
        <h1 id="card-title" className="title">{saved ? "Tarjeta guardada" : "Cambiar mi tarjeta"}</h1>
        {saved ? (
          <>
            <p role="status" className="notice flex items-start gap-3">
              <CreditCard size={20} aria-hidden className="mt-0.5 shrink-0" />
              <span>
                {saved.brand} terminación {saved.last4}. {saved.message}
              </span>
            </p>
            <p className="text-neutral-200">Si tienes un saldo vencido, cambiar la tarjeta no lo paga: págalo para volver a entrar.</p>
            <Link href={`/gimnasios/${id}`} className="primary w-full">Volver a mi acceso</Link>
          </>
        ) : (
          <>
            {notice && <p role="alert" className="notice">{notice}</p>}
            <p className="text-neutral-200">
              Guardarás una tarjeta nueva en Stripe para tus próximos cobros. Ahora no se cobra nada. Si tienes un saldo vencido, págalo con «Pagar ahora».
            </p>
            <button type="button" className="primary w-full" disabled={busy} onClick={() => void start()}>
              {busy ? "Abriendo…" : "Continuar a Stripe"}
            </button>
            <Link href={`/gimnasios/${id}`} className="secondary w-full">Cancelar</Link>
          </>
        )}
      </section>
    </>
  );
}
