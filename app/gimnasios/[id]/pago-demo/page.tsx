// La sesión se confirma en el cliente: no validar navegación instantánea en este segmento.
export const instant = false;

import { Suspense } from "react";

import DemoCheckout from "./demo-checkout";

export default function DemoCheckoutPage() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
      <DemoCheckout />
    </Suspense>
  );
}
