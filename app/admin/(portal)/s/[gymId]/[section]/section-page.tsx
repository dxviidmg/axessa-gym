"use client";

import Link from "next/link";
import { UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { BRANCH_SECTIONS, LEGACY_SECTIONS, branchHref, visibleTabs, type Tab } from "@/lib/navigation";
import ModuleWorkbench from "../../../../module-workbench";
import { Redirect, rememberBranch, useBranch, useBranches } from "../../../branches";
import { useStaff } from "../../../shell";
import MemberPayments from "../../../socios/member-payments";
import MembersList from "../../../socios/members-list";
import Queue from "../../../verificaciones/queue";
import Plans from "../../../modulos/[id]/plans";
import LegalDocuments from "../../../modulos/[id]/legal-documents";
import BranchSettings from "../branch-settings";
import ClassesAgenda from "../classes";
import BookingSettings from "../booking-settings";
import { ADMIN_MODULES } from "@/lib/admin-modules";

// Una sección de la sucursal con sus pestañas (docs/12 §2 y §4.3). La sucursal viene de la ruta:
// las pantallas ya no tienen selector de sucursal propio.
export default function SectionPage({ gymId, sectionId }: { gymId: number; sectionId: string }) {
  const { staff } = useStaff();
  const { gyms, error, reload } = useBranches();
  const gym = useBranch(gymId);
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab");

  useEffect(() => {
    if (gym) rememberBranch(gym.id);
  }, [gym]);

  // Nombres anteriores (Recepción, Verificaciones, Accesos, Cobranza) → su lugar actual.
  const legacy = LEGACY_SECTIONS[sectionId];
  if (legacy) return <Redirect to={branchHref(gymId, legacy.section, legacy.tab ?? requested ?? undefined)} />;
  const section = BRANCH_SECTIONS.find((s) => s.id === sectionId);
  const tabs = section ? visibleTabs(section, staff.role) : [];
  if (!section || !tabs.length)
    return (
      <div className="grid max-w-3xl gap-4">
        <p role="alert" className="notice">Esta sección no existe o no está disponible para tu rol.</p>
        <Link href={branchHref(gymId)} className="quiet w-fit">Ir al Inicio de la sucursal</Link>
      </div>
    );
  // NAV-05 (doc 15): fallo de carga con reintento; sucursal inexistente con salida segura.
  if (error && !gyms)
    return (
      <div className="grid max-w-3xl gap-4">
        <p role="alert" className="notice">No pudimos cargar tus sucursales.</p>
        <button type="button" className="secondary w-fit" onClick={reload}>Reintentar</button>
      </div>
    );
  if (!gyms) return <p role="status" className="muted">Cargando…</p>;
  if (!gym)
    return (
      <div className="grid max-w-3xl gap-4">
        <p role="alert" className="notice">No encontramos esta sucursal entre las que puedes ver.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin" className="primary w-fit">Ir al inicio</Link>
          {gyms.length > 1 && <Link href="/admin/cadena" className="secondary w-fit">Ver sucursales</Link>}
        </div>
      </div>
    );

  const tab = tabs.find((t) => t.id === requested) ?? tabs[0];
  // Pestaña que existe pero no es de este rol: se avisa en lugar de cambiar de pestaña en silencio.
  const hiddenTab = requested && !tabs.some((t) => t.id === requested) ? section.tabs.find((t) => t.id === requested) : undefined;
  // En preparación (D-64): se puede trabajar; solo se avisa que los socios aún no pueden usarla.
  const preparing = gym.setup_state === "draft" && section.group === "operate";

  // Secciones con una acción (Socios → Nueva inscripción): título y acción arriba, pestañas debajo.
  const action = tabs.find((t) => t.action);
  // NAV-06: el título de la sección se muestra aunque el rol no pueda crear (superadmin en Socios).
  const titled = section.tabs.some((t) => t.action);

  return (
    <div className="grid gap-6">
      {titled && (
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="title">{section.title}</h1>
          {/* Mientras ya se hace la inscripción no se ofrece abrirla de nuevo (doc 15 §4). */}
          {action && tab.id !== action.id && (
            <Link href={branchHref(gym.id, section.id, action.id)} className="primary">
              <UserPlus size={18} aria-hidden />
              {action.title}
            </Link>
          )}
        </header>
      )}
      {tabs.length > 1 && (
        <nav aria-label={`Secciones de ${section.title}`} className="admin-tabs">
          {tabs
            .filter((t) => !t.action)
            .map((t) => (
              <Link
                key={t.id}
                href={branchHref(gym.id, section.id, t.id === tabs[0].id ? undefined : t.id)}
                className="admin-tab"
                aria-current={t.id === tab.id ? "page" : undefined}
              >
                {t.title}
                {t.core === "verifications" && gym.pending_verification > 0 && <span className="tab-count" aria-label={`${gym.pending_verification} pendientes`}>{gym.pending_verification}</span>}
              </Link>
            ))}
        </nav>
      )}
      {hiddenTab && (
        <p role="status" className="notice status-info max-w-3xl">
          «{hiddenTab.title}» no está disponible para tu rol. Te mostramos «{tab.title}».
        </p>
      )}
      {preparing && (
        <p className="notice status-info max-w-3xl">
          <strong>Sucursal en preparación.</strong> Tu equipo ya puede trabajar aquí, pero los socios todavía no pueden inscribirse, comprar, reservar ni entrar.{" "}
          {staff.role === "owner" && <Link className="link" href={branchHref(gym.id)}>Ver qué falta para activarla</Link>}
        </p>
      )}
      <TabContent key={`${gym.id}:${tab.id}`} tab={tab} gymId={gym.id} startCreating={searchParams.get("nuevo") === "1"} />
    </div>
  );
}

function TabContent({ tab, gymId, startCreating }: { tab: Tab; gymId: number; startCreating: boolean }) {
  const { staff } = useStaff();
  if (tab.core === "payment-status") return <MemberPayments gymId={gymId} />;
  if (tab.core === "members")
    return (
      <>
        <h2 className="sr-only">Directorio</h2>
        <MembersList gymId={gymId} />
      </>
    );
  if (tab.core === "verifications")
    return (
      <>
        <div>
          <h2 className="text-xl font-bold mb-2">Validación de identidad</h2>
          <p className="muted">Socios que esperan validar su identidad. Sin identidad validada no entran al gimnasio.</p>
        </div>
        <Queue gymId={gymId} />
      </>
    );
  if (tab.core === "classes") return <ClassesAgenda gymId={gymId} />;
  if (tab.core === "booking") return <BookingSettings gymId={gymId} canEdit={staff.role === "owner"} />;
  if (tab.core === "details" || tab.core === "hours") return <BranchSettings gymId={gymId} view={tab.core} canEdit={staff.role === "owner"} />;
  const definition = ADMIN_MODULES.find((m) => m.id === tab.module);
  const canEdit = Boolean(definition?.editors.includes(staff.role));
  if (tab.module === "planes") return <Plans gymId={gymId} canEdit={canEdit} />;
  if (tab.module === "contratos") return <LegalDocuments gymId={gymId} canEdit={canEdit} canAssist={staff.role === "superadmin"} />;
  if (tab.module === "recepcion") return <ModuleWorkbench moduleId="recepcion" role={staff.role} gymId={String(gymId)} nested />;
  return (
    <>
      {tab.module === "reembolsos" && (
        <p className="notice max-w-3xl">
          Los casos de reembolso se incluyen en tu contrato. Después de cambiarlos, revisa y publica la nueva versión en{" "}
          <Link className="link" href={branchHref(gymId, "documentos")}>Documentos</Link>.
        </p>
      )}
      {(tab.module === "salones" || tab.module === "actividades") && (
        <p className="notice max-w-3xl">
          Con al menos un salón y una actividad ya puedes programar clases en{" "}
          <Link className="link" href={branchHref(gymId, "clases")}>Operar › Clases</Link>. Los tiempos para reservar y cancelar van en la pestaña{" "}
          <Link className="link" href={branchHref(gymId, "salones", "reservas")}>Tiempos de reserva</Link>.
        </p>
      )}
      {tab.module === "conceptos" && (
        <p className="notice max-w-3xl">
          ¿Buscas inscripción, mensualidad, mantenimiento o reconexión? Se configuran dentro de cada{" "}
          <Link className="link" href={branchHref(gymId, "planes")}>plan</Link>.
        </p>
      )}
      <ModuleWorkbench moduleId={tab.module!} role={staff.role} gymId={String(gymId)} startCreating={startCreating} />
    </>
  );
}
