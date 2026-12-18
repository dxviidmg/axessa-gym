"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  DEMO_PROFILES,
  DEMO_PROFILE_KEY,
  findProfile,
  findScenario,
  isDemoKey,
  isScenarioKey,
  safeNext,
  type DemoProfile,
} from "@/lib/demo-profiles";
import { hostnameOf } from "@/lib/demo-mode";
import type { Portal } from "@/lib/portals";

// Elegir perfil y escenario (docs/14 §5). Sustituye al inicio de sesión solo en la demo local:
// no imita a Google ni a Clerk.

const TARGET_HOST: Record<DemoProfile["portal"], string> = { staff: "admin.localhost", platform: "console.localhost", partner: "app.localhost" };

function keysOf(test: (key: string) => boolean) {
  try {
    return Object.keys(localStorage).filter(test);
  } catch {
    return [];
  }
}

// Fija la sesión simulada y los escenarios de los mocks en este navegador (este subdominio).
function enter(profile: DemoProfile, scenarioId: string, next: string | null) {
  const scenario = findScenario(profile.id, scenarioId)!;
  try {
    keysOf(isScenarioKey).forEach((key) => localStorage.removeItem(key));
    localStorage.removeItem("admin-branch");
    for (const [endpoint, name] of Object.entries(scenario.mocks)) localStorage.setItem(`mock:${endpoint}`, name);
    localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify({ profile: profile.id, scenario: scenario.id }));
  } catch {}
  window.location.assign(safeNext(next, profile.portal) ?? profile.home);
}

// El personal entra por admin.localhost, el superadmin por console.localhost y el socio por app.localhost. Como cada subdominio
// tiene su propio almacenamiento, se pasa solo el identificador del perfil y el destino lo valida.
function go(profile: DemoProfile, scenarioId: string, next: string | null) {
  const target = TARGET_HOST[profile.portal];
  if (hostnameOf(window.location.host) === target) return enter(profile, scenarioId, next);
  const url = new URL(`${window.location.protocol}//${target}${window.location.port ? `:${window.location.port}` : ""}/demo`);
  url.searchParams.set("perfil", profile.id);
  url.searchParams.set("escenario", scenarioId);
  window.location.assign(url.toString());
}

export default function DemoEntry({ portal }: { portal: Portal }) {
  const params = useSearchParams();
  const handoffProfile = findProfile(params.get("perfil"));
  const handoffScenario = handoffProfile ? findScenario(handoffProfile.id, params.get("escenario")) : null;
  const next = params.get("next");
  const [selected, setSelected] = useState<Record<string, string>>(() => Object.fromEntries(DEMO_PROFILES.map((p) => [p.id, p.scenarios[0].id])));
  const [message, setMessage] = useState("");

  // Llegada desde otro subdominio con un perfil válido: entrar directo.
  useEffect(() => {
    if (handoffProfile && handoffScenario) go(handoffProfile, handoffScenario.id, null);
  }, [handoffProfile, handoffScenario]);

  const reset = () => {
    keysOf(isDemoKey).forEach((key) => localStorage.removeItem(key));
    setMessage("Demo restablecida en este navegador: se borraron la sesión simulada y los datos de prueba de este dominio.");
  };

  if (handoffProfile && handoffScenario) return <p className="p-6 text-sm">Abriendo {handoffProfile.title}…</p>;

  return (
    <main className="admin-ui min-h-svh">
      <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10">
        <header className="grid gap-3">
          <p className="demo-banner w-fit" role="note">
            <strong>Demo local · Datos ficticios · Sin conexión al gimnasio</strong>
          </p>
          <h1 className="title">Revisar el portal sin iniciar sesión</h1>
          <p className="muted max-w-2xl">
            Elige un perfil y un escenario. Verás las mismas pantallas y permisos del producto con datos simulados. Aquí no hay inicio
            de sesión real, correos, cobros, Stripe ni puertas: nada sale de esta computadora.
          </p>
          {params.get("motivo") === "sesion" && (
            <p role="alert" className="notice">La API simulada respondió «sesión vencida» (401). Elige un perfil para volver a entrar.</p>
          )}
          {next && !safeNext(next, portal === "platform" || portal === "partner" ? portal : "staff") && !safeNext(next, "platform") && (
            <p className="caption">El destino solicitado no es una ruta local válida; entrarás al inicio del perfil.</p>
          )}
        </header>

        <ul className="grid gap-4">
          {DEMO_PROFILES.map((profile) => (
            <li key={profile.id} className="panel grid gap-4">
              <div>
                <h2 className="text-xl font-bold">{profile.title}</h2>
                <p className="muted mt-1">{profile.description}</p>
                <p className="caption mt-1">Se abre en {TARGET_HOST[profile.portal]}</p>
              </div>
              <fieldset className="grid gap-2">
                <legend className="label mb-1">Escenario</legend>
                {profile.scenarios.map((scenario) => (
                  <label key={scenario.id} className="flex min-h-11 items-start gap-3">
                    <input
                      type="radio"
                      className="mt-1"
                      name={`scenario-${profile.id}`}
                      checked={selected[profile.id] === scenario.id}
                      onChange={() => setSelected({ ...selected, [profile.id]: scenario.id })}
                    />
                    <span>
                      <span className="font-semibold">{scenario.label}</span>
                      <span className="caption block">{scenario.description}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <button type="button" className="primary w-fit" onClick={() => go(profile, selected[profile.id], next)}>
                Entrar como {profile.title.toLowerCase()}
              </button>
            </li>
          ))}
        </ul>

        <section className="panel grid gap-2">
          <h2 className="text-lg font-bold">Restablecer demo</h2>
          <p className="muted">Borra la sesión simulada, los escenarios y los datos de prueba de este dominio. No toca otras preferencias.</p>
          <button type="button" className="secondary w-fit" onClick={reset}>Restablecer demo</button>
          {message && <p role="status" className="notice">{message}</p>}
        </section>

        <p className="caption">
          La app de socios (GymPartner) se abre en app.localhost con un pago simulado en lugar de Stripe; sus clases y reservas aún no
          están en la app. Los límites de reservas, la conexión con Stripe y la conclusión automática de clases son propuestas: la demo los
          muestra, no los aprueba.
        </p>
      </div>
    </main>
  );
}
