"use client";

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from "next/link";
import { MailPlus, RefreshCw, Users, ShieldCheck } from 'lucide-react';
import type { ApiError, Team, TeamMember, TeamRole } from '@/lib/api/types';
import { canRemoveOwner, effectiveStatus, normalizedEmail, TEAM_ROLES, TEAM_STATUS, usedSlots, validateTeamInvite } from '@/lib/team';
import { useStaffApi } from '../../../staff-api';
import { Field } from './form-parts';

type Action = 'access' | 'resend' | 'cancel' | 'deactivate' | 'reinvite';
const ACTION: Record<Action,string> = {access:'Cambiar acceso',resend:'Reenviar invitación',cancel:'Cancelar invitación',deactivate:'Quitar acceso de personal',reinvite:'Invitar de nuevo'};
const formatDate = (date: string | null) => date ? new Date(date).toLocaleString('es-MX') : 'Sin actividad registrada';
const ROLES = Object.keys(TEAM_ROLES) as TeamRole[];

export default function TeamPage({ initialGymId }: {initialGymId:number}) {
  const api=useStaffApi();
  const [team,setTeam]=useState<Team|null>(null),[error,setError]=useState(''),[attempt,retry]=useState(0),[loading,setLoading]=useState(false);
  const [search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[gym,setGym]=useState(String(initialGymId));
  const [invite,setInvite]=useState(false),[selected,setSelected]=useState<number|null>(null),[action,setAction]=useState<Action|null>(null),[message,setMessage]=useState('');
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(id);},[]);
  useEffect(()=>{
    let current=true;
    api<Team & ApiError>('staff/team/').then(({res,body})=>{
      if(!current)return;
      setLoading(false);
      if(res.ok&&body&&Array.isArray(body.members)&&Array.isArray(body.gyms)){setTeam(body);setError('');}
      else setError(res.status===403?'Solo el propietario puede administrar personal.':body?.message??'Personal aún no está disponible en el servidor. Intenta de nuevo.');
    }).catch(()=>{if(current){setLoading(false);setError('No pudimos consultar el equipo. Revisa tu conexión.');}});
    return()=>{current=false;};
  },[api,attempt]);
  const refresh=()=>{setLoading(true);retry(n=>n+1);};
  const done=(data:Team,text:string)=>{setTeam(data);setInvite(false);setAction(null);setMessage(text);};
  const member=team?.members.find(m=>m.id===selected);
  const selectedGym=team?.mode==='single'?team.gyms[0]?.id:Number(gym);
  const visible=team?.members.filter(m=>(!selectedGym||m.gym_id===selectedGym)&&(!search||`${m.display_name} ${m.email}`.toLowerCase().includes(search.toLowerCase()))&&(filter==='all'||(filter==='invitations'?['invited','expired'].includes(effectiveStatus(m,now)):filter==='inactive'?['inactive','cancelled'].includes(effectiveStatus(m,now)):effectiveStatus(m,now)==='active')));
  return <div className="grid max-w-6xl gap-6">
    <header className="flex flex-wrap justify-between items-start gap-4"><div><p className="eyebrow mb-2">Administración</p><h1 className="title mb-3">Personal</h1><p className="muted">Invita a tu equipo y administra quién puede operar cada sucursal.</p></div>{team&&!invite&&!action&&<button className="primary" disabled={team.mode==='unknown'||!team.gyms.length} onClick={()=>{setInvite(true);setSelected(null);setMessage('');}}><MailPlus size={18}/>Invitar persona</button>}</header>
    {team?.simulation&&<p className="notice"><strong>Demostración.</strong> Las invitaciones y cambios se guardan en este navegador. No se envían correos ni se conceden o retiran accesos reales.</p>}
    {error&&<div className="notice" role="alert">{error}<button className="quiet ml-3" onClick={refresh}>Reintentar</button></div>}
    {message&&<p role="status" className="notice">{message}</p>}
    {!team&&!error&&<p role="status">Consultando personal…</p>}
    {team&&<>
      {team.mode==='unknown'&&<p className="notice">Falta confirmar el paquete de la organización. No podemos asignar una sucursal hasta recibir esa información.</p>}
      {invite?<AccessEditor team={team} initialGymId={selectedGym} onRefresh={refresh} onCancel={()=>setInvite(false)} onDone={data=>done(data,data.simulation?'Invitación simulada creada. No se envió correo.':'Invitación creada. La entrega del correo será procesada por el servidor.')} />:member&&action?<AccessEditor key={`${member.id}:${action}`} team={team} member={member} action={action} initialGymId={member.gym_id} onRefresh={refresh} onCancel={()=>setAction(null)} onDone={data=>done(data,data.simulation?'Cambio aplicado a la demostración.':'El cambio quedó registrado.')} />:<>
        <div className="flex flex-wrap gap-3 items-end"><label className="grid gap-2 flex-1 min-w-48"><span className="label">Buscar persona</span><input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Correo o nombre"/></label>{team.mode==='multi'&&<label className="grid gap-2"><span className="label">Sucursal</span><select className="input" value={gym} onChange={e=>{setGym(e.target.value);setSelected(null);}}><option value="">Todas las sucursales</option>{team.gyms.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}<button className="secondary" onClick={refresh} disabled={loading}><RefreshCw size={16}/>{loading?'Actualizando…':'Actualizar lista'}</button></div>
        {team.mode==='single'&&<p className="caption">{team.gyms[0]?.name??'Primero crea tu sucursal.'} · Asignación automática</p>}
        {!!selectedGym&&<div className="grid gap-3 sm:grid-cols-3">{ROLES.map(role=><div className="panel" key={role}><p className="label">{TEAM_ROLES[role].title}</p><p className="text-2xl font-bold mt-2">{usedSlots(team,selectedGym,role,now)} / {team.limits[role]}</p><p className="caption">Con acceso o invitación vigente</p></div>)}</div>}
        <div className="segmented w-fit" role="group" aria-label="Filtrar por estado">{[['all','Todos'],['active','Con acceso'],['invitations','Invitaciones'],['inactive','Sin acceso']].map(([value,label])=><button key={value} type="button" aria-pressed={filter===value} onClick={()=>setFilter(value)}>{label}</button>)}</div>
        {team.members.length===1&&team.members[0].id===team.current_staff_id&&<section className="panel"><Users size={26}/><h2 className="text-xl font-bold my-3">Tu equipo empieza aquí</h2><p className="muted">Por ahora solo estás tú. Invita a tus propietarios, gerentes o recepcionistas. Puedes hacerlo después de activar la sucursal.</p></section>}
        {!visible?.length?<p className="panel">No hay personas que coincidan con estos filtros.</p>:<ul className="grid gap-3">{visible.map(m=><li key={m.id} className="card flex flex-wrap items-center justify-between gap-4"><div className="min-w-0"><p className="font-bold break-all">{m.display_name||m.email}{m.id===team.current_staff_id?' · Tú':''}</p>{m.display_name&&<p className="caption break-all">{m.email}</p>}<p className="caption mt-2">{TEAM_ROLES[m.role].title} · {team.gyms.find(g=>g.id===m.gym_id)?.name??'Sucursal no disponible'}</p></div><div className="flex flex-wrap items-center gap-3"><span className="badge">{TEAM_STATUS[effectiveStatus(m,now)]}</span><button className="secondary" onClick={()=>setSelected(m.id)}>Ver detalle</button></div></li>)}</ul>}
        {member&&<section className="panel grid gap-5" aria-label="Detalle de personal"><div className="flex justify-between gap-3"><h2 className="text-xl font-bold break-all">{member.display_name||member.email}</h2><button className="quiet" onClick={()=>setSelected(null)}>Cerrar detalle</button></div><p>{TEAM_ROLES[member.role].text}</p>{team.simulation&&member.demo_invitation_url&&<Link className="secondary w-fit" href={member.demo_invitation_url}>Abrir invitación de demostración</Link>}<p className="caption">Reembolsos: solo cuando el caso configurado autoriza este rol.</p><p>Última actividad en el portal: {formatDate(member.last_activity_at)}</p>{member.expires_at&&<p>La invitación vence: {formatDate(member.expires_at)}</p>}{member.is_member&&<p className="notice">También es socio. Los cambios de personal no modifican su membresía.</p>}
          {member.id===team.current_staff_id?<p className="notice">Este es tu acceso. No puedes modificarlo desde tu propia ficha.</p>:<div className="flex flex-wrap gap-3">{effectiveStatus(member,now)==='active'?<><button className="secondary" onClick={()=>setAction('access')}>Cambiar rol o sucursal</button><button className="danger-outline" disabled={!canRemoveOwner(team,member)} onClick={()=>setAction('deactivate')}>Quitar acceso</button>{!canRemoveOwner(team,member)&&<p className="caption">La sucursal debe conservar un propietario activo.</p>}</>:['invited','expired'].includes(effectiveStatus(member,now))?<><button className="secondary" onClick={()=>setAction('resend')}>Reenviar invitación</button><button className="danger-outline" onClick={()=>setAction('cancel')}>Cancelar invitación</button></>:<button className="secondary" onClick={()=>setAction('reinvite')}>Invitar de nuevo</button>}</div>}
          <div><h3 className="font-bold mb-3">Historial de cambios</h3>{!member.history.length?<p className="caption">Sin cambios registrados.</p>:<ol className="grid gap-3">{[...member.history].reverse().map(h=><li key={h.id} className="card"><p className="font-semibold">{h.action}</p><p>{h.reason}</p><p className="caption">{h.actor} · {formatDate(h.occurred_at)}</p></li>)}</ol>}</div>
        </section>}
      </>}
    </>}
  </div>;
}

function AccessEditor({team,initialGymId,member,action,onCancel,onDone,onRefresh}:{team:Team;onRefresh:()=>void;initialGymId?:number;member?:TeamMember;action?:Action;onCancel:()=>void;onDone:(team:Team)=>void}) {
  const api=useStaffApi();
  const [email,setEmail]=useState(member?.email??''),[role,setRole]=useState<TeamRole|''>(member?.role??'');
  const [gym,setGym]=useState(String(member?.gym_id??(team.mode==='single'?team.gyms[0]?.id:initialGymId)??''));
  const [reason,setReason]=useState(''),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[errors,setErrors]=useState<Record<string,string>>({}),[error,setError]=useState('');
  const requestId=useRef<string|null>(null),heading=useRef<HTMLHeadingElement>(null);
  const editable=!member||action==='access';
  useEffect(()=>{heading.current?.focus();},[review]);
  async function submit(e:FormEvent){
    e.preventDefault();if(busy)return;
    const input={email:normalizedEmail(email),role:role as TeamRole,gym_id:Number(gym),reason:reason.trim()};
    const found=editable?validateTeamInvite(input,team,Date.now(),member?.id):!reason.trim()?{reason:'Escribe un motivo para el historial.'}:{};
    setErrors(found);if(Object.keys(found).length){setError('Revisa los campos marcados.');return;}
    if(!review){setError('');setReview(true);return;}
    setBusy(true);setError('');requestId.current??=crypto.randomUUID();
    try{
      const {res,body}=await api<Team & ApiError>(member?`staff/team/${member.id}/${action}/`:'staff/team/invitations/',{method:action==='access'?'PATCH':'POST',headers:{'Idempotency-Key':requestId.current},body:JSON.stringify(member?{reason:input.reason,revision:member.revision,...(action==='access'?{role:input.role,gym_id:input.gym_id}:{})}:input)});
      if(!res.ok||!body||!Array.isArray(body.members)){const fields=(body?.detail as {fields?:Record<string,string>}|undefined)?.fields;if(fields){setErrors(fields);setReview(false);requestId.current=null;}throw new Error(body?.message??'No pudimos guardar. Conservamos tus datos para reintentar.');}
      onDone(body);
    }catch(e){setError(e instanceof Error?e.message:'No pudimos guardar. Intenta de nuevo.');}finally{setBusy(false);}
  }
  const targetGym=team.gyms.find(g=>g.id===Number(gym));
  return <form className="panel grid gap-6 max-w-3xl" onSubmit={submit} noValidate>
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">{review?'Revisar y confirmar':member?ACTION[action!]: 'Invitar persona'}</h2>
    {!review?<>
      {!member?<Field id="team-email" label="Correo electrónico" info="Enviaremos una liga para registrarse o iniciar sesión y aceptar el acceso. No necesitas definir nombre ni contraseña." error={errors.email}><input className="input" id="team-email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby="team-email-error"/></Field>:<p className="break-all">{member.email}</p>}
      {editable&&<><Field id="team-role" label="Rol" info="Cada persona solo puede tener un rol y una sucursal en la organización." error={errors.role}><select className="input" id="team-role" value={role} onChange={e=>setRole(e.target.value as TeamRole)} aria-invalid={!!errors.role} aria-describedby="team-role-error"><option value="">Selecciona un rol</option>{ROLES.map(r=><option key={r} value={r}>{TEAM_ROLES[r].title}</option>)}</select></Field>{role&&<div className="notice"><ShieldCheck size={18} className="mb-2"/>{TEAM_ROLES[role].text}</div>}
      {team.mode==='multi'?<Field id="team-gym" label="Sucursal" info="Elige una sola sucursal. La lista se consulta al abrir Personal. Actualízala si acabas de crear una sucursal." error={errors.gym_id}><select id="team-gym" className="input" value={gym} onChange={e=>setGym(e.target.value)} aria-invalid={!!errors.gym_id} aria-describedby="team-gym-error"><option value="">Selecciona una sucursal</option>{team.gyms.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select><button type="button" className="quiet w-fit" onClick={onRefresh}>Actualizar sucursales</button></Field>:<p className="notice">Sucursal asignada automáticamente: {targetGym?.name??'No disponible'}</p>}</>}
      {action==='deactivate'&&<p className="notice">Perderá el acceso de personal a esta sucursal. Su historial y su membresía como socio se conservan.</p>}
      {action==='cancel'&&<p className="notice">La liga dejará de permitir aceptar esta invitación.</p>}
      {(action==='resend'||action==='reinvite')&&<p className="notice">Se enviará una nueva invitación al mismo correo para {TEAM_ROLES[member!.role].title} en {targetGym?.name}. Vencerá en 3 días. La persona deberá aceptarla; no se activa su acceso automáticamente.</p>}
      <Field id="team-reason" label="Motivo" info="El alta, cambio o baja se registra con tu identidad y este motivo en el historial." error={errors.reason}><textarea id="team-reason" className="input min-h-24" value={reason} onChange={e=>setReason(e.target.value)} aria-invalid={!!errors.reason} aria-describedby="team-reason-error"/></Field>
    </>:<div className="grid gap-4"><p className="break-all font-bold">{email}</p><p>{role&&TEAM_ROLES[role].title} · {targetGym?.name}</p>{editable&&role&&<p>{TEAM_ROLES[role].text}</p>}{member&&action==='access'&&<p className="notice">Acceso anterior: {TEAM_ROLES[member.role].title} en {team.gyms.find(g=>g.id===member.gym_id)?.name}. El nuevo acceso reemplaza la asignación anterior; no agrega otra sucursal.</p>}<p>Motivo: {reason}</p><p className="notice">{action==='deactivate'?'Quitarás su acceso de personal. Se conservarán su historial y su membresía.':action==='cancel'?'Cancelarás la invitación pendiente.':action==='access'?'Los permisos anteriores serán reemplazados.':'La invitación vencerá en 3 días. El acceso se habilita cuando la persona la acepta.'}</p>{team.simulation&&<p className="caption">Esta confirmación solo aplica a la demostración; no envía correo.</p>}</div>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="flex flex-wrap gap-3 justify-between"><button type="button" className="quiet" disabled={busy} onClick={onCancel}>Cancelar</button><div className="flex gap-3">{review&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setReview(false);requestId.current=null;}}>Volver a editar</button>}<button className={review&&(action==='deactivate'||action==='cancel')?"danger":"primary"} disabled={busy||team.mode==='unknown'}>{busy?'Guardando…':!review?'Revisar':team.simulation?'Confirmar simulación':member?ACTION[action!]:'Enviar invitación'}</button></div></div>
  </form>;
}
