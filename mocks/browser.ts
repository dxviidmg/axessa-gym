import { http, HttpResponse } from "msw";
import { setupWorker } from "msw/browser";

import { handlers } from "./handlers";

// Demo local (docs/14): cualquier endpoint de la API demo sin simulador responde 501 con el método y
// la ruta pendientes, en lugar de seguir al backend real. Va al final: los handlers reales ganan.
const demoFallback = http.all("*/__demo_api__/*", ({ request }) => {
  const path = new URL(request.url).pathname.replace(/^\/__demo_api__/, "");
  return HttpResponse.json(
    { code: "DEMO_NOT_SIMULATED", message: `Pendiente de simular: ${request.method} ${path}`, detail: null },
    { status: 501 },
  );
});

export const worker = setupWorker(...handlers, demoFallback);
