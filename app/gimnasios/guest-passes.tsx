"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { GuestPasses as Passes, GuestPass } from "@/lib/api/types";
import { canShowGuestQr, guestStatus } from "@/lib/guest-access";
import { useApi } from "./use-api";

// Pases de invitado del socio. El estado lo comparte la tarjeta de acceso, que es la única que
// muestra códigos QR (uno a la vez, con selector Tú / invitado). Aquí solo se reservan pases y se
// ve su estado; no hay botón de QR.

export type GuestState = {
  data: Passes | null;
  error: string;
  refresh: () => Promise<void>;
  setData: (data: Passes) => void;
};

export function useGuestPasses(memberId: number): GuestState {
  const api = useApi();
  const [data, setData] = useState<Passes | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const { res, body } = await api(`/api/me/guest-passes/?member_id=${memberId}`);
    if (!res.ok || !body || !Array.isArray(body.passes)) throw new Error("No pudimos consultar tus invitaciones.");
    return body as Passes;
  }, [api, memberId]);
  useEffect(() => {
    let active = true;
    const apply = () =>
      load()
        .then((d) => {
          if (active) {
            setData(d);
            setError("");
          }
        })
        .catch(() => active && setError("Las invitaciones no están disponibles en este momento."));
    void apply();
    const interval = setInterval(() => void apply(), 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [load]);
  const refresh = useCallback(async () => {
    setData(await load());
    setError("");
  }, [load]);
  return { data, error, refresh, setData };
}

export default function GuestPasses({ memberId, state }: { memberId: number; state: GuestState }) {
  const api = useApi();
  const { data, error: loadError, refresh, setData } = state;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState(false);
  const idempotency = useRef<string | null>(null);

  async function update() {
    setBusy(true);
    setError("");
    try {
      await refresh();
    } catch {
      setError("No pudimos actualizar. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  async function reserve() {
    if (busy) return;
    setBusy(true);
    setError("");
    idempotency.current ??= crypto.randomUUID();
    try {
      const { res, body } = await api(`/api/me/guest-passes/?member_id=${memberId}`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotency.current },
        body: JSON.stringify({ name: name.trim(), email: email.trim() }),
      });
      if (!res.ok || !body?.passes) throw new Error(body?.message ?? "No pudimos reservar. Puedes reintentar sin duplicar la invitación.");
      setData(body);
      setOpen(false);
      setName("");
      setEmail("");
      idempotency.current = null;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const shownError = error || loadError;
  return (
    <section className="card my-5 grid gap-4" aria-label="Mis invitados">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl">Mis invitados</h2>
        <button type="button" className="quiet" disabled={busy} onClick={update}>
          Actualizar estado
        </button>
      </div>
      {shownError && <p role="alert" className="error">{shownError}</p>}
      {!data && !shownError && <p role="status">Consultando invitaciones…</p>}
      {data && (
        <>
          <p className="caption">{data.reason}</p>
          {data.can_invite && !open && (
            <button className="secondary" onClick={() => setOpen(true)}>
              Invitar a alguien · {data.remaining_invitations} disponibles
            </button>
          )}
          {open && (
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void reserve();
              }}
            >
              <label className="label">
                Nombre del invitado
                <input className="input mt-2" required value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="label">
                Correo del invitado
                <input className="input mt-2" type="email" required value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <p className="caption">Reservaremos un pase. Tu invitado debe completar su registro y validarse en recepción antes de mostrar su QR.</p>
              <div className="flex flex-wrap gap-3">
                <button className="primary" disabled={busy}>
                  {busy ? "Reservando…" : "Reservar invitación"}
                </button>
                <button type="button" className="quiet" disabled={busy} onClick={() => setOpen(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {!data.passes.length && <p className="muted">Aún no tienes invitaciones reservadas.</p>}
          {data.passes.map((pass) => (
            <GuestCard key={`${pass.id}:${pass.state}`} pass={pass} />
          ))}
        </>
      )}
    </section>
  );
}

function GuestCard({ pass }: { pass: GuestPass }) {
  return (
    <article className="panel grid gap-3">
      <h3 className="font-bold">Invitado · {pass.name}</h3>
      <p className="badge w-fit">{guestStatus[pass.state]}</p>
      {pass.expires_at && <p className="caption">Vence: {new Date(pass.expires_at).toLocaleString("es-MX")}</p>}
      {["pending_registration", "pending_verification"].includes(pass.state) && (
        <p>Tu invitado debe completar su registro y validarse en recepción. Su pase sigue reservado aunque uses tu último acceso.</p>
      )}
      {canShowGuestQr(pass) && <p className="text-sm text-neutral-300">Su código está en tu tarjeta de acceso. Usa el pase del invitado, no tus accesos.</p>}
    </article>
  );
}
