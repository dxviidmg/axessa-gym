"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ImageUp, RotateCcw } from "lucide-react";

type Props = {
  title: string;
  hint: string;
  // "card": identificación (marco de tarjeta 1.58:1). "face": fotografía del socio (óvalo, 3:4).
  guide: "card" | "face";
  // Lado de la identificación para la animación de ejemplo: el reverso muestra la credencial
  // volteándose y su parte trasera (código de barras, QR y líneas de lectura).
  side?: "front" | "back";
  tips: string[];
  uploading: boolean;
  error: string | null;
  onUse: (file: File) => void;
  // Recaptura desde la revisión (docs/18 §18): cancelar conserva la imagen anterior.
  onCancel?: () => void;
};

// Cámara real con guía de encuadre (docs/19). El recorte guardado es exactamente el área visible.
// Antes de abrir la cámara se muestra una animación de cómo colocar la INE o el rostro y los
// consejos de captura; con la cámara abierta, el marco de la tarjeta o el óvalo del rostro.
export default function Capture({ title, hint, guide, side = "front", tips, uploading, error, onUse, onCancel }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [shot, setShot] = useState<{ file: File; url: string } | null>(null);
  const ratio = guide === "face" ? 3 / 4 : 1.58;
  const facing = guide === "face" ? "user" : "environment";

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setActive(false);
  }, []);

  useEffect(() => stop, [stop]);
  useEffect(
    () => () => {
      if (shot) URL.revokeObjectURL(shot.url);
    },
    [shot],
  );

  async function start() {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("Este navegador no permite usar la cámara aquí. Elige una foto del dispositivo.");
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1920 } },
        audio: false,
      });
      setActive(true);
    } catch {
      setCamError("No pudimos abrir la cámara. Permite el acceso en el navegador o elige una foto del dispositivo.");
    }
  }

  useEffect(() => {
    if (active && video.current && stream.current) {
      video.current.srcObject = stream.current;
      void video.current.play();
    }
  }, [active]);

  function take() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    // Área visible del <video> con object-cover dentro del marco.
    const frameW = v.clientWidth;
    const frameH = v.clientHeight;
    const scale = Math.max(frameW / v.videoWidth, frameH / v.videoHeight);
    const sw = frameW / scale;
    const sh = frameH / scale;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // La cámara frontal se ve en espejo; la foto se guarda sin espejo.
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stop();
        const file = new File([blob], "captura.jpg", { type: "image/jpeg" });
        setShot({ file, url: URL.createObjectURL(file) });
      },
      "image/jpeg",
      0.9,
    );
  }

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) setShot({ file, url: URL.createObjectURL(file) });
  }

  return (
    <section className="grid gap-4" aria-labelledby="capture-title">
      <div>
        <h2 id="capture-title" className="font-display text-[1.75rem] font-medium">
          {title}
        </h2>
        <p className="caption mt-1">{hint}</p>
      </div>

      <div className={`capture-frame ${guide === "face" ? "is-face" : "is-card"}`} style={{ aspectRatio: String(ratio) }}>
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt={`Vista previa: ${title}`} className="h-full w-full object-contain" />
        ) : active ? (
          <>
            <video ref={video} playsInline muted className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} aria-label="Cámara" />
            {guide === "card" ? <CardOverlay /> : <FaceOverlay />}
          </>
        ) : guide === "card" ? (
          side === "back" ? <CardBackDemo /> : <CardDemo />
        ) : (
          <FaceDemo />
        )}
      </div>

      {!shot && (
        <ul className="grid gap-2" aria-label="Para una buena captura">
          {tips.map((tip) => (
            <li key={tip} className="flex items-start gap-2 text-sm">
              <CheckCircle2 size={18} aria-hidden className="mt-0.5 shrink-0" />
              {tip}
            </li>
          ))}
        </ul>
      )}

      {(camError || error) && (
        <p role="alert" className="error">
          {camError ?? error}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {shot ? (
          <>
            <button type="button" className="primary" disabled={uploading} onClick={() => onUse(shot.file)}>
              {uploading ? "Guardando…" : "Usar esta foto"}
            </button>
            <button type="button" className="secondary" disabled={uploading} onClick={() => setShot(null)}>
              <RotateCcw size={18} aria-hidden /> Repetir
            </button>
          </>
        ) : active ? (
          <>
            <button type="button" className="primary" onClick={take}>
              <Camera size={18} aria-hidden /> Tomar foto
            </button>
            <button type="button" className="secondary" onClick={stop}>
              Cerrar cámara
            </button>
          </>
        ) : (
          <>
            <button type="button" className="primary" onClick={() => void start()}>
              <Camera size={18} aria-hidden /> Abrir cámara
            </button>
            <label className="secondary">
              <ImageUp size={18} aria-hidden /> Elegir foto
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} />
            </label>
          </>
        )}
      </div>

      {onCancel && (
        <button
          type="button"
          className="quiet w-fit"
          disabled={uploading}
          onClick={() => {
            stop();
            onCancel();
          }}
        >
          Cancelar y conservar la captura anterior
        </button>
      )}
    </section>
  );
}

// ---- Guías con la cámara abierta ----

function CardOverlay() {
  return (
    <div aria-hidden className="capture-overlay">
      <div className="capture-card-guide">
        <span className="capture-corner tl" />
        <span className="capture-corner tr" />
        <span className="capture-corner bl" />
        <span className="capture-corner br" />
        <span className="capture-scan" />
      </div>
      <p className="capture-chip">Alinea la identificación con el marco</p>
    </div>
  );
}

function FaceOverlay() {
  return (
    <div aria-hidden className="capture-overlay">
      <svg className="capture-face-mask" viewBox="0 0 300 400" preserveAspectRatio="none">
        <defs>
          <mask id="face-hole">
            <rect width="300" height="400" fill="white" />
            <ellipse cx="150" cy="185" rx="95" ry="130" fill="black" />
          </mask>
        </defs>
        <rect width="300" height="400" fill="rgb(0 0 0 / 0.55)" mask="url(#face-hole)" />
        <ellipse className="capture-face-ring" cx="150" cy="185" rx="95" ry="130" />
      </svg>
      <p className="capture-chip">Centra el rostro dentro del óvalo</p>
    </div>
  );
}

// ---- Animaciones de cómo capturar (cámara apagada) ----

function CardDemo() {
  return (
    <div className="capture-demo" role="img" aria-label="Animación: la identificación entra al marco y se mantiene quieta.">
      <svg viewBox="0 0 316 200" className="h-full w-full">
        <rect x="18" y="18" width="280" height="164" rx="14" className="capture-demo-frame" />
        <g className="capture-demo-card">
          <rect x="34" y="34" width="248" height="132" rx="10" fill="#f5f5f4" stroke="#a3a3a3" />
          <rect x="48" y="54" width="62" height="78" rx="6" fill="#d4d4d4" />
          <circle cx="79" cy="82" r="14" fill="#a3a3a3" />
          <rect x="62" y="100" width="34" height="22" rx="10" fill="#a3a3a3" />
          <rect x="124" y="56" width="120" height="10" rx="5" fill="#a3a3a3" />
          <rect x="124" y="76" width="96" height="8" rx="4" fill="#c4c4c4" />
          <rect x="124" y="94" width="138" height="8" rx="4" fill="#c4c4c4" />
          <rect x="124" y="112" width="70" height="8" rx="4" fill="#c4c4c4" />
          <rect x="48" y="144" width="200" height="8" rx="4" fill="#d4d4d4" />
        </g>
        <g className="capture-demo-ok">
          <circle cx="158" cy="100" r="22" fill="#16a34a" />
          <path d="M147 100 l8 8 l15 -16" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <p className="capture-chip">¡No te muevas!</p>
    </div>
  );
}

// Reverso: la credencial aparece de frente, se voltea y queda el reverso dentro del marco.
function CardBackDemo() {
  return (
    <div className="capture-demo" role="img" aria-label="Animación: voltea la identificación y coloca el reverso dentro del marco.">
      <svg viewBox="0 0 316 200" className="h-full w-full">
        <rect x="18" y="18" width="280" height="164" rx="14" className="capture-demo-frame" />
        <g className="capture-flip-front">
          <rect x="34" y="34" width="248" height="132" rx="10" fill="#f5f5f4" stroke="#a3a3a3" />
          <rect x="48" y="54" width="62" height="78" rx="6" fill="#d4d4d4" />
          <circle cx="79" cy="82" r="14" fill="#a3a3a3" />
          <rect x="124" y="56" width="120" height="10" rx="5" fill="#a3a3a3" />
          <rect x="124" y="76" width="96" height="8" rx="4" fill="#c4c4c4" />
          <rect x="124" y="94" width="138" height="8" rx="4" fill="#c4c4c4" />
        </g>
        <g className="capture-flip-back">
          <rect x="34" y="34" width="248" height="132" rx="10" fill="#f5f5f4" stroke="#a3a3a3" />
          {/* Código de barras */}
          {Array.from({ length: 22 }, (_, i) => (
            <rect key={i} x={48 + i * 5} y="46" width={i % 3 === 0 ? 3 : 1.6} height="40" fill="#404040" />
          ))}
          {/* Código QR genérico */}
          <rect x="226" y="46" width="42" height="42" fill="#ffffff" stroke="#a3a3a3" />
          {[0, 1, 2, 3, 4, 5].flatMap((r) => [0, 1, 2, 3, 4, 5].map((c) => ((r * 7 + c * 3) % 4 === 0 || (r < 2 && c < 2) ? <rect key={`${r}-${c}`} x={229 + c * 6} y={49 + r * 6} width="6" height="6" fill="#404040" /> : null)))}
          {/* Firma y huella */}
          <path d="M164 70 q10 -18 18 0 t18 0" fill="none" stroke="#737373" strokeWidth="2" />
          <circle cx="182" cy="96" r="8" fill="#d4d4d4" />
          {/* Líneas de lectura mecánica */}
          {[112, 126, 140].map((y) => (
            <g key={y}>
              <rect x="48" y={y} width="218" height="7" rx="2" fill="#d4d4d4" />
              {Array.from({ length: 10 }, (_, i) => (
                <text key={i} x={52 + i * 22} y={y + 6.5} fontSize="7" fontFamily="monospace" fill="#525252">&lt;&lt;</text>
              ))}
            </g>
          ))}
        </g>
        <g className="capture-demo-ok capture-flip-ok">
          <circle cx="158" cy="100" r="22" fill="#16a34a" />
          <path d="M147 100 l8 8 l15 -16" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <p className="capture-chip">Voltea la credencial</p>
    </div>
  );
}

function FaceDemo() {
  return (
    <div className="capture-demo" role="img" aria-label="Animación: el rostro se centra en el óvalo, de frente.">
      <svg viewBox="0 0 300 400" className="h-full w-full">
        <ellipse cx="150" cy="185" rx="95" ry="130" className="capture-demo-oval" />
        <g className="capture-demo-face">
          <circle cx="150" cy="165" r="56" fill="#d4d4d4" />
          <path d="M70 330 q80 -90 160 0" fill="#d4d4d4" />
          <circle cx="130" cy="160" r="6" fill="#737373" />
          <circle cx="170" cy="160" r="6" fill="#737373" />
          <path d="M132 190 q18 14 36 0" fill="none" stroke="#737373" strokeWidth="5" strokeLinecap="round" />
        </g>
        <ellipse cx="150" cy="185" rx="95" ry="130" className="capture-demo-ring" />
      </svg>
      <p className="capture-chip">Mira a la cámara</p>
    </div>
  );
}
