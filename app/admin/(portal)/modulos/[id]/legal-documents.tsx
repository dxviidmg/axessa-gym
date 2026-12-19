"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, FilePlus2, FileText, FileUp, History, Plus, Trash2, TriangleAlert } from "lucide-react";

import type { ApiError, LegalDocument, LegalFile, LegalVersion, Plan } from "@/lib/api/types";
import {
  draftErrors,
  draftForm,
  draftInput,
  fileUrl,
  formatBytes,
  formatDate,
  formatDateTime,
  KIND_INFO,
  missingRequired,
  needsConfirmation,
  pdfError,
  pendingPriceChanges,
  versionLine,
  type DraftForm,
} from "@/lib/legal-docs";
import { money } from "@/lib/plan-config";
import { useProtectedImage, useStaffApi } from "../../../staff-api";
import { Choice, Field } from "./form-parts";

// Contrato, aviso de privacidad y políticas de la sucursal (D-57, docs/10; ADM-311).
// Contrato: GET/POST legal-documents/, PUT/DELETE {id}/draft/, POST {id}/draft/file/ (PDF), GET {id}/files/{file}/ y POST {id}/publish/.
// El owner sube y publica; el superadmin solo puede subir un PDF como asistencia (D-58).

const fieldsOf = (body: ApiError | null) => (body?.detail as { fields?: Record<string, string> } | null | undefined)?.fields;

export default function LegalDocuments({ gymId, canEdit, canAssist = false }: { gymId: number; canEdit: boolean; canAssist?: boolean }) {
  const api = useStaffApi();
  const [docs, setDocs] = useState<LegalDocument[] | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState<{ id: number; priceChange?: string; assist?: boolean; review?: boolean } | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([api<LegalDocument[] & ApiError>(`staff/gyms/${gymId}/legal-documents/`), api<Plan[]>(`staff/gyms/${gymId}/plans/`)])
      .then(([legal, plansRes]) => {
        if (!active) return;
        if (!legal.res.ok || !Array.isArray(legal.body))
          return setError(legal.res.status === 404 ? "Los documentos aún no están disponibles en el servidor." : (legal.body?.message ?? "No pudimos consultar los documentos."));
        setDocs(legal.body);
        setPlans(plansRes.res.ok && Array.isArray(plansRes.body) ? plansRes.body : []);
        setError("");
      })
      .catch(() => active && setError("No pudimos consultar los documentos. Revisa tu conexión."));
    return () => {
      active = false;
    };
  }, [api, gymId, attempt]);

  const upsert = (doc: LegalDocument) => setDocs((list) => (list ?? []).some((d) => d.id === doc.id) ? list!.map((d) => (d.id === doc.id ? doc : d)) : [...(list ?? []), doc]);
  const current = editing ? docs?.find((d) => d.id === editing.id) : undefined;
  const required = docs?.filter((d) => d.required) ?? [];
  const policies = docs?.filter((d) => !d.required) ?? [];
  const missing = docs ? missingRequired(docs) : [];
  const unlinked = pendingPriceChanges(plans);
  const contract = docs?.find((d) => d.kind === "contract");

  return (
    <div className="grid max-w-5xl gap-6">
      <header>
        <p className="eyebrow mb-2">Configuración</p>
        <h1 className="title mb-3">Contrato y aviso de privacidad</h1>
        <p className="muted">
          Publica los documentos que tu gimnasio y su abogado preparan. Axessa los presenta a tus socios y guarda quién aceptó cada versión; no redacta ni revisa su contenido.
        </p>
      </header>

      {message && !editing && <p role="status" className="notice">{message}</p>}
      {error && (
        <div role="alert" className="notice flex flex-wrap items-center gap-3">
          {error}
          <button className="quiet" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Reintentar</button>
        </div>
      )}
      {!docs && !error && <p role="status" className="muted">Consultando documentos…</p>}

      {docs && current && editing ? (
        <DraftEditor
          key={current.id}
          gymId={gymId}
          doc={current}
          plans={plans}
          initialPriceChange={editing.priceChange}
          assist={editing.assist}
          startAt={editing.review ? "publish" : "prepare"}
          onChange={upsert}
          onCancel={() => setEditing(null)}
          onSaved={(doc, text) => { upsert(doc); setMessage(text); }}
          onClose={() => setEditing(null)}
          onPublished={(doc, text) => {
            upsert(doc);
            setEditing(null);
            setMessage(text);
            setAttempt((n) => n + 1);
          }}
        />
      ) : (
        docs && (
          <>
            {missing.length > 0 && (
              <p className="notice">
                Mientras falte {missing.map((d) => d.title.toLowerCase()).join(" y ")} vigente, la sucursal no se puede activar ni vender.
              </p>
            )}
            {canEdit && contract && unlinked.length > 0 && (
              <section className="notice grid gap-3" aria-label="Cambios de precio sin contrato">
                <p className="font-semibold">Cambios de precio que necesitan su contrato</p>
                <ul className="grid gap-2">
                  {unlinked.map(({ key, plan, change }) => (
                    <li key={key} className="flex flex-wrap items-center justify-between gap-3">
                      <span>
                        {plan.name}: {money(change.new_price)} desde el {formatDate(change.effective_date)}
                      </span>
                      <button className="secondary" onClick={() => { setMessage(""); setEditing({ id: contract.id, priceChange: key }); }}>
                        Preparar contrato
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="grid gap-4" aria-labelledby="required-title">
              <h2 id="required-title" className="eyebrow">Obligatorios</h2>
              {required.map((doc) => (
                <DocumentCard key={doc.id} gymId={gymId} doc={doc} canEdit={canEdit} canAssist={canAssist} onEdit={(assist, review) => { setMessage(""); setEditing({ id: doc.id, assist, review }); }} />
              ))}
            </section>

            <section className="grid gap-4" aria-labelledby="policies-title">
              <div>
                <h2 id="policies-title" className="eyebrow">Reglamento y otras políticas</h2>
                <p className="caption mt-1">Tú decides cuáles actualizas y cuáles mantienes: no cambian solas al publicar un contrato nuevo.</p>
              </div>
              {policies.length === 0 && <p className="muted">Aún no agregas políticas. Son opcionales; puedes subir cada una en PDF.</p>}
              {policies.map((doc) => (
                <DocumentCard key={doc.id} gymId={gymId} doc={doc} canEdit={canEdit} canAssist={canAssist} onEdit={(assist, review) => { setMessage(""); setEditing({ id: doc.id, assist, review }); }} />
              ))}
              {(canEdit || canAssist) && (
                <AddPolicy
                  gymId={gymId}
                  assist={!canEdit}
                  onAdded={(doc) => {
                    upsert(doc);
                    if (canEdit) {
                      // Con su PDF va directo a revisar y publicar, igual que un documento obligatorio subido.
                      setMessage("");
                      setEditing({ id: doc.id, review: draftReady(doc) });
                    } else setMessage(`Agregaste «${doc.title}» con su PDF. El owner lo revisará y publicará.`);
                  }}
                />
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}

// Un borrador listo (con su PDF o su texto completo) se publica directo desde la revisión.
const draftReady = (doc: LegalDocument) =>
  Boolean(doc.draft) && Object.keys(draftErrors(draftForm(doc), doc.kind, Boolean(doc.draft?.file))).length === 0;

function DocumentCard({ gymId, doc, canEdit, canAssist, onEdit }: { gymId: number; doc: LegalDocument; canEdit: boolean; canAssist: boolean; onEdit: (assist: boolean, review?: boolean) => void }) {
  const [history, setHistory] = useState(false);
  const [showPdf, setShowPdf] = useState(false);
  const r = doc.reacceptance;
  const ready = draftReady(doc);
  return (
    <article className="panel grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold">{doc.title}</h3>
          <p className="caption mt-1">{KIND_INFO[doc.kind].accepted}</p>
        </div>
        <span className={`badge ${doc.current ? "status-success" : doc.draft ? "status-warning" : "status-neutral"}`}>
          {doc.current ? `Vigente · versión ${doc.current.number}` : doc.draft ? "Subido, falta publicar" : "Sin publicar"}
        </span>
      </div>

      {doc.current ? (
        <dl className="grid gap-1 text-sm">
          <div><dt className="label inline">Publicada: </dt><dd className="inline">{formatDateTime(doc.current.published_at)} por {doc.current.published_by}</dd></div>
          <div><dt className="label inline">Motivo: </dt><dd className="inline">{doc.current.reason}</dd></div>
          {doc.current.revocation_business_days !== null && <div><dt className="label inline">Revocación: </dt><dd className="inline">{doc.current.revocation_business_days} días hábiles</dd></div>}
          <div><dt className="label inline">Formato: </dt><dd className="inline">{doc.current.file ? `PDF · ${doc.current.file.name} · ${formatBytes(doc.current.file.size_bytes)}` : "Texto por secciones"}</dd></div>
        </dl>
      ) : (
        <p className="muted">Todavía no hay una versión publicada.</p>
      )}

      {r && (
        <div className="grid gap-3 sm:grid-cols-2" aria-label="Nueva aceptación del aviso">
          <div className="card">
            <p className="label">Documento publicado</p>
            <p className="mt-1 font-semibold">Versión {r.version_number}</p>
            <p className="caption mt-1">Correo enviado a {r.notified} de {r.users_total} usuarios. El correo no cuenta como aceptación.</p>
          </div>
          <div className="card">
            <p className="label">Usuarios pendientes de aceptar</p>
            <p className="mt-1 text-2xl font-bold">{r.pending}</p>
            <p className="caption mt-1">{r.accepted_online} aceptaron en línea · {r.signed_at_desk} firmaron en recepción</p>
          </div>
        </div>
      )}

      {doc.draft && (
        <div className="notice grid gap-1">
          <p className="font-semibold">
            {doc.current
              ? `Hay una versión nueva en borrador. Tus socios siguen viendo la versión ${doc.current.number} hasta que la publiques.`
              : "Tus socios todavía no lo ven: falta publicarlo."}
          </p>
          <p>
            Borrador{doc.draft.file ? ` (PDF: ${doc.draft.file.name})` : ""} · guardado el {formatDateTime(doc.draft.updated_at)} por {doc.draft.updated_by}
            {doc.draft.price_change && ` · acompaña el cambio de ${doc.draft.price_change.plan_name} a ${money(doc.draft.price_change.new_price)}`}
          </p>
          {doc.draft.assisted && <p className="font-semibold">Lo subió Axessa para ayudarte: revisa que el archivo corresponda antes de publicarlo.</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {canEdit && ready && (
          <button className="primary" onClick={() => onEdit(false, true)}>
            <FilePlus2 size={16} aria-hidden />
            Revisar y publicar
          </button>
        )}
        {canEdit && (
          <button className={ready || (doc.current && !doc.draft) ? "secondary" : "primary"} onClick={() => onEdit(false)}>
            {!ready && <FilePlus2 size={16} aria-hidden />}
            {doc.draft ? (ready ? "Editar borrador" : "Continuar borrador") : doc.current ? "Preparar nueva versión" : "Preparar documento"}
          </button>
        )}
        {canAssist && !canEdit && (
          <button className="secondary" onClick={() => onEdit(true)}>
            <FileUp size={16} aria-hidden />
            Subir PDF como asistencia
          </button>
        )}
        {doc.current?.file && (
          <button className="quiet" aria-expanded={showPdf} onClick={() => setShowPdf(!showPdf)}>
            <FileText size={16} aria-hidden />
            {showPdf ? "Ocultar PDF" : "Ver PDF vigente"}
          </button>
        )}
        {doc.history.length > 0 && (
          <button className="quiet" aria-expanded={history} onClick={() => setHistory(!history)}>
            <History size={16} aria-hidden />
            {history ? "Ocultar historial" : `Historial (${doc.history.length})`}
          </button>
        )}
      </div>
      {showPdf && doc.current?.file && <PdfViewer path={fileUrl(gymId, doc.id, doc.current.file.id)} file={doc.current.file} />}
      {history && <HistoryList gymId={gymId} docId={doc.id} versions={doc.history} />}
    </article>
  );
}

function HistoryList({ gymId, docId, versions }: { gymId: number; docId: number; versions: LegalVersion[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ol className="grid gap-2">
      {versions.map((v) => (
        <li key={v.number} className="card grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">{versionLine(v)}</p>
            <button className="quiet" aria-expanded={open === v.number} onClick={() => setOpen(open === v.number ? null : v.number)}>
              {open === v.number ? "Ocultar" : v.file ? "Ver PDF" : "Ver texto"}
            </button>
          </div>
          <p className="caption">
            Motivo: {v.reason} · {v.acceptances_count} aceptaciones
            {v.price_change && ` · cambio de precio de ${v.price_change.plan_name} (${formatDate(v.price_change.effective_date)})`}
            {v.file && ` · PDF ${v.file.name} · huella ${v.file.sha256.slice(0, 12)}…`}
          </p>
          {open === v.number && (v.file ? <PdfViewer path={fileUrl(gymId, docId, v.file.id)} file={v.file} /> : <DocumentText sections={v.sections} revocation={v.revocation_business_days} />)}
        </li>
      ))}
    </ol>
  );
}

function DocumentText({ title, sections, revocation, planConditions = false }: { title?: string; sections: { heading: string; body: string }[]; revocation: number | null; planConditions?: boolean }) {
  return (
    <article className="grid gap-4 rounded-lg border border-neutral-700 p-5" aria-label={title ?? "Texto del documento"}>
      {title && <h3 className="text-xl font-bold">{title}</h3>}
      {sections.length > 1 && (
        <nav aria-label="Índice">
          <ol className="caption grid list-decimal gap-1 pl-5">
            {sections.map((s, i) => <li key={i}>{s.heading || "Sin título"}</li>)}
          </ol>
        </nav>
      )}
      {sections.map((s, i) => (
        <section key={i} className="grid gap-2">
          <h4 className="font-semibold">{i + 1}. {s.heading || "Sin título"}</h4>
          <p className="whitespace-pre-line leading-relaxed">{s.body}</p>
        </section>
      ))}
      {revocation !== null && <p className="caption">Revocación: dentro de {revocation} días hábiles después de la firma, sin penalización, si no has usado el servicio.</p>}
      {planConditions && <p className="notice">Aquí se agregan automáticamente las condiciones del plan que contrata el socio: precio, inscripción, mantenimiento, plazo forzoso, penalización y aviso de baja.</p>}
    </article>
  );
}

// El PDF no tiene URL pública: se pide con el token y se muestra como blob.
function PdfViewer({ path, file }: { path: string; file: LegalFile }) {
  const { url, failed } = useProtectedImage(path);
  if (failed) return <p className="error">No pudimos mostrar el PDF. Intenta de nuevo.</p>;
  if (!url) return <p role="status" className="muted">Cargando PDF…</p>;
  return (
    <div className="grid gap-2">
      <iframe src={url} title={`PDF: ${file.name}`} className="h-[32rem] w-full rounded-lg border border-neutral-700 bg-white" />
      <p className="caption">
        {file.name} · {formatBytes(file.size_bytes)}
        {file.pages ? ` · ${file.pages} ${file.pages === 1 ? "página" : "páginas"}` : ""} ·{" "}
        <a className="link" href={url} target="_blank" rel="noreferrer">Abrir en otra pestaña</a>
      </p>
    </div>
  );
}

function FileCard({ file }: { file: LegalFile }) {
  return (
    <div className="card grid gap-2">
      <p className="flex items-center gap-2 font-semibold">
        <FileText size={16} aria-hidden />
        {file.name}
      </p>
      <p className="caption">
        {formatBytes(file.size_bytes)}
        {file.pages ? ` · ${file.pages} ${file.pages === 1 ? "página" : "páginas"}` : ""} · subido el {formatDateTime(file.uploaded_at)} por {file.uploaded_by}
      </p>
      {file.text_searchable === false && (
        <p className="notice flex items-start gap-2">
          <TriangleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
          Parece un documento escaneado: no se puede buscar en él y los lectores de pantalla no lo leen. Si puedes, pide a tu abogado el PDF original.
        </p>
      )}
    </div>
  );
}

// Reglamento y políticas: nombre y, de preferencia, su PDF de una vez (D-58).
// El superadmin también puede agregarlas como asistencia, siempre con PDF; las publica el owner.
function AddPolicy({ gymId, assist, onAdded }: { gymId: number; assist: boolean; onAdded: (doc: LegalDocument) => void }) {
  const api = useStaffApi();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!title.trim()) found.title = "Escribe el nombre de la política.";
    if (file) {
      const wrong = pdfError(file);
      if (wrong) found.file = wrong;
    } else if (assist) found.file = "Adjunta el PDF que te envió el gimnasio.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await api<LegalDocument & ApiError>(`staff/gyms/${gymId}/legal-documents/`, { method: "POST", body: JSON.stringify({ title: title.trim() }) });
      if (!created.res.ok || !created.body) return setErrors({ title: fieldsOf(created.body)?.title ?? created.body?.message ?? "No pudimos agregar la política." });
      let doc = created.body;
      if (file) {
        const body = new FormData();
        body.append("file", file);
        const uploaded = await api<LegalDocument & ApiError>(`staff/gyms/${gymId}/legal-documents/${doc.id}/draft/file/`, { method: "POST", body });
        if (!uploaded.res.ok || !uploaded.body) {
          onAdded(doc);
          return setErrors({ file: `La política se agregó, pero el PDF no se subió: ${fieldsOf(uploaded.body)?.file ?? uploaded.body?.message ?? "intenta de nuevo desde su tarjeta"}.` });
        }
        doc = uploaded.body;
      }
      setOpen(false);
      setTitle("");
      setFile(null);
      onAdded(doc);
    } catch {
      setErrors({ title: "No pudimos agregar la política. Revisa tu conexión." });
    } finally {
      setBusy(false);
    }
  }

  if (!open)
    return (
      <button className="secondary w-fit" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden />
        {assist ? "Agregar política con PDF (asistencia)" : "Agregar política"}
      </button>
    );
  return (
    <form className="panel grid gap-4" onSubmit={submit} noValidate>
      <Field id="policy-title" label="Nombre de la política" hint='Ej. "Reglamento interno", "Política de uso de alberca".' error={errors.title}>
        <input id="policy-title" className="input w-full" maxLength={120} value={title} onChange={(e) => { setTitle(e.target.value); setErrors({}); }} />
      </Field>
      <Field id="policy-file" label="PDF de la política" optional={!assist} hint={assist ? "Solo PDF, máximo 10 MB. Quedará como borrador para que el owner lo revise y publique." : "Solo PDF, máximo 10 MB. Si no lo tienes, podrás capturar el texto por secciones."} error={errors.file}>
        <input id="policy-file" type="file" accept="application/pdf,.pdf" className="input w-full" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErrors({}); }} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <button className="primary" disabled={busy}>{busy ? "Agregando…" : file ? "Agregar y publicar" : "Agregar y capturar texto"}</button>
        <button type="button" className="secondary" disabled={busy} onClick={() => { setOpen(false); setErrors({}); }}>Cancelar</button>
      </div>
    </form>
  );
}

type Stage = "prepare" | "publish";
const STAGES: { id: Stage; title: string }[] = [
  { id: "prepare", title: "Documento" },
  { id: "publish", title: "Revisar y publicar" },
];

function DraftEditor({
  gymId,
  doc,
  plans,
  initialPriceChange,
  assist = false,
  startAt = "prepare",
  onChange,
  onCancel,
  onSaved,
  onClose,
  onPublished,
}: {
  gymId: number;
  doc: LegalDocument;
  plans: Plan[];
  initialPriceChange?: string;
  assist?: boolean;
  startAt?: Stage;
  onChange: (doc: LegalDocument) => void;
  onCancel: () => void;
  onSaved: (doc: LegalDocument, message: string) => void;
  onClose: () => void;
  onPublished: (doc: LegalDocument, message: string) => void;
}) {
  const api = useStaffApi();
  const [form, setForm] = useState<DraftForm>(() => ({ ...draftForm(doc), ...(initialPriceChange ? { priceChange: initialPriceChange } : {}), ...(assist || (doc.kind === "policy" && !doc.draft && !doc.current) ? { format: "pdf" as const } : {}) }));
  const [confirmed, setConfirmed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const hasFile = Boolean(doc.draft?.file);
  const pdf = form.format === "pdf";
  const [stage, setStage] = useState<Stage>(startAt);
  const [showDoc, setShowDoc] = useState(false);
  // La primera publicación lleva un motivo sugerido; las siguientes piden escribir qué cambió.
  const [reason, setReason] = useState(doc.current ? "" : "Primera versión");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(Boolean(initialPriceChange));
  // Confirmación en línea (sin diálogos del navegador): cerrar con cambios sin guardar o eliminar el borrador.
  const [confirming, setConfirming] = useState<"close" | "delete" | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const isContract = doc.kind === "contract";
  const changes = pendingPriceChanges(plans);
  const linked = changes.find((c) => c.key === form.priceChange) ?? (doc.draft?.price_change ? { plan: { name: doc.draft.price_change.plan_name }, change: { new_price: doc.draft.price_change.new_price, effective_date: doc.draft.price_change.effective_date } } : null);
  const next = (doc.current?.number ?? 0) + 1;

  useEffect(() => heading.current?.focus(), [stage]);

  const change = (update: Partial<DraftForm>) => {
    setForm((f) => ({ ...f, ...update }));
    setDirty(true);
    setError("");
  };
  const setSection = (index: number, key: "heading" | "body", value: string) => {
    change({ sections: form.sections.map((s, i) => (i === index ? { ...s, [key]: value } : s)) });
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== `${key}-${index}`)));
  };
  const move = (index: number, by: number) => {
    const list = [...form.sections];
    [list[index], list[index + by]] = [list[index + by], list[index]];
    change({ sections: list });
  };

  async function upload(file: File | undefined) {
    if (!file) return;
    const wrong = pdfError(file);
    if (wrong) return setErrors((e) => ({ ...e, file: wrong }));
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      const { res, body: result } = await api<LegalDocument & ApiError>(`staff/gyms/${gymId}/legal-documents/${doc.id}/draft/file/`, { method: "POST", body });
      if (!res.ok || !result) {
        setErrors((e) => ({ ...e, file: fieldsOf(result)?.file ?? result?.message ?? "No pudimos subir el PDF." }));
        return;
      }
      setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "file" && k !== "format")));
      setConfirmed(false);
      onChange(result);
    } catch {
      setErrors((e) => ({ ...e, file: "No pudimos subir el PDF. Revisa tu conexión." }));
    } finally {
      setUploading(false);
    }
  }

  function validate() {
    const found = draftErrors(form, doc.kind, hasFile);
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Revisa los campos marcados.");
      setStage("prepare");
      return false;
    }
    return true;
  }

  async function saveDraft(): Promise<LegalDocument | null> {
    const { res, body } = await api<LegalDocument & ApiError>(`staff/gyms/${gymId}/legal-documents/${doc.id}/draft/`, { method: "PUT", body: JSON.stringify(draftInput(form, doc.kind)) });
    if (!res.ok || !body) {
      if (fieldsOf(body)) setErrors(fieldsOf(body)!);
      setError(res.status === 404 || res.status === 405 ? "Los documentos aún no están disponibles en el servidor." : (body?.message ?? "No pudimos guardar el borrador."));
      return null;
    }
    setDirty(false);
    return body;
  }

  async function save() {
    if (!validate()) return;
    setBusy(true);
    try {
      const saved = await saveDraft();
      if (saved) {
        onSaved(saved, `Guardaste el borrador de ${doc.title.toLowerCase()}. Aún no se publica.`);
        onClose();
      }
    } catch {
      setError("No pudimos guardar el borrador. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    setBusy(true);
    try {
      const { res, body } = await api<LegalDocument & ApiError>(`staff/gyms/${gymId}/legal-documents/${doc.id}/draft/`, { method: "DELETE" });
      if (!res.ok || !body) return setError(body?.message ?? "No pudimos eliminar el borrador.");
      onSaved(body, doc.current ? `Eliminaste el borrador. Sigue vigente la versión ${doc.current.number}.` : "Eliminaste el borrador. El documento sigue sin publicar.");
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) return setErrors({ reason: "Escribe el motivo de la publicación." });
    if (needsConfirmation(doc.draft, form.format) && !confirmed) return setErrors({ file_confirmed: "Confirma que revisaste el archivo." });
    if (!validate()) return;
    setBusy(true);
    setError("");
    try {
      if (dirty || !doc.draft) {
        const saved = await saveDraft();
        if (!saved) return;
      }
      const { res, body } = await api<LegalDocument & ApiError>(`staff/gyms/${gymId}/legal-documents/${doc.id}/publish/`, { method: "POST", body: JSON.stringify({ reason: reason.trim(), file_confirmed: confirmed }) });
      if (!res.ok || !body) {
        if (fieldsOf(body)) setErrors(fieldsOf(body)!);
        return setError(body?.message ?? "No pudimos publicar el documento.");
      }
      onPublished(
        body,
        doc.kind === "privacy" && body.reacceptance
          ? `Publicaste la versión ${body.current?.number} del aviso. Se pidió a ${body.reacceptance.users_total} usuarios volver a aceptarlo.`
          : `Publicaste la versión ${body.current?.number} de ${doc.title.toLowerCase()}.`,
      );
    } catch {
      setError("No pudimos publicar. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  }

  const uploader = (
    <div className="grid gap-4">
      <Field id="draft-file" label={hasFile ? "Reemplazar PDF" : "PDF del documento"} hint="Solo PDF, máximo 10 MB." error={errors.file}>
        <input id="draft-file" type="file" accept="application/pdf,.pdf" className="input w-full" disabled={uploading} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      </Field>
      {uploading && <p role="status" className="muted">Subiendo PDF…</p>}
      {doc.draft?.file && <FileCard file={doc.draft.file} />}
      {doc.draft?.file && <PdfViewer key={doc.draft.file.id} path={fileUrl(gymId, doc.id, doc.draft.file.id)} file={doc.draft.file} />}
    </div>
  );

  // Asistencia de Axessa: solo sube el archivo; el owner lo revisa y publica.
  if (assist)
    return (
      <section className="panel grid gap-6" aria-labelledby="draft-title">
        <div>
          <p className="eyebrow mb-2">Asistencia de Axessa · {doc.title}</p>
          <h2 id="draft-title" ref={heading} tabIndex={-1} className="text-2xl">Subir PDF para el owner</h2>
          <p className="muted mt-2">El archivo queda como borrador propuesto. Solo el owner del gimnasio lo revisa, confirma que corresponde a este documento y lo publica.</p>
        </div>
        {uploader}
        {doc.draft?.assisted && doc.draft.file && <p className="notice">Listo: el owner verá este PDF en «{doc.title}» para revisarlo y publicarlo.</p>}
        <div className="border-t border-neutral-700 pt-5">
          <button type="button" className="secondary" onClick={onClose}>Cerrar</button>
        </div>
      </section>
    );

  return (
    <section className="panel grid gap-6" aria-labelledby="draft-title">
      <div>
        <p className="eyebrow mb-2">{doc.title} · versión {next}</p>
        <h2 id="draft-title" ref={heading} tabIndex={-1} className="text-2xl">
          {stage === "prepare" ? (doc.draft ? "Editar borrador" : "Preparar documento") : "Revisar y publicar"}
        </h2>
        <ol className="mt-4 flex flex-wrap gap-2" aria-label="Pasos">
          {STAGES.map((s, i) => (
            <li key={s.id} className="badge" aria-current={s.id === stage ? "step" : undefined} style={s.id === stage ? { fontWeight: 700 } : { opacity: 0.6 }}>
              {i + 1}. {s.title}
            </li>
          ))}
        </ol>
      </div>

      {stage === "prepare" && (
        <div className="grid gap-6">
          {doc.draft?.assisted && (
            <p className="notice">Este PDF lo subió {doc.draft.updated_by} para ayudarte. Revísalo: la responsabilidad del contenido es de tu gimnasio.</p>
          )}
          <Choice
            legend="¿Cómo vas a cargar el documento?"
            name="legal-format"
            value={form.format}
            error={errors.format}
            info="Sube el PDF que te entregó tu abogado, o copia su texto por secciones. El texto por secciones se lee mejor en celular."
            options={[
              { value: "pdf", title: "Subir PDF", text: "El archivo tal como te lo entregaron." },
              { value: "sections", title: "Capturar por secciones", text: "Copias el texto sección por sección." },
            ]}
            onChange={(value) => { change({ format: value }); setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "format"))); }}
          />
          {pdf && uploader}
          {form.format === "sections" && (
          <p className="caption">
            Copia el texto que te entregó tu abogado, sección por sección. {doc.current && !doc.draft && doc.current.format === "sections" ? "Empezamos con el texto de la versión vigente para que solo cambies lo necesario." : ""}
          </p>
          )}
          {isContract && (
            <p className="notice">
              No escribas aquí precios, plazos ni penalizaciones: cada socio ve las condiciones del plan que contrata, tomadas de su configuración.
            </p>
          )}
          {form.format === "sections" && form.sections.map((section, index) => (
            <fieldset key={index} className="card grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="font-semibold">Sección {index + 1}</legend>
                <div className="flex gap-1">
                  <button type="button" className="quiet p-2" aria-label={`Subir sección ${index + 1}`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} aria-hidden /></button>
                  <button type="button" className="quiet p-2" aria-label={`Bajar sección ${index + 1}`} disabled={index === form.sections.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} aria-hidden /></button>
                  <button type="button" className="quiet p-2" aria-label={`Quitar sección ${index + 1}`} disabled={form.sections.length === 1} onClick={() => change({ sections: form.sections.filter((_, i) => i !== index) })}><Trash2 size={16} aria-hidden /></button>
                </div>
              </div>
              <Field id={`heading-${index}`} label="Título" error={errors[`heading-${index}`]}>
                <input id={`heading-${index}`} className="input w-full" maxLength={200} value={section.heading} aria-invalid={Boolean(errors[`heading-${index}`])} onChange={(e) => setSection(index, "heading", e.target.value)} />
              </Field>
              <Field id={`body-${index}`} label="Texto" error={errors[`body-${index}`]}>
                <textarea id={`body-${index}`} className="input min-h-40 w-full" value={section.body} aria-invalid={Boolean(errors[`body-${index}`])} onChange={(e) => setSection(index, "body", e.target.value)} />
              </Field>
            </fieldset>
          ))}
          {form.format === "sections" && (
            <button type="button" className="secondary w-fit" onClick={() => change({ sections: [...form.sections, { heading: "", body: "" }] })}>
              <Plus size={16} aria-hidden />
              Agregar sección
            </button>
          )}
          {isContract && (
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="revocation" label="Días hábiles para revocación" info="Plazo después de firmar en el que el socio puede cancelar sin penalización si no ha usado el servicio. Lunes a viernes, sin días festivos." error={errors.revocation}>
                <input id="revocation" className="input w-full" inputMode="numeric" value={form.revocation} aria-invalid={Boolean(errors.revocation)} onChange={(e) => { change({ revocation: e.target.value }); setErrors((er) => ({ ...er, revocation: "" })); }} />
              </Field>
              <Field id="price-change" label="¿Acompaña un cambio de precio?" info="Cada cambio de precio programado necesita su contrato. Elige el cambio que acompaña esta versión." error={errors.priceChange}>
                <select id="price-change" className="input w-full" value={form.priceChange} onChange={(e) => change({ priceChange: e.target.value })}>
                  <option value="">No</option>
                  {doc.draft?.price_change && !changes.some((c) => c.key === `${doc.draft!.price_change!.plan_id}:${doc.draft!.price_change!.change_id}`) && (
                    <option value={`${doc.draft.price_change.plan_id}:${doc.draft.price_change.change_id}`}>
                      {doc.draft.price_change.plan_name}: {money(doc.draft.price_change.new_price)} desde el {formatDate(doc.draft.price_change.effective_date)}
                    </option>
                  )}
                  {changes.map(({ key, plan, change: c }) => (
                    <option key={key} value={key}>
                      {plan.name}: {money(c.new_price)} desde el {formatDate(c.effective_date)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
        </div>
      )}

      {stage === "publish" && (
        <form id="publish-form" className="grid gap-6" onSubmit={publish} noValidate>
          <p className="muted">
            Revisa el resumen y publica. Hasta que lo publiques, tus socios no lo ven
            {doc.current ? ` y siguen con la versión ${doc.current.number}` : ""}.
          </p>

          <section className="card grid gap-3" aria-labelledby="summary-title">
            <h3 id="summary-title" className="font-semibold">Qué vas a publicar</h3>
            <dl className="grid gap-2 text-sm">
              <div>
                <dt className="label inline">Documento: </dt>
                <dd className="inline">
                  {pdf && doc.draft?.file
                    ? `PDF «${doc.draft.file.name}» · ${formatBytes(doc.draft.file.size_bytes)}`
                    : `Texto con ${form.sections.length} ${form.sections.length === 1 ? "sección" : "secciones"}`}
                </dd>
              </div>
              <div><dt className="label inline">Versión: </dt><dd className="inline">{next}{doc.current ? ` (sustituye a la ${doc.current.number})` : " (primera)"}</dd></div>
              {isContract && (
                <div><dt className="label inline">Revocación: </dt><dd className="inline">{form.revocation} días hábiles desde la firma, sin haber usado el servicio</dd></div>
              )}
              {isContract && linked && (
                <div>
                  <dt className="label inline">Cambio de precio: </dt>
                  <dd className="inline">{linked.plan.name} a {money(linked.change.new_price)} desde el {formatDate(linked.change.effective_date)}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="secondary w-fit" aria-expanded={showDoc} onClick={() => setShowDoc((v) => !v)}>
                <FileText size={16} aria-hidden />
                {showDoc ? "Ocultar documento" : "Ver cómo lo verá el socio"}
              </button>
              <button type="button" className="quiet w-fit" onClick={() => setStage("prepare")}>Cambiar algo</button>
            </div>
            {showDoc && (
              <div className="grid gap-3">
                <p className="caption">
                  Así lo verá el socio {doc.kind === "privacy" ? "antes de capturar su identificación" : doc.kind === "contract" ? "al contratar y pagar" : "en la app"}.
                </p>
                {pdf && doc.draft?.file ? (
                  <>
                    <PdfViewer path={fileUrl(gymId, doc.id, doc.draft.file.id)} file={doc.draft.file} />
                    {isContract && <DocumentText sections={[]} revocation={Number(form.revocation)} planConditions />}
                  </>
                ) : (
                  <DocumentText title={doc.title} sections={form.sections} revocation={isContract ? Number(form.revocation) : null} planConditions={isContract} />
                )}
              </div>
            )}
          </section>

          <section className="grid gap-2" aria-labelledby="impact-title">
            <h3 id="impact-title" className="font-semibold">Qué pasa al publicar</h3>
            <p className="notice">{KIND_INFO[doc.kind].impact}</p>
            {doc.kind === "privacy" && doc.current && (
              <p className="caption">Si un usuario firma en recepción, firma él mismo; el staff solo registra la evidencia. El plazo para volver a aceptar y qué pasa si no lo hace están por definir.</p>
            )}
          </section>

          {needsConfirmation(doc.draft, form.format) && (
            <div className="grid gap-2">
              <label className="card flex cursor-pointer items-start gap-3">
                <input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); setErrors({}); }} />
                <span>
                  Revisé el archivo{doc.draft?.file ? ` «${doc.draft.file.name}»` : ""} y confirmo que es {doc.kind === "policy" ? `la política «${doc.title}»` : `el ${doc.title.toLowerCase()}`} de mi gimnasio.
                </span>
              </label>
              {errors.file_confirmed && <p className="error">{errors.file_confirmed}</p>}
            </div>
          )}
          <Field id="publish-reason" label="Motivo de la publicación" hint={doc.current ? "Qué cambió respecto a la versión anterior. Queda en la auditoría y en el historial." : "Queda en la auditoría y en el historial."} error={errors.reason}>
            <textarea id="publish-reason" className="input min-h-24 w-full" value={reason} onChange={(e) => { setReason(e.target.value); setErrors({}); }} />
          </Field>
        </form>
      )}

      {error && <p role="alert" className="error">{error}</p>}
      {confirming && (
        <div role="alert" className="notice grid gap-3">
          <p>
            {confirming === "close"
              ? `Tienes cambios sin guardar. Si cierras, se pierden; ${doc.draft ? "el borrador guardado" : "lo publicado"} no cambia.`
              : `Se elimina el borrador guardado y sus cambios. ${doc.current ? `La versión ${doc.current.number} publicada sigue vigente.` : "El documento queda sin borrador y sin publicar."}`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={confirming === "delete" ? "danger" : "primary"} disabled={busy} onClick={() => (confirming === "close" ? onCancel() : void discard())}>
              {confirming === "close" ? "Sí, cerrar sin guardar" : "Sí, eliminar borrador"}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={() => setConfirming(null)}>Seguir editando</button>
          </div>
        </div>
      )}
      {/* Durante la confirmación se ocultan las acciones originales: una sola acción destructiva visible. */}
      {!confirming && <div className="flex flex-wrap justify-between gap-3 border-t border-neutral-700 pt-5">
        <div className="flex flex-wrap gap-2">
          {/* Cerrar edición: sale sin tocar el borrador guardado. Eliminar borrador: lo borra en el servidor (DUP-06). */}
          <button type="button" className="quiet" disabled={busy} onClick={() => (dirty ? setConfirming("close") : onCancel())}>Cerrar edición</button>
          {doc.draft && <button type="button" className="danger-outline" disabled={busy} onClick={() => setConfirming("delete")}>Eliminar borrador</button>}
        </div>
        <div className="flex flex-wrap gap-2">
          {stage === "publish" && <button type="button" className="secondary" disabled={busy} onClick={() => setStage("prepare")}>Anterior</button>}
          {stage === "prepare" && <button type="button" className="secondary" disabled={busy} onClick={() => void save()}>{busy ? "Guardando…" : "Guardar y salir"}</button>}
          {stage === "prepare" && <button type="button" className="primary" disabled={busy} onClick={() => validate() && setStage("publish")}>Siguiente: revisar y publicar</button>}
          {stage === "publish" && <button type="submit" form="publish-form" className="primary" disabled={busy}>{busy ? "Publicando…" : `Publicar versión ${next}`}</button>}
        </div>
      </div>}
    </section>
  );
}
