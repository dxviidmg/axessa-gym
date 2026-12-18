"use client";

import { useId, useState, type ReactNode } from "react";
import { Info as InfoIcon } from "lucide-react";

// Piezas de formulario del portal: etiqueta con botón ⓘ, ayuda, error ligado al campo y
// opciones como tarjetas (título + explicación). Los campos empiezan vacíos (D-53).

export function Field({
  id,
  label,
  info,
  hint,
  error,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  info?: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid content-start gap-2">
      <div className="flex items-center gap-2">
        <label className="label" htmlFor={id}>
          {label}
          {optional && <span className="caption"> (opcional)</span>}
        </label>
        {info && <InfoButton open={open} onToggle={() => setOpen(!open)} label={label} controls={`${id}-info`} />}
      </div>
      {info && open && (
        <p id={`${id}-info`} className="caption rounded-lg border border-neutral-700 p-3">
          {info}
        </p>
      )}
      {children}
      {hint && <p className="caption">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="error">
          {error}
        </p>
      )}
    </div>
  );
}

function InfoButton({ open, onToggle, label, controls }: { open: boolean; onToggle: () => void; label: string; controls: string }) {
  return (
    <button
      type="button"
      className="quiet inline-flex min-h-8 min-w-8 items-center justify-center p-1"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={`Qué es: ${label}`}
      title="Más información"
      onClick={onToggle}
    >
      <InfoIcon size={16} aria-hidden />
    </button>
  );
}

export function Choice<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  error,
  info,
  disabled = false,
}: {
  legend: string;
  name: string;
  value: T | "";
  options: { value: T; title: string; text?: string }[];
  onChange: (value: T) => void;
  error?: string;
  info?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const infoId = useId();
  return (
    <fieldset className="grid gap-3" aria-invalid={Boolean(error)}>
      <div className="flex items-center gap-2">
        <legend className="label">{legend}</legend>
        {info && <InfoButton open={open} onToggle={() => setOpen(!open)} label={legend} controls={infoId} />}
      </div>
      {info && open && (
        <p id={infoId} className="caption rounded-lg border border-neutral-700 p-3">
          {info}
        </p>
      )}
      <div className={`grid gap-3 ${options.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {options.map((option) => (
          <label key={option.value} className={`card flex items-start gap-3 ${disabled ? "opacity-70" : "cursor-pointer"}`}>
            <input type="radio" className="mt-1" name={name} value={option.value} checked={value === option.value} disabled={disabled} onChange={() => onChange(option.value)} />
            <span>
              <span className="block font-semibold">{option.title}</span>
              {option.text && <span className="caption mt-1 block">{option.text}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}

export const YES_NO = [
  { value: "yes" as const, title: "Sí" },
  { value: "no" as const, title: "No" },
];
