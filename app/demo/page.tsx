// Entrada de la demo local (docs/14 §5). Solo existe con la demo autorizada en el servidor.
export const instant = false;

import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { isDemoRequest } from "@/lib/demo-mode";
import { portalFromHost } from "@/lib/portals";
import DemoEntry from "./demo-entry";

export default function DemoPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-neutral-400">Cargando…</p>}>
      <Entry />
    </Suspense>
  );
}

async function Entry() {
  await connection();
  const host = (await headers()).get("host") ?? "";
  if (!isDemoRequest(process.env, host)) notFound();
  return <DemoEntry portal={portalFromHost(host)} />;
}
