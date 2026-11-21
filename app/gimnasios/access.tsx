"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { QRCodeSVG } from "qrcode.react";

import { type Membership, useApi } from "./use-api";

type Qr = { memberId: number; token: string; expiresAt: number };

const PRIMARY =
  "primary w-full";
const QUIET =
  "min-h-12 px-0 py-[11px] font-bold underline focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white";

const format = (seconds: number) => `00:${String(seconds).padStart(2, "0")}`;

export default function Access({ gymId }: { gymId?: number }) {
  const { isLoaded, isSignedIn } = useAuth();
  const api = useApi();
  const [memberships, setMemberships] = useState<Membership[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qr, setQr] = useState<Qr | null>(null);
  const [expired, setExpired] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    try {
      const { res, body } = await api("/api/me/memberships/");
      if (!res.ok) throw new Error(`${res.status}`);
      setMemberships(
        gymId === undefined
          ? body
          : (body as Membership[]).filter((m) => m.gym.id === gymId),
      );
    } catch {
      setError("No pudimos consultar tu acceso. Intenta de nuevo.");
    }
  }, [api, gymId]);

  useEffect(() => {
    if (isLoaded && isSignedIn) void load();
  }, [isLoaded, isSignedIn, load]);

  useEffect(() => {
    if (!qr) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [qr]);

  const secondsLeft = qr ? Math.max(0, Math.ceil((qr.expiresAt - now) / 1000)) : 0;

  useEffect(() => {
    if (qr && secondsLeft === 0) {
      setQr(null);
      setExpired(true);
    }
  }, [qr, secondsLeft]);

  const requestQr = async (memberId: number) => {
    setPending(true);
    setError(null);
    try {
      const { res, body } = await api("/api/access/qr/", {
        method: "POST",
        body: JSON.stringify({ member_id: memberId }),
      });
      if (res.status === 403) {
        await load();
        setExpired(false);
        return;
      }
      if (!res.ok) throw new Error(`${res.status}`);
      setNow(Date.now());
      setExpired(false);
      setQr({
        memberId,
        token: body.token,
        expiresAt: Date.now() + body.expires_in * 1000,
      });
    } catch {
      setError("No pudimos generar tu código. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  };

  const back = () => {
    setQr(null);
    setExpired(false);
  };

  if (error && !qr)
    return (
      <p role="status" className="notice">
        {error}
      </p>
    );

  if (qr)
    return (
      <div className="text-center" role="status">
        <button type="button" onClick={back} className={`${QUIET} mb-[15px] block`}>
          Volver a Mi acceso
        </button>
        <h2 className="title">
          Tu código de acceso
        </h2>
        <p className="my-[14px]">Coloca la pantalla frente al lector.</p>
        <div className="mx-auto mb-3 mt-5 aspect-square w-[min(100%,224px)] qr">
          <QRCodeSVG
            value={qr.token}
            level="L"
            bgColor="#FFFFFF"
            fgColor="#000000"
            className="h-full w-full"
            role="img"
            aria-label="Código QR de acceso"
          />
        </div>
        <p className="text-[1.45rem] font-bold tabular-nums">{format(secondsLeft)}</p>
        <p>{secondsLeft <= 5 ? "Tu código está por vencer" : "Código listo"}</p>
      </div>
    );

  if (expired)
    return (
      <div>
        <h2 className="title">
          Tu código venció
        </h2>
        <p className="my-[14px]">Solicita otro código para presentarlo al lector.</p>
        <div className="grid gap-[9px]">
          <MembershipActions memberships={memberships} pending={pending} onQr={requestQr} />
          <button type="button" onClick={back} className={QUIET}>
            Volver a Mi acceso
          </button>
        </div>
      </div>
    );

  if (!memberships) return <p className="text-neutral-400">Cargando…</p>;

  if (memberships.length === 0)
    return (
      <div className="my-[26px] card">
        <h2 className="mb-2 font-display text-[1.75rem] font-medium">Aún no tienes membresía</h2>
        <p className="text-neutral-300">Acude a recepción para dar de alta tu membresía.</p>
      </div>
    );

  return (
    <div>
      {memberships.map((m) => (
        <section key={m.member_id}>
          <div className={`mb-[14px] mt-[26px] card ${m.access.reason === "pending_validation" ? "validation-required" : ""}`} role={m.access.reason === "pending_validation" ? "status" : undefined}>
            <p className="mb-1 text-sm text-neutral-400">{m.gym.name}</p>
            <h2 className="mb-2 font-display text-[1.75rem] font-medium">
              {m.access.allowed ? "Puedes entrar" : titleFor(m)}
            </h2>
            <p className="mb-[18px] leading-[1.55] text-neutral-300">{m.access.reason === "pending_validation" ? "Para activar tu acceso, completa el proceso de validación en el mostrador de tu sucursal." : m.access.message}</p>
            {m.access.reason === "pending_validation" && (
              <ul className="mb-[18px] list-disc space-y-1 pl-5 text-sm text-neutral-300">
                <li>Lleva tu INE, pasaporte u otra identificación oficial.</li>
                <li>El personal validará tus datos.</li>
                <li>Te tomarán una fotografía.</li>
                <li>Tu código de acceso permanecerá bloqueado hasta completar la validación.</li>
              </ul>
            )}
            {m.access.allowed && (
              <button
                type="button"
                className={PRIMARY}
                disabled={pending}
                onClick={() => void requestQr(m.member_id)}
              >
                Mostrar mi QR
              </button>
            )}
          </div>
          <p className="mb-3 text-[0.82rem] text-neutral-400">
            {m.access.allowed
              ? m.subscription
                ? `Membresía activa · ${m.subscription.plan}`
                : "Pase vigente"
              : m.access.reason === "pending_validation"
                ? "Acceso bloqueado · Validación presencial pendiente"
                : "Acceso no disponible"}
          </p>
        </section>
      ))}
    </div>
  );
}

function titleFor(m: Membership) {
  switch (m.access.reason) {
    case "overdue":
    case "maintenance_unpaid":
      return "Tu membresía venció";
    case "outside_hours":
      return "Gimnasio cerrado";
    case "pending_validation":
      return "Completa tu validación en mostrador";
    case "pending_card":
      return "Falta tu tarjeta";
    default:
      return "Acceso no disponible";
  }
}

function MembershipActions({
  memberships,
  pending,
  onQr,
}: {
  memberships: Membership[] | null;
  pending: boolean;
  onQr: (memberId: number) => void;
}) {
  return (
    <>
      {(memberships ?? [])
        .filter((m) => m.access.allowed)
        .map((m) => (
          <button
            key={m.member_id}
            type="button"
            className={PRIMARY}
            disabled={pending}
            onClick={() => onQr(m.member_id)}
          >
            Solicitar otro código
          </button>
        ))}
    </>
  );
}
