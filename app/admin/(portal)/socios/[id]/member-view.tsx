"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

import { canCapture, canReject, canViewIdDocuments } from "@/lib/staff";
import ProtectedImage from "../../../protected-image";
import {
  DOC_LABEL,
  REJECTION_REASONS,
  type StaffMember,
  dateMx,
  useStaffApi,
} from "../../../staff-api";
import { directoryHref, useMemberBranch } from "../../branches";
import { useStaff } from "../../shell";

export default function MemberView({ id }: { id: number }) {
  const { staff } = useStaff();
  const api = useStaffApi();
  const [member, setMember] = useState<StaffMember | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const gymId = useMemberBranch(member?.gym.id);

  useEffect(() => {
    api<StaffMember>(`staff/members/${id}/`)
      .then(({ res, body }) => {
        if (res.status === 404) return setError("No encontramos a este socio.");
        if (!res.ok || !body) throw new Error();
        setMember(body);
      })
      .catch(() => setError("No pudimos cargar la ficha. Intenta de nuevo."));
  }, [id, api]);

  async function reject() {
    if (!reason) return setRejectError("Elige un motivo.");
    setPending(true);
    setRejectError(null);
    try {
      const { res, body } = await api<StaffMember>(`staff/members/${id}/reject/`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      if (!res.ok || !body) throw new Error();
      setMember(body);
      setRejecting(false);
    } catch {
      setRejectError("No pudimos rechazar la identidad. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  if (error)
    return (
      <div className="grid max-w-3xl gap-4">
        <p role="alert" className="notice">
          {error}
        </p>
        <Link href={directoryHref(gymId)} className="quiet">
          Volver a Socios
        </Link>
      </div>
    );
  if (!member) return <p className="text-neutral-400">Cargando…</p>;

  const verified = member.verification_status === "verified";
  const rejected = member.verification_status === "rejected";
  const showIds = canViewIdDocuments(staff.role, verified);
  const visibleDocs = member.documents.filter((d) => d.kind === "photo" || showIds);
  const hiddenIds = member.documents.filter((d) => d.kind !== "photo" && !showIds);

  return (
    <div className="grid max-w-3xl gap-6">
      <Link href={directoryHref(gymId)} className="quiet w-fit">
        Volver a Socios{member ? ` de ${member.gym.name}` : ""}
      </Link>
      <div>
        <p className="eyebrow mb-2">B-{member.member_id} · {member.gym.name}</p>
        <h1 className="title">{member.name || member.email}</h1>
      </div>

      <section className="card grid gap-2" aria-labelledby="estado">
        <h2 id="estado" className="font-display text-[1.75rem] font-medium">
          {verified
            ? "Identidad validada"
            : rejected
              ? "Identidad rechazada"
              : "Primera visita pendiente"}
        </h2>
        {verified && member.verified_at ? (
          <p className="caption flex items-center gap-2">
            <CheckCircle2 size={16} aria-hidden /> Validado el {dateMx(member.verified_at)}
          </p>
        ) : (
          <>
            {rejected ? (
              <p className="caption flex items-center gap-2">
                <XCircle size={16} aria-hidden />
                {REJECTION_REASONS[member.rejection_reason] ?? member.rejection_reason}
                {member.rejected_at && ` · ${dateMx(member.rejected_at)}`}
              </p>
            ) : (
              <p className="caption flex items-center gap-2">
                <Clock size={16} aria-hidden /> Hasta validar, el socio no puede generar su QR.
              </p>
            )}
            {rejected && (
              <p className="caption">
                Sin cobros nuevos ni cancelación automática: si la persona real se presenta, vuelve a
                validarla.
              </p>
            )}
            {canCapture(staff.role) && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/admin/socios/${member.member_id}/validar`}
                  className={rejected && canReject(staff.role) ? "secondary" : "primary"}
                >
                  {rejected
                    ? "Validar de nuevo"
                    : member.documents.length
                      ? "Continuar validación"
                      : "Iniciar validación"}
                </Link>
                {!rejected && canReject(staff.role) && !rejecting && (
                  <button type="button" className="danger-outline" onClick={() => setRejecting(true)}>
                    Rechazar identidad
                  </button>
                )}
              </div>
            )}
            {rejecting && (
              <div className="mt-3 grid gap-3 border-t border-neutral-700 pt-4">
                <div className="grid gap-2">
                  <label htmlFor="reason" className="label">
                    Motivo del rechazo
                  </label>
                  <select
                    id="reason"
                    className="input"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    aria-describedby={rejectError ? "reject-error" : undefined}
                  >
                    <option value="">Elige un motivo</option>
                    {Object.entries(REJECTION_REASONS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {rejectError && (
                    <p id="reject-error" role="alert" className="error">
                      {rejectError}
                    </p>
                  )}
                </div>
                <p className="caption">
                  El socio no podrá entrar hasta que se valide de nuevo. Queda registrado en la
                  auditoría.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="danger" disabled={pending} onClick={() => void reject()}>
                    {pending ? "Rechazando…" : "Confirmar rechazo"}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={pending}
                    onClick={() => {
                      setRejecting(false);
                      setRejectError(null);
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="panel grid gap-3" aria-labelledby="datos">
        <h2 id="datos" className="eyebrow">
          Datos
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <Field label="Correo" value={member.email} />
          <Field label="Teléfono" value={member.phone || "Sin teléfono"} />
        </dl>
      </section>

      <section className="panel grid gap-4" aria-labelledby="docs">
        <h2 id="docs" className="eyebrow">
          Documentos
        </h2>
        {member.documents.length === 0 ? (
          <p className="caption">Aún no hay documentos capturados.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {visibleDocs.map((d) => (
              <li key={d.id} className="grid gap-2">
                <p className="text-sm font-bold">{DOC_LABEL[d.kind]}</p>
                <ProtectedImage
                  path={`staff/members/${member.member_id}/documents/${d.id}/file/`}
                  alt={DOC_LABEL[d.kind]}
                  shape={d.kind === "photo" ? "portrait" : "card"}
                />
                <p className="text-xs text-neutral-400">{dateMx(d.created_at)}</p>
              </li>
            ))}
          </ul>
        )}
        {hiddenIds.length > 0 && (
          <div className="grid gap-1">
            <p className="text-sm font-bold">Identificación</p>
            <p className="caption">
              {hiddenIds.map((d) => DOC_LABEL[d.kind]).join(" y ")} capturada el {dateMx(hiddenIds[0].created_at)}. Las
              imágenes solo las consultan gerencia y propiedad una vez validado el socio.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd className="caption break-words">{value}</dd>
    </div>
  );
}
