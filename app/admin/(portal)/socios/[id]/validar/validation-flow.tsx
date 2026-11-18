"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { canCapture } from "@/lib/staff";
import ProtectedImage from "../../../../protected-image";
import { DOC_LABEL, type DocKind, type StaffMember, useStaffApi } from "../../../../staff-api";
import { useStaff } from "../../../shell";
import Capture from "./capture";

type IdKind = "ine" | "passport";

// El avance sale del servidor (documentos ya guardados), asi se puede retomar la validacion.
function nextKind(member: StaffMember, idKind: IdKind): DocKind | null {
  const has = (k: DocKind) => member.documents.some((d) => d.kind === k);
  if (idKind === "ine") {
    if (!has("ine_front")) return "ine_front";
    if (!has("ine_back")) return "ine_back";
  } else if (!has("passport")) return "passport";
  return has("photo") ? null : "photo";
}

const COPY: Record<DocKind, { title: string; hint: string }> = {
  ine_front: {
    title: "INE, frente",
    hint: "Pide la INE original. Coloca el frente dentro del marco.",
  },
  ine_back: { title: "INE, reverso", hint: "Voltea la INE y coloca el reverso dentro del marco." },
  passport: {
    title: "Pasaporte",
    hint: "Abre la página con la fotografía y colócala dentro del marco.",
  },
  photo: {
    title: "Fotografía del socio",
    hint: "Centra el rostro, de frente y sin lentes oscuros ni gorra.",
  },
};

export default function ValidationFlow({ id }: { id: number }) {
  const { staff } = useStaff();
  const api = useStaffApi();
  const [member, setMember] = useState<StaffMember | null>(null);
  const [idKind, setIdKind] = useState<IdKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    api<StaffMember>(`staff/members/${id}/`)
      .then(({ res, body }) => {
        if (res.status === 404) return setLoadError("No encontramos a este socio.");
        if (!res.ok || !body) throw new Error();
        setMember(body);
        // Si ya hay pasaporte, se retoma por pasaporte.
        setIdKind(body.documents.some((d) => d.kind === "passport") ? "passport" : null);
        if (body.documents.some((d) => d.kind.startsWith("ine"))) setIdKind("ine");
      })
      .catch(() => setLoadError("No pudimos cargar al socio. Intenta de nuevo."));
  }, [id, api]);

  if (loadError)
    return (
      <div className="grid max-w-xl gap-4">
        <p role="alert" className="notice">
          {loadError}
        </p>
        <Link href="/admin/socios" className="quiet">
          Volver a Socios
        </Link>
      </div>
    );
  if (!member) return <p className="text-neutral-400">Cargando…</p>;
  if (!canCapture(staff.role))
    return <p className="notice">Tu rol no captura documentos de identidad.</p>;

  const back = `/admin/socios/${member.member_id}`;

  if (member.verification_status === "verified")
    return (
      <div className="grid max-w-xl gap-4">
        <h1 className="title">Identidad validada</h1>
        <p className="notice">
          {member.name} ya fue validado. Su QR de acceso ya está disponible.
        </p>
        <Link href={back} className="primary w-fit">
          Ver ficha
        </Link>
      </div>
    );

  async function upload(kind: DocKind, file: File) {
    setUploading(true);
    setError(null);
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    try {
      const { res, body } = await api<Record<string, unknown>>(
        `staff/members/${id}/documents/`,
        { method: "POST", body: form },
      );
      if (!res.ok) {
        const msg = body && Object.values(body).flat()[0];
        throw new Error(typeof msg === "string" ? msg : "No pudimos guardar la foto.");
      }
      setMember(body as unknown as StaffMember);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar la foto.");
    } finally {
      setUploading(false);
    }
  }

  async function verify() {
    setVerifying(true);
    setError(null);
    try {
      const { res, body } = await api<StaffMember & { detail?: string }>(
        `staff/members/${id}/verify/`,
        { method: "POST" },
      );
      if (!res.ok) throw new Error(body?.detail ?? "No pudimos validar al socio.");
      setMember(body as StaffMember);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos validar al socio.");
    } finally {
      setVerifying(false);
    }
  }

  const kind = idKind ? nextKind(member, idKind) : null;
  const steps = idKind === "ine" ? 3 : 2;
  const done = member.documents.filter((d) =>
    idKind === "ine" ? d.kind !== "passport" : d.kind !== "ine_front" && d.kind !== "ine_back",
  ).length;

  return (
    <div className="grid max-w-xl gap-6">
      <Link href={back} className="quiet w-fit">
        Volver a la ficha
      </Link>
      <div>
        <p className="eyebrow mb-2">
          B-{member.member_id} · {member.name}
        </p>
        <h1 className="title">Primera visita</h1>
      </div>

      {!idKind ? (
        <section className="grid gap-4" aria-labelledby="which">
          <h2 id="which" className="font-display text-[1.75rem] font-medium">
            ¿Qué identificación presenta?
          </h2>
          <button type="button" className="primary" onClick={() => setIdKind("ine")}>
            INE (frente y reverso)
          </button>
          <button type="button" className="secondary" onClick={() => setIdKind("passport")}>
            Pasaporte
          </button>
        </section>
      ) : kind ? (
        <>
          <p className="eyebrow" aria-live="polite">
            Paso {Math.min(done + 1, steps)} de {steps}
          </p>
          <Capture
            key={kind}
            title={COPY[kind].title}
            hint={COPY[kind].hint}
            ratio={kind === "photo" ? 3 / 4 : 1.58}
            facing={kind === "photo" ? "user" : "environment"}
            uploading={uploading}
            error={error}
            onUse={(file) => void upload(kind, file)}
          />
          {done === 0 && (
            <button type="button" className="quiet w-fit" onClick={() => setIdKind(null)}>
              Cambiar identificación
            </button>
          )}
        </>
      ) : (
        <section className="grid gap-4" aria-labelledby="review">
          <h2 id="review" className="font-display text-[1.75rem] font-medium">
            Revisión final
          </h2>
          <ul className="grid grid-cols-2 gap-3">
            {member.documents.map((d) => (
              <li key={d.id} className="grid gap-1">
                <p className="text-sm font-bold">{DOC_LABEL[d.kind]}</p>
                <ProtectedImage
                  path={`staff/members/${member.member_id}/documents/${d.id}/file/`}
                  alt={DOC_LABEL[d.kind]}
                />
              </li>
            ))}
          </ul>
          <label className="flex min-h-11 items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-5 shrink-0"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            Revisé la identificación original y la fotografía corresponde a la persona.
          </label>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button
            type="button"
            className="primary"
            disabled={!confirmed || verifying}
            onClick={() => void verify()}
          >
            {verifying ? "Validando…" : "Validar socio"}
          </button>
        </section>
      )}
    </div>
  );
}
