"use client";

import { AlertTriangle, CheckCircle2, Info, MinusCircle, Search, XCircle, type LucideIcon } from "lucide-react";

// Piezas compartidas del tema del portal (docs/16 §5 y §7).

export type Tone = "success" | "error" | "warning" | "info" | "neutral";

const ICON: Record<Tone, LucideIcon> = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info, neutral: MinusCircle };

// Etiqueta de estado: color semántico fijo + texto explícito + icono (nunca solo color).
export function StatusBadge({ tone, children, icon = true }: { tone: Tone; children: React.ReactNode; icon?: boolean }) {
  const Icon = ICON[tone];
  return (
    <span className={`badge status-${tone}`}>
      {icon && <Icon size={14} aria-hidden />}
      {children}
    </span>
  );
}

// Tono de un estado escrito por las pantallas de vista previa (bitácora, pagos, áreas…).
// Una cancelación terminada es neutral; "pendiente" es atención; "sin información" nunca es éxito.
export function toneOf(status: string | undefined | null): Tone {
  const s = (status ?? "").toLowerCase();
  if (/^(activo|activa|pagado|paid|autorizado|validado|al corriente|current|en línea|asignada|disponible)/.test(s)) return "success";
  if (/(rechazad|fall|failed|suspendid|no devuelta|sin respuesta|error)/.test(s)) return "error";
  if (/(pendiente|pending|requires_action|en gracia|espera|por validar|en preparación|borrador sin)/.test(s)) return "warning";
  if (/(programad|procesando|en curso)/.test(s)) return "info";
  return "neutral";
}

// Buscador: etiqueta visible, lupa y "Limpiar" cuando hay texto.
export function SearchField({
  id,
  label,
  value,
  onChange,
  placeholder,
  hideLabel = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hideLabel?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "label"}>
        {label}
      </label>
      <div className="search-field">
        <Search size={18} aria-hidden />
        <input id={id} type="search" className="input" value={value} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
        {value && (
          <button type="button" onClick={() => onChange("")} aria-label={`Limpiar ${label.toLowerCase()}`}>
            Limpiar
          </button>
        )}
      </div>
    </div>
  );
}
