import type { LegalDocument, LegalDocumentKind, LegalDraft, LegalDraftInput, LegalFormat, LegalVersion, Plan } from "./api/types";

// Contrato, aviso de privacidad y políticas por sucursal (D-57, docs/10).
// Axessa publica y registra aceptaciones; el contenido lo entregan el gimnasio y su abogado.

export const KIND_INFO: Record<LegalDocumentKind, { accepted: string; impact: string }> = {
  privacy: {
    accepted: "Se acepta antes de capturar la identificación y la foto del socio.",
    impact:
      "Aplica a registros nuevos. A los usuarios actuales se les enviará un correo para que lo vuelvan a aceptar, en línea o firmando en recepción. El correo no cuenta como aceptación.",
  },
  contract: {
    accepted: "Se acepta en el checkout, al contratar y pagar.",
    impact:
      "Aplica a contrataciones nuevas. Los socios actuales conservan la versión que aceptaron y los checkouts abiertos conservan la que se les presentó.",
  },
  policy: {
    accepted: "Cuándo y si se acepta por separado está por definir.",
    impact: "Aplica desde su publicación. La versión anterior queda en el historial.",
  },
};

export type SectionForm = { heading: string; body: string };
export type DraftForm = { format: LegalFormat | ""; sections: SectionForm[]; revocation: string; priceChange: string };

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

// "planId:changeId" del cambio de precio ligado, o "" si no acompaña ninguno.
const priceKey = (planId: number, changeId: number) => `${planId}:${changeId}`;

export function draftForm(doc: LegalDocument): DraftForm {
  const source = doc.draft ?? doc.current;
  const sections = source?.sections.map((s) => ({ ...s })) ?? [];
  return {
    format: source?.format ?? "",
    sections: sections.length ? sections : [{ heading: "", body: "" }],
    revocation: source?.revocation_business_days?.toString() ?? "",
    priceChange: doc.draft?.price_change ? priceKey(doc.draft.price_change.plan_id, doc.draft.price_change.change_id) : "",
  };
}

// `hasFile`: el borrador ya tiene su PDF en el servidor (se sube aparte).
export function draftErrors(form: DraftForm, kind: LegalDocumentKind, hasFile = false): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.format) errors.format = "Elige cómo vas a cargar el documento.";
  if (form.format === "pdf" && !hasFile) errors.file = "Sube el PDF del documento.";
  if (form.format === "sections") {
    if (!form.sections.length) errors.sections = "Agrega al menos una sección.";
    form.sections.forEach((section, index) => {
      if (!section.heading.trim()) errors[`heading-${index}`] = "Escribe el título de la sección.";
      if (!section.body.trim()) errors[`body-${index}`] = "Escribe el texto de la sección.";
    });
  }
  if (kind === "contract" && !/^\d+$/.test(form.revocation.trim())) errors.revocation = "Escribe los días hábiles (0 o más).";
  return errors;
}

export function draftInput(form: DraftForm, kind: LegalDocumentKind): LegalDraftInput {
  const [planId, changeId] = form.priceChange.split(":").map(Number);
  return {
    format: form.format as LegalFormat,
    sections: form.format === "pdf" ? [] : form.sections.map((s) => ({ heading: s.heading.trim(), body: s.body.trim() })),
    revocation_business_days: kind === "contract" ? Number(form.revocation) : null,
    price_change: kind === "contract" && form.priceChange ? { plan_id: planId, change_id: changeId } : null,
  };
}

// Cambios de precio programados que todavía no tienen contrato publicado (D-57).
export function pendingPriceChanges(plans: Plan[]) {
  return plans
    .filter((plan) => plan.scheduled_price_change && plan.scheduled_price_change.contract_version === null)
    .map((plan) => ({ key: priceKey(plan.id, plan.scheduled_price_change!.id), plan, change: plan.scheduled_price_change! }));
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const formatDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

export const versionLine = (v: LegalVersion) => `Versión ${v.number} · ${formatDateTime(v.published_at)} · ${v.published_by}`;

// Lo que falta para poder activar la sucursal y vender.
export const missingRequired = (docs: LegalDocument[]) => docs.filter((doc) => doc.required && !doc.current);

// Validación previa a subir: el servidor vuelve a revisar tipo, tamaño y contenido.
export function pdfError(file: { name: string; type: string; size: number }): string | null {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "El archivo debe ser PDF.";
  if (file.size > MAX_PDF_BYTES) return "El PDF pesa más de 10 MB. Comprímelo o divídelo.";
  if (file.size === 0) return "El archivo está vacío.";
  return null;
}

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const fileUrl = (gymId: number, docId: number, fileId: number) => `staff/gyms/${gymId}/legal-documents/${docId}/files/${fileId}/`;

// El owner confirma que el archivo corresponde al documento si es PDF o lo preparó Axessa (D-58).
export const needsConfirmation = (draft: Pick<LegalDraft, "format" | "assisted"> | null, format: DraftForm["format"]) =>
  format === "pdf" || Boolean(draft?.assisted);
