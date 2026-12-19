"use client";

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { SignIn, SignUp, useAuth, useClerk } from '@clerk/nextjs';
import type { TeamInvitationPreview } from '@/lib/api/types';
import { TEAM_ROLES } from '@/lib/team';
import { useApi } from '../../gimnasios/use-api';

export default function StaffInvitationPage(){
  return <div className="admin-ui min-h-screen bg-neutral-950 p-5"><main className="mx-auto max-w-xl py-10"><p className="eyebrow mb-5">Axessa · Invitación de personal</p><Suspense fallback={<p>Cargando invitación…</p>}><Invitation/></Suspense></main></div>;
}
function Invitation(){
  const params=useSearchParams(),token=params.get('token')??'',register=params.get('mode')==='register';
  const api=useApi(),{isLoaded,isSignedIn}=useAuth(),{signOut}=useClerk();
  const [data,setData]=useState<TeamInvitationPreview|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[attempt,retry]=useState(0);
  const target=`/admin/invitacion?token=${encodeURIComponent(token)}`;
  useEffect(()=>{
    if(!isLoaded||!token)return;
    let active=true;
    api(`/api/staff-invitations/${encodeURIComponent(token)}/`).then(({res,body})=>{
      if(!active)return;
      if(!res.ok||!body?.role){setError(body?.message??'Esta invitación no está disponible. Pide al propietario una nueva.');setData(null);}
      else{setData(body);setError('');}
    }).catch(()=>active&&setError('No pudimos consultar la invitación. Intenta de nuevo.'));
    return()=>{active=false;};
  },[api,token,isLoaded,isSignedIn,attempt]);
  async function accept(){
    setBusy(true);setError('');
    try{
      const {res,body}=await api(`/api/staff-invitations/${encodeURIComponent(token)}/accept/`,{method:'POST'});
      if(!res.ok||body?.status!=='accepted')throw new Error(body?.message??'No pudimos aceptar. Verifica que uses el correo al que se envió la invitación.');
      setData(body);
    }catch(e){setError(e instanceof Error?e.message:'Intenta de nuevo.');}finally{setBusy(false);}
  }
  if(!token)return <p className="notice">Falta la liga de invitación. Abre la que recibiste por correo.</p>;
  return <section className="panel grid gap-5"><h1 className="title">Únete al equipo</h1>{error&&<div role="alert" className="notice">{error}<button className="quiet block" onClick={()=>retry(n=>n+1)}>Reintentar</button></div>}
    {!data&&!error&&<p role="status">Consultando invitación…</p>}
    {data&&<>{data.simulation&&<p className="notice">Invitación de demostración. Aceptarla cambia solo los datos simulados; no concede permisos reales.</p>}<h2 className="text-xl font-bold">{data.gym_name}</h2><p>{TEAM_ROLES[data.role].title} · {data.email_hint}</p><p className="muted">{TEAM_ROLES[data.role].text}</p>
      {data.status==='accepted'?<><p role="status" className="notice">{data.simulation?'Aceptación simulada registrada.':'Aceptaste la invitación. Tu acceso está vinculado a esta sucursal.'}</p><Link className="primary" href="/admin">Ir al portal</Link></>:data.status!=='invited'?<p className="notice">Esta invitación {data.status==='expired'?'venció':'fue cancelada'}. Pide al propietario una nueva.</p>:<>
        {data.expires_at&&<p className="caption">Vence el {new Date(data.expires_at).toLocaleString('es-MX')}.</p>}
        {!isLoaded?<p>Cargando cuenta…</p>:!isSignedIn?<><p>Usa el correo al que recibiste la invitación. Si ya eres socio, utiliza tu misma cuenta.</p>{register?<SignUp routing="hash" forceRedirectUrl={target} signInUrl={target}/>:<SignIn routing="hash" forceRedirectUrl={target} signUpForceRedirectUrl={target} signUpUrl={`${target}&mode=register`}/>}</>:<><p>Aceptar te asignará un rol y una sucursal como personal. Tu membresía de socio, si tienes una, se conserva.</p><button className="primary" disabled={busy} onClick={accept}>{busy?'Aceptando…':'Aceptar invitación'}</button><button className="quiet" disabled={busy} onClick={()=>void signOut({redirectUrl:target})}>Usar otra cuenta</button></>}
      </>}
    </>}
  </section>;
}
