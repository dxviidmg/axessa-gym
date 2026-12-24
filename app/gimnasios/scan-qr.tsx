"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

// QR pensado para lectores económicos de torniquete (doc 20 §5):
// - margen blanco de 4 módulos, el mínimo del estándar;
// - cada módulo mide un número entero de pixeles físicos, sin bordes a medio pixel;
// - negro puro sobre blanco puro, nunca invertido.
// El código corto del servidor (48 caracteres) sale en versión 3: 29 x 29 módulos.
const QUIET_ZONE = 4;

export function ScanQr({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<number | null>(null);

  // Se ajusta al espacio disponible redondeando hacia abajo a módulos enteros de pixel físico.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const cells = svg.current?.viewBox.baseVal.width;
      if (!cells) return;
      const dpr = window.devicePixelRatio || 1;
      const perCell = Math.floor((el.clientWidth * dpr) / cells);
      setSize(perCell > 0 ? (perCell * cells) / dpr : null);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <div ref={box} className={`grid h-full w-full place-items-center ${className}`}>
      <QRCodeSVG
        ref={svg}
        value={value}
        level="M"
        marginSize={QUIET_ZONE}
        bgColor="#FFFFFF"
        fgColor="#000000"
        shapeRendering="crispEdges"
        style={size ? { width: size, height: size } : { width: "100%", height: "100%" }}
        role="img"
        aria-label={label}
      />
    </div>
  );
}

// Mantiene la pantalla encendida mientras se muestra un código (Wake Lock API). Donde no existe
// (navegadores viejos) no hace nada. El sistema la suelta al cambiar de app; al volver se pide de nuevo.
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const next = await navigator.wakeLock.request("screen");
        if (cancelled) void next.release();
        else lock = next;
      } catch {
        // Sin permiso o con batería baja: la pantalla se apaga como siempre.
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void lock?.release();
    };
  }, [active]);
}
