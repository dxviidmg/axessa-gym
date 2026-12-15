"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Pencil } from "lucide-react";

import { canCapture } from "@/lib/staff";
import { type DocKind, type StaffMember, useStaffApi } from "../../../../staff-api";
import { directoryHref, useMemberBranch } from "../../../branches";
import { useStaff } from "../../../shell";
import Capture from "./capture";
import CaptureReview, { type ReviewItem } from "./capture-review";

// Primera visita (docs/19): 1) confirmar o corregir datos personales, 2) identificación (INE frente
// y reverso, o pasaporte), 3) fotografía del socio tomada en mostrador, 4) revisión final.
// Las identificaciones salen del servidor (se puede retomar). La fotografía siempre se toma en esta
// visita, aunque exista una anterior (por ejemplo, la de la app).

type IdKind = "ine" | "passport";
type Fields = { first_name: string; last_name: string; birth_date: string; email: string; phone: string };

const COPY: Record<DocKind, { title: string; hint: string; tips: string[] }> = {
  ine_front: {
    title: "INE, frente",
    hint: "Pide la INE original y coloca el frente dentro del marco.",
    tips: ["Que la foto y los datos se lean completos.", "Sin sombras, reflejos ni dedos sobre la credencial.", "INE original: no aceptes copias ni fotos en otro teléfono."],
  },
  ine_back: {
    title: "INE, reverso",
    hint: "Voltea la INE y coloca el reverso dentro del marco.",
    tips: ["Que el código y los datos del reverso se lean completos.", "Sin sombras, reflejos ni dedos sobre la credencial.", "Mantén la credencial quieta hasta tomar la foto."],
  },
  passport: {
    title: "Pasaporte",
    hint: "Abre la página con la fotografía y colócala dentro del marco.",
    tips: ["Que la foto y los datos se lean completos.", "Sin reflejos de la luz sobre la página.", "Pasaporte original y vigente."],
  },
  photo: {
    title: "Fotografía del socio",
    hint: "Toma la foto en mostrador. Se usará para reconocer al socio en la entrada.",
    tips: ["De frente, mirando a la cámara.", "Sin lentes oscuros, gorra ni cubrebocas.", "Con buena luz y sin contraluz."],
  },
};

const splitName = (name: string) => {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  return { first, last: rest.join(" ") };
};
const fieldsOf = (m: StaffMember): Fields => ({
  first_name: m.first_name ?? splitName(m.name).first,
  last_name: m.last_name ?? splitName(m.name).last,
  birth_date: m.birth_date ?? "",
  email: m.email,
  phone: m.phone,
});
const dateMx = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "Sin capturar");

// Avance de esta visita en la pestaña (datos confirmados y foto tomada), para poder retomar.
const visitKey = (id: number) => `admin-validation:${id}`;
type Visit = { data: boolean; photoId: number | null };
function readVisit(id: number): Visit {
  try {
    return { data: false, photoId: null, ...JSON.parse(sessionStorage.getItem(visitKey(id)) ?? "{}") };
  } catch {
    return { data: false, photoId: null };
  }
}
function saveVisit(id: number, visit: Visit) {
  try {
    sessionStorage.setItem(visitKey(id), JSON.stringify(visit));
  } catch {}
}

export default function ValidationFlow({ id }: { id: number }) {
  const { staff } = useStaff();
  const api = useStaffApi();
  const [member, setMember] = useState<StaffMember | null>(null);
  const [idKind, setIdKind] = useState<IdKind | null>(null);
  const [visit, setVisitState] = useState<Visit>(() => (typeof window === "undefined" ? { data: false, photoId: null } : readVisit(id)));
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [verifying, setVerifying] = useState(false);
  // Recaptura individual desde la revisión (docs/18 §18): las demás capturas se conservan.
  const [retake, setRetake] = useState<DocKind | null>(null);
  const gymId = useMemberBranch(member?.gym.id);

  const setVisit = (next: Visit) => {
    setVisitState(next);
    saveVisit(id, next);
  };

  useEffect(() => {
    api<StaffMember>(`staff/members/${id}/`)
      .then(({ res, body }) => {
        if (res.status === 404) return setLoadError("No encontramos a este socio.");
        if (!res.ok || !body) throw new Error();
        setMember(body);
        // Si ya hay pasaporte o INE guardados, se retoma por ese tipo.
        if (body.documents.some((d) => d.kind === "passport")) setIdKind("passport");
        if (body.documents.some((d) => d.kind.startsWith("ine"))) setIdKind("ine");
      })
      .catch(() => setLoadError("No pudimos cargar al socio. Intenta de nuevo."));
  }, [id, api]);

  if (loadError)
    return (
      <div className="grid max-w-xl gap-4">
        <p role="alert" className="notice">{loadError}</p>
        <Link href={directoryHref(gymId)} className="quiet">Volver a Socios</Link>
      </div>
    );
  if (!member) return <p className="text-neutral-400">Cargando…</p>;
  if (!canCapture(staff.role)) return <p className="notice">Tu rol no captura documentos de identidad.</p>;

  const back = `/admin/socios/${member.member_id}`;

  if (member.verification_status === "verified")
    return (
      <div className="grid max-w-xl gap-4">
        <h1 className="title">Identidad validada</h1>
        <p className="notice">{member.name} ya fue validado. Su QR de acceso ya está disponible.</p>
        <Link href={back} className="primary w-fit">Ver ficha</Link>
      </div>
    );

  const has = (k: DocKind) => member.documents.some((d) => d.kind === k);
  const photo = member.documents.find((d) => d.kind === "photo");
  const photoTaken = Boolean(photo && photo.id === visit.photoId);
  const idDone = idKind === "ine" ? has("ine_front") && has("ine_back") : idKind === "passport" ? has("passport") : false;
  const nextDoc: DocKind | null = !idKind ? null : idKind === "ine" ? (!has("ine_front") ? "ine_front" : !has("ine_back") ? "ine_back" : null) : !has("passport") ? "passport" : null;

  type Step = "data" | "id-kind" | "capture" | "photo" | "review";
  const step: Step = !visit.data ? "data" : !idKind ? "id-kind" : nextDoc ? "capture" : !photoTaken ? "photo" : "review";
  const STEPS = ["Datos", "Identificación", "Fotografía", "Revisión"];
  const stepIndex = step === "data" ? 0 : step === "id-kind" || step === "capture" ? 1 : step === "photo" ? 2 : 3;

  async function upload(kind: DocKind, file: File) {
    setUploading(true);
    setError(null);
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    try {
      const { res, body } = await api<Record<string, unknown>>(`staff/members/${id}/documents/`, { method: "POST", body: form });
      if (!res.ok) {
        const msg = body && Object.values(body).flat()[0];
        throw new Error(typeof msg === "string" ? msg : "No pudimos guardar la foto.");
      }
      const next = body as unknown as StaffMember;
      setMember(next);
      if (kind === "photo") setVisit({ ...visit, photoId: next.documents.find((d) => d.kind === "photo")?.id ?? null });
      if (retake === kind) setRetake(null);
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
      const { res, body } = await api<StaffMember & { message?: string }>(`staff/members/${id}/verify/`, { method: "POST" });
      if (!res.ok) throw new Error(body?.message ?? "No pudimos validar al socio.");
      setMember(body as StaffMember);
      try {
        sessionStorage.removeItem(visitKey(id));
      } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos validar al socio.");
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className={`grid gap-6 ${step === "review" ? "max-w-6xl" : "max-w-3xl"}`}>
      <Link href={back} className="quiet w-fit">Volver a la ficha</Link>
      <div>
        <p className="eyebrow mb-2">B-{member.member_id} · {member.name}</p>
        <h1 className="title">Primera visita</h1>
      </div>

      <ol className="validation-steps" aria-label="Pasos de la validación">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === stepIndex ? "step" : undefined} className={i < stepIndex ? "is-done" : ""}>
            <span className="validation-step-dot">{i < stepIndex ? <Check size={14} aria-hidden /> : i + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      {step === "data" && (
        <PersonalData
          member={member}
          onSaved={(next) => {
            setMember(next);
            setVisit({ ...visit, data: true });
          }}
        />
      )}

      {step === "id-kind" && (
        <section className="grid max-w-xl gap-4" aria-labelledby="which">
          <h2 id="which" className="font-display text-[1.75rem] font-medium">¿Qué identificación presenta?</h2>
          <button type="button" className="primary" onClick={() => setIdKind("ine")}>INE (frente y reverso)</button>
          <button type="button" className="secondary" onClick={() => setIdKind("passport")}>Pasaporte</button>
          <button type="button" className="quiet w-fit" onClick={() => setVisit({ ...visit, data: false })}>Volver a los datos</button>
        </section>
      )}

      {(step === "capture" || step === "photo") && (
        <div className="grid max-w-xl gap-3">
          {step === "capture" && nextDoc && (
            <Capture key={nextDoc} {...COPY[nextDoc]} guide="card" side={nextDoc === "ine_back" ? "back" : "front"} uploading={uploading} error={error} onUse={(file) => void upload(nextDoc, file)} />
          )}
          {step === "photo" && (
            <>
              {photo && <p className="notice status-info">Ya hay una fotografía anterior (por ejemplo, de la app). En la primera visita se toma una nueva en mostrador.</p>}
              <Capture key="photo" {...COPY.photo} guide="face" uploading={uploading} error={error} onUse={(file) => void upload("photo", file)} />
            </>
          )}
          {step === "capture" && !has("ine_front") && !has("passport") && (
            <button type="button" className="quiet w-fit" onClick={() => setIdKind(null)}>Cambiar identificación</button>
          )}
        </div>
      )}

      {step === "review" && idDone && retake && (
        <div className="grid max-w-xl gap-3">
          <Capture
            key={`retake-${retake}`}
            {...COPY[retake]}
            guide={retake === "photo" ? "face" : "card"}
            side={retake === "ine_back" ? "back" : "front"}
            uploading={uploading}
            error={error}
            onUse={(file) => void upload(retake, file)}
            onCancel={() => {
              setError(null);
              setRetake(null);
            }}
          />
        </div>
      )}

      {step === "review" && idDone && !retake && (
        <section className="grid gap-5" aria-labelledby="review">
          <ReviewHeading />

          <CaptureReview
            items={reviewItems(member.member_id, photo!.id, idKind, member.documents)}
            onRetake={(key) => {
              // Una captura nueva cambia lo revisado: se vuelve a pedir la confirmación.
              setError(null);
              setConfirmed(false);
              setRetake(key as DocKind);
              window.scrollTo({ top: 0 });
            }}
          />

          <section className="panel grid gap-3" aria-labelledby="data-summary">
            <div className="flex items-center justify-between gap-3">
              <h3 id="data-summary" className="font-bold">Datos personales</h3>
              <button type="button" className="tertiary" onClick={() => setVisit({ ...visit, data: false })}>
                <Pencil size={14} aria-hidden /> Corregir
              </button>
            </div>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <div><dt className="caption">Nombre(s)</dt><dd className="font-semibold">{fieldsOf(member).first_name}</dd></div>
              <div><dt className="caption">Apellidos</dt><dd className="font-semibold">{fieldsOf(member).last_name}</dd></div>
              <div><dt className="caption">Fecha de nacimiento</dt><dd className="font-semibold">{dateMx(fieldsOf(member).birth_date)}</dd></div>
              <div><dt className="caption">Teléfono</dt><dd className="font-semibold">{member.phone}</dd></div>
              <div className="sm:col-span-2"><dt className="caption">Correo</dt><dd className="font-semibold break-all">{member.email}</dd></div>
            </dl>
          </section>

          <label className="flex min-h-11 items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 size-5 shrink-0" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            Revisé la identificación original: los datos coinciden y la fotografía corresponde a la persona.
          </label>
          {error && <p role="alert" className="error">{error}</p>}
          <button type="button" className="primary w-full sm:w-fit" disabled={!confirmed || verifying} onClick={() => void verify()}>
            {verifying ? "Validando…" : "Validar socio"}
          </button>
        </section>
      )}
    </div>
  );
}

// Título de la revisión: recibe el foco al llegar (o al volver de una recaptura) y, con
// scroll-margin, queda debajo del encabezado fijo en lugar de quedar cubierto por él.
function ReviewHeading() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: "start" });
  }, []);
  return (
    <div>
      <h2 id="review" ref={ref} tabIndex={-1} className="validation-anchor font-display text-[1.75rem] font-medium">
        Revisa las capturas
      </h2>
      <p className="caption mt-1">Comprueba que el rostro y los datos se vean con claridad.</p>
    </div>
  );
}

// Títulos según el tipo de identificación: la INE tiene dos caras; el pasaporte, una página.
const REVIEW_TITLE: Record<DocKind, string> = {
  photo: "Foto del socio",
  ine_front: "INE · Frente",
  ine_back: "INE · Reverso",
  passport: "Pasaporte",
};
function reviewItems(memberId: number, photoId: number, idKind: IdKind | null, documents: StaffMember["documents"]): ReviewItem[] {
  const file = (docId: number) => `staff/members/${memberId}/documents/${docId}/file/`;
  const order: DocKind[] = idKind === "ine" ? ["ine_front", "ine_back"] : ["passport"];
  return [
    { key: "photo", title: REVIEW_TITLE.photo, path: file(photoId), shape: "portrait" },
    ...order.flatMap((kind) => {
      const doc = documents.find((d) => d.kind === kind);
      return doc ? [{ key: kind, title: REVIEW_TITLE[kind], path: file(doc.id), shape: "card" as const }] : [];
    }),
  ];
}

// Paso 1: confirmar o corregir datos con la identificación en la mano.
function PersonalData({ member, onSaved }: { member: StaffMember; onSaved: (m: StaffMember) => void }) {
  const api = useStaffApi();
  const original = fieldsOf(member);
  const [fields, setFields] = useState<Fields>(original);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const changed = (Object.keys(fields) as (keyof Fields)[]).filter((k) => fields[k].trim() !== original[k]);
  const today = new Date().toISOString().slice(0, 10);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setErrors({});
    try {
      const { res, body } = await api<StaffMember & { detail?: { fields?: Record<string, string> }; message?: string }>(`staff/members/${member.member_id}/`, {
        method: "PATCH",
        body: JSON.stringify({ ...fields, email: fields.email.trim(), phone: fields.phone.replace(/\D/g, "") }),
      });
      if (res.ok && body) return onSaved(body);
      if (res.status === 400 && body?.detail?.fields) setErrors(body.detail.fields as Partial<Record<keyof Fields, string>>);
      else setFormError(body?.message ?? "No pudimos guardar los datos. Intenta de nuevo.");
    } catch {
      setFormError("No pudimos guardar los datos. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  const input = (key: keyof Fields, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="grid gap-2" htmlFor={`pd-${key}`}>
      <span className="label">
        {label}
        {changed.includes(key) && <span className="badge status-warning ml-2">Corregido</span>}
      </span>
      <input
        id={`pd-${key}`}
        className="input"
        value={fields[key]}
        onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `pd-${key}-error` : undefined}
        {...props}
      />
      {errors[key] && <span id={`pd-${key}-error`} className="error">{errors[key]}</span>}
    </label>
  );

  return (
    <form className="panel grid max-w-2xl gap-5" onSubmit={submit} aria-labelledby="pd-title" noValidate>
      <div>
        <h2 id="pd-title" className="font-display text-[1.75rem] font-medium">Confirma sus datos</h2>
        <p className="caption mt-1">Compáralos con la identificación original y corrige lo que no coincida.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("first_name", "Nombre(s)", { autoComplete: "off" })}
        {input("last_name", "Apellidos", { autoComplete: "off" })}
        {input("birth_date", "Fecha de nacimiento", { type: "date", max: today })}
        {input("phone", "Teléfono", { type: "tel", inputMode: "numeric", placeholder: "10 dígitos" })}
        <div className="sm:col-span-2">{input("email", "Correo", { type: "email", autoComplete: "off" })}</div>
      </div>
      {changed.includes("email") && (
        <p className="notice status-warning">Si cambias el correo, el socio recibirá un aviso para confirmarlo; con él inicia sesión en la app.</p>
      )}
      {changed.length > 0 && <p className="caption">Las correcciones quedan registradas en la auditoría con tu nombre.</p>}
      {formError && <p role="alert" className="error">{formError}</p>}
      <button className="primary w-full sm:w-fit" disabled={saving}>
        {saving ? "Guardando…" : changed.length ? "Guardar correcciones y continuar" : "Los datos son correctos · Continuar"}
      </button>
    </form>
  );
}
