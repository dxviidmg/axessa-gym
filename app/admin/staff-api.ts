"use client";

import { useCallback, useEffect, useState } from "react";

import { useAppSession } from "../session-context";

// Transporte común (docs/14 §4): con Clerk usa su token y el backend configurado; en la demo local
// usa el prefijo /__demo_api__ que solo responde el simulador, sin Authorization real.
// Con 401: inicio de sesión real o, en la demo, la entrada de la demo.
export function useStaffApi() {
  const { getToken, apiBase: API, onUnauthorized } = useAppSession();

  return useCallback(
    async <T = unknown>(path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      const token = await getToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      // JSON salvo multipart: el navegador pone el boundary.
      if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type"))
        headers.set("Content-Type", "application/json");
      const res = await fetch(`${API}/api/${path}`, { ...init, headers });
      if (res.status === 401) {
        onUnauthorized();
        return new Promise<never>(() => {});
      }
      const body = (await res.json().catch(() => null)) as T | null;
      return { res, body };
    },
    [getToken, API, onUnauthorized],
  );
}

// Los documentos no tienen URL publica: se piden con el token y se muestran como blob.
export function useProtectedImage(path: string) {
  const { getToken, apiBase: API } = useAppSession();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let revoked: string | null = null;
    let current = true;
    (async () => {
      try {
        const token = await getToken();
        const res = await fetch(`${API}/api/${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        if (!res.ok) throw new Error();
        const href = URL.createObjectURL(await res.blob());
        if (current) {
          revoked = href;
          setUrl(href);
        } else URL.revokeObjectURL(href);
      } catch {
        if (current) setFailed(true);
      }
    })();
    return () => {
      current = false;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [path, getToken, API]);

  return { url, failed };
}

export type Verification = "pending" | "verified" | "rejected";

export type StaffMember = {
  member_id: number;
  gym: { id: number; name: string };
  name: string;
  // Datos personales que se confirman o corrigen en la primera visita (docs/19). Opcionales
  // mientras el backend no los exponga en todas las respuestas.
  first_name?: string;
  last_name?: string;
  birth_date?: string | null;
  email: string;
  phone: string;
  verification_status: Verification;
  verified_at: string | null;
  rejected_at: string | null;
  rejection_reason: string;
  created_at?: string;
  documents: { id: number; kind: DocKind; created_at: string }[];
  missing_documents: ("photo" | "identification")[];
};

export type DocKind = "photo" | "ine_front" | "ine_back" | "passport";

export const DOC_LABEL: Record<DocKind, string> = {
  photo: "Fotografía",
  ine_front: "INE (frente)",
  ine_back: "INE (reverso)",
  passport: "Pasaporte",
};

// Catalogo de motivos de rechazo (RN-16). Debe coincidir con Member.RejectionReason.
export const REJECTION_REASONS: Record<string, string> = {
  no_coincide: "La persona no coincide con la identificación",
  suplantacion: "Sospecha de suplantación",
  documento_alterado: "Documento alterado o falso",
  otro: "Otro motivo",
};

export const dateMx = (iso: string) =>
  new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
