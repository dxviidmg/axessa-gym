"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Download, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";

import { SearchField, StatusBadge } from "../../ui";

// Catálogo vivo de controles del portal (docs/17). Cada pieza muestra la clase a usar, cuándo
// usarla y cuándo no. Lo que se ve aquí es exactamente lo que usan las pantallas: si cambias un
// estilo en globals.css, cambia aquí también. Solo fuera de producción.

const SECTIONS = [
  ["botones", "Botones"],
  ["navegacion", "Navegación"],
  ["campos", "Campos y búsqueda"],
  ["estados", "Estados y avisos"],
  ["superficies", "Tarjetas y filas"],
  ["reglas", "Reglas"],
] as const;

function Code({ children }: { children: string }) {
  return <code className="rounded bg-(--a-surface) px-1.5 py-0.5 font-mono text-[12px]">{children}</code>;
}

function Entry({ name, cls, when, avoid, children }: { name: string; cls: string; when: string; avoid?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 border-t border-(--a-border) py-5 first:border-t-0 first:pt-0 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)] lg:gap-8">
      <div className="grid content-start gap-1.5">
        <h3 className="text-base font-bold">{name}</h3>
        <p><Code>{cls}</Code></p>
        <p className="caption">{when}</p>
        {avoid && <p className="caption"><strong>No usar:</strong> {avoid}</p>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section id={id} className="panel grid gap-4 scroll-mt-28" aria-labelledby={`${id}-title`}>
      <div>
        <h2 id={`${id}-title`} className="text-xl font-bold">{title}</h2>
        <p className="muted mt-1">{intro}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

function Pieces({ ns = "" }: { ns?: string }) {
  const [tab, setTab] = useState("directorio");
  const [view, setView] = useState("proximas");
  const [query, setQuery] = useState("");
  const tabs = [["directorio", "Directorio", 0], ["validacion", "Validación de identidad", 6], ["pagos", "Estado de pagos", 0]] as const;

  return (
    <div className="grid gap-6">
      <Section id={`botones${ns}`} title="Botones" intro="Un botón siempre tiene relleno o borde, texto en negrita centrado y sombra hacia afuera. Del más fuerte al más ligero:">
        <Entry name="1 · Principal" cls=".primary" when="La acción que completa la tarea: Guardar, Publicar, Continuar, Nueva inscripción. Una por vista o por bloque." avoid="para filtros, pestañas ni para varias acciones del mismo nivel.">
          <button type="button" className="primary">Guardar cambios</button>
          <button type="button" className="primary"><Plus size={16} aria-hidden />Nueva inscripción</button>
          <button type="button" className="primary" disabled>Guardando…</button>
        </Entry>
        <Entry name="2 · Secundario" cls=".secondary" when="Alternativas a la principal o acciones independientes: Cancelar, Exportar, Ver detalle, Reintentar." avoid="como única acción de un formulario (usa la principal).">
          <button type="button" className="secondary">Cancelar</button>
          <button type="button" className="secondary"><Download size={16} aria-hidden />Exportar</button>
          <button type="button" className="secondary"><RefreshCw size={16} aria-hidden />Actualizar lista</button>
          <button type="button" className="secondary" disabled>Deshabilitado</button>
        </Entry>
        <Entry name="3 · Terciario" cls=".tertiary  (alias .quiet)" when="Acciones de poco peso junto a otras: Quitar, Cerrar detalle, Empezar de nuevo, Restablecer. Va subrayado para leerse como clicable." avoid="para la acción principal ni para ir a otra pantalla dentro de un párrafo (usa .link).">
          <button type="button" className="tertiary">Cerrar detalle</button>
          <button type="button" className="tertiary">Restablecer colores predeterminados</button>
        </Entry>
        <Entry name="4 · Peligro (abrir)" cls=".danger-outline" when="Inicia algo que borra, cancela o quita acceso. Abre una confirmación; no actúa de inmediato." avoid="si la acción se puede deshacer sin perder nada.">
          <button type="button" className="danger-outline"><Trash2 size={16} aria-hidden />Eliminar borrador</button>
          <button type="button" className="danger-outline">Rechazar identidad</button>
          <button type="button" className="danger-outline btn-sm">Cancelar clase</button>
        </Entry>
        <Entry name="5 · Peligro (confirmar)" cls=".danger" when="El botón de la confirmación, con verbo preciso. Siempre acompañado de un secundario para arrepentirse." avoid="como primer clic.">
          <button type="button" className="danger">Sí, eliminar borrador</button>
          <button type="button" className="secondary">Seguir editando</button>
        </Entry>
        <Entry name="Solo icono" cls=".icon-button" when="Acciones repetidas en filas o barras cuando el icono es inequívoco. Siempre con aria-label y title." avoid="si el icono puede significar varias cosas: agrega texto.">
          <button type="button" className="icon-button" aria-label="Editar" title="Editar"><Pencil size={18} aria-hidden /></button>
          <button type="button" className="icon-button" aria-label="Cerrar" title="Cerrar"><X size={18} aria-hidden /></button>
        </Entry>
        <Entry name="Compacto" cls=".btn-sm  (con .primary, .secondary, .danger…)" when="Listas densas en escritorio. En móvil vuelve a 44 px de alto.">
          <button type="button" className="primary btn-sm">Validar</button>
          <button type="button" className="secondary btn-sm">Ver detalle</button>
        </Entry>
      </Section>

      <Section id={`navegacion${ns}`} title="Navegación" intro="Lo que cambia de vista no es un botón de acción: tiene su propia forma.">
        <Entry name="Pestañas" cls=".admin-tabs > .admin-tab" when="Secciones hermanas de una pantalla (Socios: Directorio, Validación, Pagos). La activa lleva barra inferior de marca; cambian la URL." avoid="para filtrar una lista (usa el selector de vista).">
          <nav className="admin-tabs w-full" aria-label="Ejemplo de pestañas">
            {tabs.map(([id, label, count]) => (
              <a key={id} href={`#${id}`} className="admin-tab" aria-current={tab === id ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab(id); }}>
                {label}
                {count > 0 && <span className="tab-count">{count}</span>}
              </a>
            ))}
          </nav>
        </Entry>
        <Entry name="Selector de vista" cls=".segmented > button[aria-pressed]" when="Elegir una vista o filtro de la misma lista: Próximas / Anteriores, Todos / Con acceso." avoid="pintar un filtro con .primary y los demás con .secondary.">
          <div className="segmented" role="group" aria-label="Qué clases ver">
            {[["proximas", "Próximas"], ["anteriores", "Anteriores"]].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
            ))}
          </div>
        </Entry>
        <Entry name="Enlace en texto" cls=".link" when="Ir a otra pantalla desde un párrafo o aviso. Subrayado siempre, no solo al pasar el cursor." avoid="como botón suelto de una acción.">
          <p>Configura los tiempos en <a className="link" href="#navegacion">Tiempos de reserva</a>.</p>
        </Entry>
        <Entry name="Enlace con flecha" cls=".secondary + ArrowRight" when="Ir a otra pantalla como siguiente paso (guía de configuración).">
          <Link href="#navegacion" className="secondary">Configurar planes<ArrowRight size={16} aria-hidden /></Link>
        </Entry>
      </Section>

      <Section id={`campos${ns}`} title="Campos y búsqueda" intro="Un campo tiene fondo de campo, sombra hacia adentro, texto a la izquierda y etiqueta visible encima.">
        <Entry name="Texto" cls="label.label + .input" when="Cualquier dato escrito. El placeholder es un ejemplo, nunca la etiqueta.">
          <label className="grid w-full max-w-sm gap-2"><span className="label">Nombre</span><input className="input" placeholder="Ej. Fernanda Flores" /></label>
        </Entry>
        <Entry name="Con error" cls='.input[aria-invalid="true"] + .error' when="Explica qué corregir junto al campo.">
          <label className="grid w-full max-w-sm gap-2">
            <span className="label">Correo</span>
            <input className="input" defaultValue="fernanda@" aria-invalid="true" aria-describedby={`catalog-email-error${ns}`} />
            <span id={`catalog-email-error${ns}`} className="error">Escribe un correo completo, por ejemplo nombre@correo.com.</span>
          </label>
        </Entry>
        <Entry name="Deshabilitado" cls=".input:disabled" when="Dato visible que no se puede cambiar aquí; borde punteado.">
          <label className="grid w-full max-w-sm gap-2"><span className="label">Sucursal</span><input className="input" value="Bellwort · Unión" disabled readOnly /></label>
        </Entry>
        <Entry name="Lista" cls="select.input" when="Elegir una opción de 4 o más. Con 2 o 3 opciones de vista, usa el selector de vista.">
          <label className="grid w-full max-w-sm gap-2"><span className="label">Estado de identidad</span><select className="input"><option>Todos los estados (48)</option><option>Por validar (6)</option></select></label>
        </Entry>
        <Entry name="Casilla y opción" cls='input[type="checkbox"|"radio"] dentro de label' when="Toda la fila es clicable (mín. 44 px).">
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" defaultChecked />Avisar a los socios con reserva</label>
          <label className="flex min-h-11 items-center gap-3"><input type="radio" name={`catalog-scope${ns}`} defaultChecked />Solo esta clase</label>
        </Entry>
        <Entry name="Buscador" cls="<SearchField> (app/admin/ui.tsx)" when="Buscar en una lista. Lupa visible y «Limpiar» cuando hay texto." avoid="un input suelto con placeholder «Buscar».">
          <div className="w-full max-w-md"><SearchField id={`catalog-search${ns}`} label="Buscar socio" value={query} onChange={setQuery} placeholder="Nombre, correo, teléfono o número" /></div>
        </Entry>
      </Section>

      <Section id={`estados${ns}`} title="Estados y avisos" intro="Los estados son píldoras con icono y texto; no se pueden presionar. Sus colores no cambian con la marca.">
        <Entry name="Etiqueta de estado" cls="<StatusBadge tone>" when="Estado de un registro: pago, identidad, clase. toneOf() traduce estados del API.">
          <StatusBadge tone="success">Pagado</StatusBadge>
          <StatusBadge tone="error">Pago fallido</StatusBadge>
          <StatusBadge tone="warning">Por validar</StatusBadge>
          <StatusBadge tone="info">Programada</StatusBadge>
          <StatusBadge tone="neutral">Sin datos</StatusBadge>
        </Entry>
        <Entry name="Aviso" cls=".notice .status-{tono}" when="Mensaje para la pantalla: resultado de guardar, algo que falta, un error. Usa role=status o role=alert.">
          <div className="grid w-full gap-2">
            <p className="notice status-success">Colores guardados.</p>
            <p className="notice status-warning">Faltan los tiempos de reserva de la sucursal.</p>
            <p className="notice status-error">No pudimos guardar. Intenta de nuevo.</p>
            <p className="notice status-info">Sucursal en preparación.</p>
          </div>
        </Entry>
      </Section>

      <Section id={`superficies${ns}`} title="Tarjetas y filas" intro="Si algo se abre al hacer clic, se nota antes de pasar el cursor: flecha a la derecha.">
        <Entry name="Fila que abre" cls="a.row" when="Elemento de lista que lleva a su detalle (socio, sucursal). La flecha la agrega el estilo." avoid="si además tiene botones dentro (usa .card con botones).">
          <a href="#superficies" className="row w-full">
            <span className="min-w-0"><span className="block truncate font-bold">Fernanda Flores</span><span className="caption block truncate">B-7001 · fernanda.flores0@correo.example</span></span>
            <StatusBadge tone="success">Identidad validada</StatusBadge>
          </a>
        </Entry>
        <Entry name="Fila informativa" cls="div.row" when="Solo muestra datos; sin flecha ni cambio al pasar.">
          <div className="row w-full"><span>Rack de recepción · GW-UNION-01</span><StatusBadge tone="success">En línea</StatusBadge></div>
        </Entry>
        <Entry name="Tarjeta con acciones" cls=".card + botones" when="Registro con varias acciones; los botones llevan la jerarquía normal.">
          <div className="card flex w-full flex-wrap items-center justify-between gap-3">
            <div><p className="font-bold">Mensual</p><p className="caption">$650 · cada mes</p></div>
            <div className="flex flex-wrap gap-2"><button type="button" className="secondary btn-sm">Editar</button><button type="button" className="tertiary">Archivar</button></div>
          </div>
        </Entry>
        <Entry name="Panel" cls=".panel" when="Agrupa un bloque de la pantalla (un formulario, una lista).">
          <div className="panel w-full"><p className="font-bold">Calendario de cobro</p><p className="caption">Contenido del bloque.</p></div>
        </Entry>
      </Section>

      <Section id={`reglas${ns}`} title="Reglas rápidas" intro="Para revisar cualquier pantalla nueva.">
        <ol className="grid list-decimal gap-2 pl-5">
          <li>Una sola acción principal por bloque; las demás, secundarias o terciarias.</li>
          <li>En un grupo, la principal va primero (izquierda) y el secundario de cancelar al lado.</li>
          <li>Verbos concretos: «Guardar cambios», «Eliminar borrador», no «Aceptar» u «OK».</li>
          <li>Borrar, cancelar o quitar acceso: primero <Code>.danger-outline</Code>, luego confirmación con <Code>.danger</Code>.</li>
          <li>Filtros y vistas con <Code>.segmented</Code>; secciones con pestañas; nunca botones principales como filtro.</li>
          <li>Todo lo clicable mide al menos 44 px de alto (36 px con <Code>.btn-sm</Code> en escritorio) y muestra el foco azul con teclado.</li>
          <li>Los estados nunca dependen solo del color: icono y texto.</li>
          <li>No escribas colores en los componentes: usa las clases y los tokens de <Code>globals.css</Code>.</li>
        </ol>
      </Section>
    </div>
  );
}

export default function Catalog() {
  const [side, setSide] = useState(false);
  return (
    <div className="grid max-w-6xl gap-6">
      <div className="grid gap-2">
        <p className="eyebrow">Solo entorno de prueba</p>
        <h1 className="title">Catálogo de componentes</h1>
        <p className="muted max-w-3xl">
          Todos los botones, campos, pestañas y estados del portal con su jerarquía. Usa estas clases en pantallas nuevas; si una pieza no está aquí, agrégala primero
          al catálogo (docs/17).
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Secciones del catálogo" className="flex flex-wrap gap-x-4 gap-y-1">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="link text-sm">{label}</a>
          ))}
        </nav>
        <div className="segmented" role="group" aria-label="Cómo ver el catálogo">
          <button type="button" aria-pressed={!side} onClick={() => setSide(false)}>Tema del portal</button>
          <button type="button" aria-pressed={side} onClick={() => setSide(true)}>Claro y oscuro</button>
        </div>
      </div>

      {side ? (
        <div className="grid gap-6 2xl:grid-cols-2">
          <div className="admin-theme-light brand-preview"><Pieces ns="-claro" /></div>
          <div className="admin-theme-dark brand-preview"><Pieces ns="-oscuro" /></div>
        </div>
      ) : (
        <Pieces />
      )}
    </div>
  );
}
