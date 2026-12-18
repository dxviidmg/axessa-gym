"use client";

import { useRef, useState } from "react";
import { Check, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

import { useProtectedImage } from "../../../../staff-api";

// Revisión de capturas (docs/18 §18): tarjetas compactas en una fila (foto del socio, frente y
// reverso, o pasaporte), cada una con «Ampliar» y «Volver a tomar». «Capturada» solo confirma que
// existe la imagen; no es una verificación de su contenido.

export type ReviewItem = {
  key: string;
  title: string;
  path: string;
  shape: "portrait" | "card";
};

export default function CaptureReview({ items, onRetake }: { items: ReviewItem[]; onRetake: (key: string) => void }) {
  return (
    <div className="capture-review-wrap grid gap-3">
      <ul className="capture-review" aria-label="Capturas" style={{ "--review-docs": items.length - 1 } as React.CSSProperties}>
        {items.map((item) => (
          <li key={item.key}>
            <ReviewCard item={item} onRetake={() => onRetake(item.key)} />
          </li>
        ))}
      </ul>
      <p className="caption">
        <span className="font-semibold">Revisa:</span> rostro visible · documento completo · datos legibles
      </p>
    </div>
  );
}

function ReviewCard({ item, onRetake }: { item: ReviewItem; onRetake: () => void }) {
  const { url, failed } = useProtectedImage(item.path);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const headingId = `review-${item.key}`;

  function open() {
    setZoomed(false);
    dialog.current?.showModal();
  }

  return (
    <article className="capture-review-card" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="font-bold">{item.title}</h3>
        <span className="badge status-neutral">
          <Check size={14} aria-hidden /> Capturada
        </span>
      </div>

      <div className={`capture-review-preview is-${item.shape}`}>
        {failed ? (
          <p className="p-2 text-center text-xs text-neutral-400">No se pudo mostrar el archivo</p>
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={item.title} />
        ) : (
          <span className="sr-only">Cargando {item.title}</span>
        )}
      </div>

      <div className="capture-review-actions">
        <button ref={opener} type="button" className="secondary" disabled={!url} onClick={open} aria-label={`Ampliar ${item.title}`}>
          <Maximize2 size={16} aria-hidden /> Ampliar
        </button>
        <button type="button" className="secondary" onClick={onRetake} aria-label={`Volver a tomar ${item.title}`}>
          <RotateCcw size={16} aria-hidden /> Volver a tomar
        </button>
      </div>

      <dialog
        ref={dialog}
        className="capture-viewer"
        aria-labelledby={`${headingId}-viewer`}
        onClose={() => opener.current?.focus()}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="capture-viewer-bar">
          <h3 id={`${headingId}-viewer`} className="font-bold">{item.title}</h3>
          <div className="flex gap-2">
            <button type="button" className="secondary" aria-pressed={zoomed} onClick={() => setZoomed((z) => !z)}>
              {zoomed ? <ZoomOut size={16} aria-hidden /> : <ZoomIn size={16} aria-hidden />}
              {zoomed ? "Ajustar a la pantalla" : "Acercar"}
            </button>
            <button type="button" className="icon-button" aria-label="Cerrar" title="Cerrar" autoFocus onClick={() => dialog.current?.close()}>
              <X size={18} aria-hidden />
            </button>
          </div>
        </div>
        <div className={`capture-viewer-body ${zoomed ? "is-zoomed" : ""}`} tabIndex={0} aria-label={`${item.title} ampliada`}>
          {url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={item.title} />
          )}
        </div>
      </dialog>
    </article>
  );
}
