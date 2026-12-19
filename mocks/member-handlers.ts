import { delay, http, HttpResponse } from "msw";
import type { DocKind, StaffMember } from "../app/admin/staff-api";
import type { Me } from "../lib/api/types";
import { canViewIdDocuments } from "../lib/staff";
import { scenarioFor } from "./scenarios";
import { addMember, findMember, membersOf, missingDocuments, saveMember } from "./world";

// Socios y verificación de identidad (endpoints que ya existen en Django, docs/07 §2):
// GET staff/gyms/{id}/members/, GET staff/members/{id}/, POST .../verify/, .../reject/,
// .../documents/ (multipart) y GET .../documents/{docId}/file/. Datos del "mundo" simulado.

const staff = () => (scenarioFor("me").body as Partial<Me>).staff;
const canSee = (gymId: number) => {
  const s = staff();
  return s?.role === "owner" || s?.role === "superadmin" || Boolean(s?.gyms.some((g) => g.id === gymId));
};
const notFound = () => HttpResponse.json({ detail: "No encontrado." }, { status: 404 });
const forbidden = (detail: string) => HttpResponse.json({ detail }, { status: 403 });

// Fotos e identificaciones subidas en esta sesión; las de los datos simulados se dibujan.
const uploads = new Map<number, Blob>();
const KIND_TEXT: Record<DocKind, string> = { photo: "FOTO", ine_front: "INE FRENTE", ine_back: "INE REVERSO", passport: "PASAPORTE" };
function sampleImage(member: StaffMember, kind: DocKind): Blob {
  const initials0 = member.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  // La fotografía es vertical (3:4), como la que se toma en mostrador.
  if (kind === "photo")
    return new Blob(
      [`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#e9e9e9"/><circle cx="150" cy="150" r="70" fill="#c9c9c9"/><rect x="70" y="240" width="160" height="120" rx="60" fill="#c9c9c9"/><text x="150" y="165" font-family="Arial" font-size="40" text-anchor="middle" fill="#444">${initials0}</text><text x="150" y="385" font-family="Arial" font-size="14" text-anchor="middle" fill="#666">FOTO · SIMULADO</text></svg>`],
      { type: "image/svg+xml" },
    );
  const initials = member.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" rx="18" fill="#e9e9e9"/><circle cx="110" cy="140" r="62" fill="#c9c9c9"/><text x="110" y="156" font-family="Arial" font-size="40" text-anchor="middle" fill="#444">${initials}</text><text x="200" y="110" font-family="Arial" font-size="22" fill="#222">${member.name}</text><text x="200" y="150" font-family="Arial" font-size="16" fill="#666">${KIND_TEXT[kind]} · SIMULADO</text><text x="200" y="185" font-family="Arial" font-size="14" fill="#888">No es un documento real</text></svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}

const member = (params: { id?: unknown }) => findMember(Number(params.id));

export const memberHandlers = [
  http.get("*/api/staff/gyms/:gymId/member-payment-statuses/", ({ params }) => {
    const gymId = Number(params.gymId);
    if (!canSee(gymId) || staff()?.role === "superadmin") return forbidden("No tienes acceso a estos estados.");
    const scenario = scenarioFor("member-payment-statuses");
    if (scenario.status !== 200) return HttpResponse.json(scenario.body as Record<string, unknown>, { status: scenario.status });
    const samples = scenario.body as { member_id: number; status: string }[];
    return HttpResponse.json(samples.length ? membersOf(gymId).map((m, i) => ({ member_id: m.member_id, status: samples[i % samples.length].status })) : []);
  }),
  http.get("*/api/staff/gyms/:gymId/members/", async ({ params, request }) => {
    await delay(250);
    const gymId = Number(params.gymId);
    if (!canSee(gymId)) return forbidden("No tienes acceso a esta sucursal.");
    // ?verification=pending → cola de "Por verificar".
    const status = new URL(request.url).searchParams.get("verification");
    return HttpResponse.json(membersOf(gymId).filter((m) => !status || m.verification_status === status));
  }),
  // Alta en mostrador (ADM-101): el correo no se envía en la demo.
  http.post("*/api/staff/gyms/:gymId/members/", async ({ params, request }) => {
    await delay(300);
    const gymId = Number(params.gymId);
    if (!canSee(gymId) || staff()?.role === "superadmin") return forbidden("El alta la hace el personal de la sucursal.");
    const input = (await request.json().catch(() => ({}))) as { email?: string; first_name?: string; last_name?: string; phone?: string; plan_id?: number | null };
    const email = (input.email ?? "").trim().toLowerCase();
    const fields: Record<string, string[]> = {};
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fields.email = ["Escribe un correo válido."];
    if (!input.first_name?.trim()) fields.first_name = ["Este campo es obligatorio."];
    if (!input.last_name?.trim()) fields.last_name = ["Este campo es obligatorio."];
    if (input.phone && !/^\d{10}$/.test(input.phone)) fields.phone = ["Usa 10 dígitos, sin espacios."];
    if (Object.keys(fields).length)
      return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos capturados.", detail: { fields } }, { status: 400 });
    const existing = membersOf(gymId).find((m) => m.email.toLowerCase() === email);
    if (existing)
      return HttpResponse.json({ code: "MEMBER_ALREADY_ENROLLED", message: "Esa persona ya tiene una membresía en esta sucursal.", detail: { member_id: existing.member_id } }, { status: 409 });
    const first = input.first_name!.trim(), last = input.last_name!.trim();
    const m = addMember(gymId, {
      gym: { id: gymId, name: membersOf(gymId)[0]?.gym.name ?? "Sucursal" }, name: `${first} ${last}`, first_name: first, last_name: last,
      birth_date: null, email, phone: input.phone ?? "", verification_status: "pending", verified_at: null, rejected_at: null,
      rejection_reason: "", created_at: new Date().toISOString(), documents: [], missing_documents: ["photo", "identification"],
    });
    return HttpResponse.json({
      member_id: m.member_id, email, name: m.name, plan: input.plan_id ? { id: input.plan_id, name: "Plan elegido" } : null,
      has_account: false, invited_at: new Date().toISOString(), verification_status: "pending",
    }, { status: 201 });
  }),
  http.post("*/api/staff/members/:id/invite/", async ({ params }) => {
    await delay(200);
    const m = member(params);
    if (!m) return notFound();
    return HttpResponse.json({ member_id: m.member_id, email: m.email, name: m.name, plan: null, has_account: false,
      invited_at: new Date().toISOString(), verification_status: m.verification_status });
  }),
  http.get("*/api/staff/members/:id/", async ({ params }) => {
    await delay(200);
    const m = member(params);
    if (!m) return notFound();
    return canSee(m.gym.id) ? HttpResponse.json(m) : forbidden("No tienes acceso a este socio.");
  }),
  http.post("*/api/staff/members/:id/documents/", async ({ params, request }) => {
    await delay(300);
    const m = member(params);
    if (!m) return notFound();
    if (staff()?.role === "superadmin") return forbidden("La captura la hace el personal de la sucursal.");
    const form = await request.formData().catch(() => null);
    const kind = form?.get("kind") as DocKind | null;
    const file = form?.get("file");
    if (!kind || !(kind in KIND_TEXT)) return HttpResponse.json({ kind: ["Tipo de documento inválido."] }, { status: 400 });
    if (!(file instanceof Blob) || !file.type.startsWith("image/")) return HttpResponse.json({ file: ["Sube una imagen."] }, { status: 400 });
    const id = Date.now();
    uploads.set(id, file);
    // Un documento por tipo: el nuevo reemplaza al anterior.
    const documents = [...m.documents.filter((d) => d.kind !== kind), { id, kind, created_at: new Date().toISOString() }];
    const next = { ...m, documents, missing_documents: missingDocuments(documents) };
    saveMember(next);
    return HttpResponse.json(next, { status: 201 });
  }),
  http.get("*/api/staff/members/:id/documents/:docId/file/", async ({ params }) => {
    await delay(150);
    const m = member(params);
    const doc = m?.documents.find((d) => d.id === Number(params.docId));
    if (!m || !doc) return notFound();
    const role = staff()?.role;
    if (role && doc.kind !== "photo" && !canViewIdDocuments(role, m.verification_status === "verified"))
      return forbidden("Recepción no consulta la identificación de un socio ya validado.");
    const blob = uploads.get(doc.id) ?? sampleImage(m, doc.kind);
    return new HttpResponse(blob, { headers: { "Content-Type": blob.type } });
  }),
  // Confirmar o corregir datos personales en la primera visita (docs/19, propuesta).
  http.patch("*/api/staff/members/:id/", async ({ params, request }) => {
    await delay(250);
    const m = member(params);
    if (!m) return notFound();
    if (!canSee(m.gym.id) || staff()?.role === "superadmin") return forbidden("No puedes editar a este socio.");
    const input = (await request.json().catch(() => ({}))) as Record<string, string>;
    const fields: Record<string, string> = {};
    if (!input.first_name?.trim()) fields.first_name = "Escribe el nombre como aparece en la identificación.";
    if (!input.last_name?.trim()) fields.last_name = "Escribe los apellidos.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.birth_date ?? "") || input.birth_date >= new Date().toISOString().slice(0, 10)) fields.birth_date = "Elige la fecha de nacimiento.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email ?? "")) fields.email = "Escribe un correo válido.";
    if (!/^\d{10}$/.test(input.phone ?? "")) fields.phone = "El teléfono debe tener 10 dígitos.";
    if (Object.keys(fields).length) return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos.", detail: { fields } }, { status: 400 });
    const first = input.first_name.trim();
    const last = input.last_name.trim();
    const next: StaffMember = { ...m, first_name: first, last_name: last, name: `${first} ${last}`, birth_date: input.birth_date, email: input.email.trim().toLowerCase(), phone: input.phone };
    saveMember(next);
    return HttpResponse.json(next);
  }),
  http.post("*/api/staff/members/:id/verify/", async ({ params }) => {
    await delay(300);
    const m = member(params);
    if (!m) return notFound();
    if (staff()?.role === "superadmin") return forbidden("La validación la hace el personal de la sucursal.");
    if (m.missing_documents.length)
      return HttpResponse.json({ detail: m.missing_documents.includes("photo") ? "Falta la fotografía del socio." : "Falta la identificación (INE por ambos lados o pasaporte)." }, { status: 400 });
    const next: StaffMember = { ...m, verification_status: "verified", verified_at: new Date().toISOString(), rejected_at: null, rejection_reason: "" };
    saveMember(next);
    return HttpResponse.json(next);
  }),
  http.post("*/api/staff/members/:id/reject/", async ({ params, request }) => {
    await delay(300);
    const m = member(params);
    if (!m) return notFound();
    // RN-16: rechazar es de gerente o propietario.
    if (!["owner", "manager"].includes(staff()?.role ?? "")) return forbidden("Solo el gerente o el propietario pueden rechazar una identidad.");
    const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
    if (!reason) return HttpResponse.json({ reason: ["Elige un motivo."] }, { status: 400 });
    const next: StaffMember = { ...m, verification_status: "rejected", rejected_at: new Date().toISOString(), verified_at: null, rejection_reason: reason };
    saveMember(next);
    return HttpResponse.json(next);
  }),
];
