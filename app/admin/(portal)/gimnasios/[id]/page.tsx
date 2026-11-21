import { Suspense } from "react";
import GymSettings from "./gym-settings";
export const instant = false;
export default function GymPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p role="status">Cargando sucursal…</p>}><Content params={params} /></Suspense>;
}
async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GymSettings id={id} />;
}
