"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ImageUp, RotateCcw } from "lucide-react";

type Props = {
  title: string;
  hint: string;
  ratio: number; // ancho / alto del marco
  facing: "environment" | "user";
  uploading: boolean;
  error: string | null;
  onUse: (file: File) => void;
};

// Camara real con marco. El recorte guardado es exactamente el area visible del marco.
export default function Capture({ title, hint, ratio, facing, uploading, error, onUse }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [shot, setShot] = useState<{ file: File; url: string } | null>(null);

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
      setCamError(
        "No pudimos abrir la cámara. Permite el acceso en el navegador o elige una foto del dispositivo.",
      );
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
    // Area visible del <video> con object-cover dentro del marco.
    const frameW = v.clientWidth;
    const frameH = v.clientHeight;
    const scale = Math.max(frameW / v.videoWidth, frameH / v.videoHeight);
    const sw = frameW / scale;
    const sh = frameH / scale;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    canvas
      .getContext("2d")
      ?.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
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

  const frame = { aspectRatio: String(ratio) };

  return (
    <section className="grid gap-4" aria-labelledby="capture-title">
      <div>
        <h2 id="capture-title" className="font-display text-[1.75rem] font-medium">
          {title}
        </h2>
        <p className="caption mt-1">{hint}</p>
      </div>

      <div
        className="relative mx-auto w-full max-w-md overflow-hidden rounded-xl border border-neutral-500 bg-neutral-900"
        style={frame}
      >
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shot.url} alt={`Vista previa: ${title}`} className="h-full w-full object-cover" />
        ) : active ? (
          <video ref={video} playsInline muted className="h-full w-full object-cover" aria-label="Cámara" />
        ) : (
          <div className="grid h-full place-items-center p-4 text-center text-sm text-neutral-400">
            La cámara está apagada
          </div>
        )}
        {active && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-white"
          />
        )}
      </div>

      {(camError || error) && (
        <p role="alert" className="error">
          {camError ?? error}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {shot ? (
          <>
            <button
              type="button"
              className="primary"
              disabled={uploading}
              onClick={() => onUse(shot.file)}
            >
              {uploading ? "Guardando…" : "Usar esta foto"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={uploading}
              onClick={() => setShot(null)}
            >
              <RotateCcw size={18} aria-hidden /> Repetir
            </button>
          </>
        ) : active ? (
          <button type="button" className="primary sm:col-span-2" onClick={take}>
            <Camera size={18} aria-hidden /> Tomar foto
          </button>
        ) : (
          <>
            <button type="button" className="primary" onClick={() => void start()}>
              <Camera size={18} aria-hidden /> Abrir cámara
            </button>
            <label className="secondary">
              <ImageUp size={18} aria-hidden /> Elegir foto
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={pick}
              />
            </label>
          </>
        )}
      </div>
      <p className="text-xs text-neutral-400">
        Revisa que los datos se lean completos, sin reflejos ni dedos sobre el documento.
      </p>
    </section>
  );
}
