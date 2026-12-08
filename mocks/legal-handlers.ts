import { delay, http, HttpResponse } from 'msw';
import type { LegalDocument, LegalDraftInput, LegalFile, LegalVersion, Me } from '../lib/api/types';
import { draftErrors, MAX_PDF_BYTES, needsConfirmation } from '../lib/legal-docs';
import { activeScenario, gymScenario, gymScenarioName, scenarioFor } from './scenarios';
import { linkContractToPriceChange, mockPlans } from './plan-guest-handlers';

// Documentos legales simulados (D-57). Se guardan en este navegador por escenario y sucursal.
// No envían correos ni registran firmas reales: solo muestran cómo responde el contrato.
const key = (gymId: number) => `mock:legal:${activeScenario('me')}:${gymScenarioName('legal-documents', gymId)}:${gymId}`;

export function mockLegalDocuments(gymId: number): LegalDocument[] | null {
  const scenario = gymScenario('legal-documents', gymId);
  if (scenario.status !== 200) return null;
  try { const saved = localStorage.getItem(key(gymId)); if (saved) return JSON.parse(saved); } catch {}
  return structuredClone(scenario.body) as LegalDocument[];
}
function save(gymId: number, docs: LegalDocument[]) { try { localStorage.setItem(key(gymId), JSON.stringify(docs)); } catch {} }
const scenarioError = () => { const s = scenarioFor('legal-documents'); return s.status === 200 ? null : HttpResponse.json(s.body as object, { status: s.status }); };
const fail = (status: number, code: string, message: string, fields?: Record<string, string>) =>
  HttpResponse.json({ code, message, detail: fields ? { fields } : null }, { status });
function me() { return scenarioFor('me').body as Partial<Me>; }
const isOwner = () => me().staff?.role === 'owner';
const isSuperadmin = () => me().staff?.role === 'superadmin';

// Archivos subidos en esta sesión (se pierden al recargar; los de los escenarios se generan).
const files = new Map<number, Blob>();
const allFiles = (docs: LegalDocument[]) => docs.flatMap(d => [d.draft?.file, ...d.history.map(v => v.file)]).filter(Boolean) as LegalFile[];

// PDF mínimo de una página con un texto, para previsualizar los escenarios.
function samplePdf(text: string): Blob {
  const safe = text.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, '');
  const stream = `BT /F1 18 Tf 72 720 Td (${safe}) Tj 0 -28 Td /F1 11 Tf (PDF de ejemplo generado por los mocks. No es un documento real.) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

async function describeFile(file: File, id: number): Promise<LegalFile> {
  const bytes = await file.arrayBuffer();
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
  const text = new TextDecoder('latin1').decode(bytes);
  const pages = (text.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  return { id, name: file.name, size_bytes: file.size, sha256: hash, pages: pages || null, text_searchable: pages ? /\/Font/.test(text) : null, uploaded_at: new Date().toISOString(), uploaded_by: author() };
}
const author = () => (isSuperadmin() ? 'Axessa · ' : '') + ([me().first_name, me().last_name].filter(Boolean).join(' ') || 'Owner');

function update(gymId: number, docId: unknown, change: (doc: LegalDocument) => LegalDocument | Response) {
  const docs = mockLegalDocuments(gymId) ?? [];
  const doc = docs.find(d => d.id === Number(docId));
  if (!doc) return fail(404, 'NOT_FOUND', 'No encontramos el documento.');
  const next = change(doc);
  if (next instanceof Response) return next;
  save(gymId, docs.map(d => d.id === next.id ? next : d));
  return HttpResponse.json(next);
}

export const legalHandlers = [
  http.get('*/api/staff/gyms/:gymId/legal-documents/', async ({ params }) => {
    await delay(200);
    return scenarioError() ?? HttpResponse.json(mockLegalDocuments(Number(params.gymId)));
  }),
  http.post('*/api/staff/gyms/:gymId/legal-documents/', async ({ params, request }) => {
    await delay(200); const gymId = Number(params.gymId);
    const failed = scenarioError(); if (failed) return failed;
    if (!isOwner() && !isSuperadmin()) return fail(403, 'FORBIDDEN', 'No puedes agregar políticas.');
    const { title } = await request.json().catch(() => ({})) as { title?: string };
    if (!title?.trim()) return fail(400, 'VALIDATION_ERROR', 'Escribe el nombre.', { title: 'Escribe el nombre de la política.' });
    const docs = mockLegalDocuments(gymId) ?? [];
    const doc: LegalDocument = { id: Math.max(0, ...docs.map(d => d.id)) + 1, kind: 'policy', title: title.trim(), required: false, current: null, draft: null, history: [], reacceptance: null };
    save(gymId, [...docs, doc]);
    return HttpResponse.json(doc, { status: 201 });
  }),
  http.put('*/api/staff/gyms/:gymId/legal-documents/:docId/draft/', async ({ params, request }) => {
    await delay(200); const gymId = Number(params.gymId);
    const failed = scenarioError(); if (failed) return failed;
    if (!isOwner()) return fail(403, 'FORBIDDEN', 'Solo el propietario prepara documentos.');
    const input = await request.json().catch(() => null) as LegalDraftInput | null;
    return update(gymId, params.docId, doc => {
      const format = (input?.format ?? '') as 'pdf' | 'sections' | '';
      const form = { format, sections: input?.sections ?? [], revocation: input?.revocation_business_days?.toString() ?? '', priceChange: '' };
      const errors = draftErrors(form, doc.kind, Boolean(doc.draft?.file));
      if (Object.keys(errors).length) return fail(400, 'VALIDATION_ERROR', 'Revisa el documento.', errors);
      let price_change = null;
      if (doc.kind === 'contract' && input!.price_change) {
        const plan = mockPlans(gymId).find(p => p.id === input!.price_change!.plan_id);
        const change = plan?.scheduled_price_change;
        if (!plan || !change || change.id !== input!.price_change.change_id) return fail(400, 'VALIDATION_ERROR', 'Ese cambio de precio ya no está programado.', { priceChange: 'Elige otro cambio de precio.' });
        price_change = { plan_id: plan.id, plan_name: plan.name, change_id: change.id, new_price: change.new_price, effective_date: change.effective_date };
      }
      return { ...doc, draft: { format: input!.format, sections: input!.format === 'pdf' ? [] : input!.sections, file: input!.format === 'pdf' ? doc.draft!.file : null, assisted: doc.draft?.assisted ?? false, revocation_business_days: doc.kind === 'contract' ? input!.revocation_business_days : null, price_change, updated_at: new Date().toISOString(), updated_by: author() } };
    });
  }),
  http.delete('*/api/staff/gyms/:gymId/legal-documents/:docId/draft/', async ({ params }) => {
    await delay(200);
    if (!isOwner()) return fail(403, 'FORBIDDEN', 'Solo el propietario descarta borradores.');
    return scenarioError() ?? update(Number(params.gymId), params.docId, doc => ({ ...doc, draft: null }));
  }),
  http.post('*/api/staff/gyms/:gymId/legal-documents/:docId/draft/file/', async ({ params, request }) => {
    await delay(400); const gymId = Number(params.gymId);
    const failed = scenarioError(); if (failed) return failed;
    if (!isOwner() && !isSuperadmin()) return fail(403, 'FORBIDDEN', 'No puedes subir documentos.');
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) return fail(400, 'INVALID_FILE', 'Adjunta un archivo.', { file: 'Adjunta un PDF.' });
    const head = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
    if (head !== '%PDF-') return fail(400, 'INVALID_FILE', 'El archivo no es un PDF válido.', { file: 'El archivo no es un PDF válido.' });
    if (file.size > MAX_PDF_BYTES) return fail(400, 'INVALID_FILE', 'El PDF pesa más de 10 MB.', { file: 'El PDF pesa más de 10 MB.' });
    const docs = mockLegalDocuments(gymId) ?? [];
    const id = Math.max(100, ...allFiles(docs).map(f => f.id), ...files.keys()) + 1;
    files.set(id, file);
    const meta = await describeFile(file, id);
    return update(gymId, params.docId, doc => ({
      ...doc,
      draft: {
        format: 'pdf', sections: [], file: meta, assisted: isSuperadmin(),
        revocation_business_days: doc.draft?.revocation_business_days ?? doc.current?.revocation_business_days ?? null,
        price_change: doc.draft?.price_change ?? null, updated_at: meta.uploaded_at, updated_by: meta.uploaded_by,
      },
    }));
  }),
  http.get('*/api/staff/gyms/:gymId/legal-documents/:docId/files/:fileId/', async ({ params }) => {
    await delay(200);
    const doc = (mockLegalDocuments(Number(params.gymId)) ?? []).find(d => d.id === Number(params.docId));
    const meta = doc && allFiles([doc]).find(f => f.id === Number(params.fileId));
    if (!doc || !meta) return fail(404, 'NOT_FOUND', 'No encontramos el archivo.');
    const blob = files.get(meta.id) ?? samplePdf(`${doc.title} - ${meta.name}`);
    return new HttpResponse(blob, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${meta.name}"` } });
  }),
  http.post('*/api/staff/gyms/:gymId/legal-documents/:docId/publish/', async ({ params, request }) => {
    await delay(300); const gymId = Number(params.gymId);
    const failed = scenarioError(); if (failed) return failed;
    if (!isOwner()) return fail(403, 'FORBIDDEN', 'Solo el propietario publica documentos.');
    const { reason, file_confirmed } = await request.json().catch(() => ({})) as { reason?: string; file_confirmed?: boolean };
    if (!reason?.trim()) return fail(400, 'VALIDATION_ERROR', 'Escribe el motivo.', { reason: 'Escribe el motivo de la publicación.' });
    return update(gymId, params.docId, doc => {
      if (!doc.draft) return fail(409, 'NO_DRAFT', 'No hay un borrador para publicar.');
      if (doc.draft.format === 'pdf' && !doc.draft.file) return fail(400, 'VALIDATION_ERROR', 'Sube el PDF antes de publicar.', { file: 'Sube el PDF.' });
      if (needsConfirmation(doc.draft, doc.draft.format) && !file_confirmed)
        return fail(400, 'VALIDATION_ERROR', 'Confirma que el archivo corresponde a este documento.', { file_confirmed: 'Confirma que revisaste el archivo.' });
      const version: LegalVersion = {
        number: (doc.current?.number ?? 0) + 1, published_at: new Date().toISOString(), published_by: author(), reason: reason.trim(),
        format: doc.draft.format, sections: doc.draft.sections, file: doc.draft.file, revocation_business_days: doc.draft.revocation_business_days, price_change: doc.draft.price_change, acceptances_count: 0,
      };
      if (version.price_change) linkContractToPriceChange(gymId, version.price_change.plan_id, version.price_change.change_id, version.number);
      // Privacidad: quienes aceptaron la versión anterior quedan pendientes de volver a aceptar.
      const users = doc.kind === 'privacy' && doc.current ? doc.history.reduce((total, v) => total + v.acceptances_count, 0) : 0;
      return {
        ...doc, current: version, draft: null, history: [version, ...doc.history],
        reacceptance: users ? { version_number: version.number, users_total: users, notified: users, accepted_online: 0, signed_at_desk: 0, pending: users } : doc.kind === 'privacy' ? null : doc.reacceptance,
      };
    });
  }),
];
