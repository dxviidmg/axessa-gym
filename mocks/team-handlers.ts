import { delay, http, HttpResponse } from 'msw';
import type { Me, Team, TeamInvite, TeamMember, TeamInvitationPreview } from '../lib/api/types';
import { canRemoveOwner, effectiveStatus, normalizedEmail, TEAM_ROLES, validateTeamInvite } from '../lib/team';
import { activeScenario, scenarioFor } from './scenarios';
import { withCreatedGyms } from './created-gyms';

const key = () => `mock:team:${activeScenario('me')}:${activeScenario('team')}`;
export function mockTeam(): Team {
  const base = structuredClone(scenarioFor('team').body) as Team;
  const me = withCreatedGyms(scenarioFor('me').body as Me);
  let team = base;
  try { const stored = localStorage.getItem(key()); if (stored) team = JSON.parse(stored); } catch {}
  const gyms = me.staff?.gyms ?? [];
  const mode = me.tenant?.gym_management_mode ?? 'unknown';
  team = {...team, mode, gyms, members: team.members.map(m => ({...m, status: effectiveStatus(m, Date.now()), gym_id: mode === 'single' && gyms[0] ? gyms[0].id : m.gym_id}))};
  team.members = team.members.map(m => ({...m, expires_at: m.status === "invited" && !m.expires_at ? expires() : m.expires_at, demo_invitation_url: m.status === "invited" ? `/admin/invitacion?token=demo-${m.id}-${m.revision}` : null}));
  save(team);
  return team;
}
const save = (team: Team) => localStorage.setItem(key(), JSON.stringify(team));
const error = (message: string, status = 409, fields?: Record<string,string>) => HttpResponse.json({code:'TEAM_CONFLICT',message,detail:fields ? {fields} : null},{status});
function gate() {
  for (const endpoint of ['me','team'] as const) {
    const scenario = scenarioFor(endpoint);
    if (scenario.status !== 200) return HttpResponse.json(scenario.body as object,{status:scenario.status});
  }
  if ((scenarioFor('me').body as Me).staff?.role !== 'owner') return error('Solo el propietario administra personal.',403);
  return null;
}
function event(action: string, reason: string) { return {id:crypto.randomUUID(),action,reason,actor:'Propietario (demostración)',occurred_at:new Date().toISOString()}; }
const expires = () => new Date(Date.now() + 3 * 86400000).toISOString();
const invitations = new Map<string, {body:string; team:Team}>();

function invitation(token: string) {
  const team=mockTeam();
  const member=team.members.find(m=>`demo-${m.id}-${m.revision}`===token);
  return {team,member};
}
function preview(team: Team, m: TeamMember): TeamInvitationPreview {
  return {email_hint:m.email.replace(/^(.).*@/, '$1***@'),gym_name:team.gyms.find(g=>g.id===m.gym_id)?.name??'Sucursal',role:m.role,status:m.status==='active'?'accepted':m.status==='invited'?'invited':m.status==='expired'?'expired':'cancelled',expires_at:m.expires_at,simulation:true};
}
export const teamHandlers = [
  http.get('*/api/staff-invitations/:token/',({params})=>{
    const {team,member}=invitation(String(params.token));return member?HttpResponse.json(preview(team,member)):error('La invitación no está disponible.',404);
  }),
  http.post('*/api/staff-invitations/:token/accept/',({params,request})=>{
    const {team,member}=invitation(String(params.token));
    if(!member)return error('La invitación no está disponible.',404);
    const auth=request.headers.get('Authorization');if(!auth||auth==='Bearer null')return error('Inicia sesión para aceptar.',401);
    if(member.status==='active')return HttpResponse.json(preview(team,member));
    if(member.status!=='invited')return error('La invitación venció o fue cancelada.');
    // MSW no verifica tokens Clerk: simulación explícita. Django debe cotejar el correo verificado y la unicidad global.
    member.status='active';member.demo_invitation_url=null;member.history.push(event('Invitación aceptada (simulación)','Aceptación desde la liga de demostración'));
    save(team);return HttpResponse.json(preview(team,member));
  }),
  http.get('*/api/staff/team/', async () => {await delay(200); return gate() ?? HttpResponse.json(mockTeam());}),
  http.post('*/api/staff/team/invitations/', async ({request}) => {
    await delay(200); const denied=gate(); if(denied) return denied;
    const input=await request.json() as TeamInvite;
    const idem=request.headers.get('Idempotency-Key'); if(!idem) return error('Falta la referencia de la solicitud.',400);
    const requestKey=`${key()}:${idem}`, encoded=JSON.stringify(input), repeated=invitations.get(requestKey);
    if(repeated) return repeated.body === encoded ? HttpResponse.json(repeated.team) : error('La solicitud cambió. Vuelve a revisar la invitación.');
    const team=mockTeam(), errors=validateTeamInvite(input,team,Date.now());
    if(Object.keys(errors).length) return error('Revisa los campos marcados.',400,errors);
    const member:TeamMember={id:Math.max(0,...team.members.map(m=>m.id))+1,display_name:'',email:normalizedEmail(input.email),role:input.role,gym_id:input.gym_id,status:'invited',expires_at:expires(),last_activity_at:null,is_member:false,enforce_work_schedule:false,revision:1,history:[event('Invitación creada (simulación)',input.reason)]};
    member.demo_invitation_url=`/admin/invitacion?token=demo-${member.id}-${member.revision}`;
    const next={...team,members:[...team.members,member]};save(next);invitations.set(requestKey,{body:encoded,team:next});return HttpResponse.json(next);
  }),
  ...(['access','resend','cancel','deactivate','reinvite'] as const).map(action => http[action==='access'?'patch':'post'](`*/api/staff/team/:staffId/${action}/`,async({params,request})=>{
    await delay(200);const denied=gate();if(denied)return denied;
    const team=mockTeam(),member=team.members.find(m=>m.id===Number(params.staffId));if(!member)return error('No encontramos a esta persona.',404);
    const input=await request.json() as {reason:string;revision:number;role?:TeamMember['role'];gym_id?:number};
    if(input.revision!==member.revision)return error('El acceso cambió. Actualiza la lista antes de continuar.');
    if(!input.reason?.trim())return error('Escribe un motivo.',400,{reason:'Escribe un motivo.'});
    if(member.id===team.current_staff_id)return error('No puedes modificar tu propio acceso desde esta pantalla.');
    let next={...member,revision:member.revision+1};let label='';
    if(action==='access'){
      if(member.status!=='active')return error('Solo puedes editar un acceso activo.');
      const errors=validateTeamInvite({...input,email:member.email},team,Date.now(),member.id);if(Object.keys(errors).length)return error('Revisa el acceso.',400,errors);
      if(!canRemoveOwner(team,member)&&(input.role!=='owner'||input.gym_id!==member.gym_id))return error('La sucursal debe conservar al menos un propietario activo.');
      next={...next,role:input.role!,gym_id:input.gym_id!};label=`Acceso actualizado: ${TEAM_ROLES[member.role].title} / sucursal ${member.gym_id} → ${TEAM_ROLES[next.role].title} / sucursal ${next.gym_id}`;
    }else if(action==='deactivate'){
      if(member.status!=='active'||!canRemoveOwner(team,member))return error('No puedes quitar este acceso. La sucursal debe conservar un propietario activo.');
      next.status='inactive';label='Acceso de personal retirado';
    }else if(action==='cancel'){
      if(!['invited','expired'].includes(member.status))return error('Esta invitación ya no se puede cancelar.');
      next.status='cancelled';next.expires_at=null;label='Invitación cancelada';
    }else{
      if(!(action==='resend'?['invited','expired']:['inactive','cancelled']).includes(member.status))return error('Esta acción ya no está disponible.');
      const errors=validateTeamInvite({email:member.email,role:member.role,gym_id:member.gym_id,reason:input.reason},team,Date.now(),member.id);
      if(Object.keys(errors).length)return error('No hay cupo o la sucursal ya no está disponible.',409,errors);
      next.status='invited';next.expires_at=expires();label='Nueva invitación creada (simulación)';
    }
    next.demo_invitation_url=next.status==='invited'?`/admin/invitacion?token=demo-${next.id}-${next.revision}`:null;
    next.history=[...member.history,event(label,input.reason)];const result={...team,members:team.members.map(m=>m.id===next.id?next:m)};save(result);return HttpResponse.json(result);
  })),
];
