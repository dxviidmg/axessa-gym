import { Suspense } from "react";

import GymView from "./gym-view";

export default function GymPage() {
  return (
    <Suspense fallback={<p className="text-[#A3A3A3]">Cargando…</p>}>
      <GymView />
    </Suspense>
  );
}
