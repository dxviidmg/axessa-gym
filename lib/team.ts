import type { Team, TeamInvite, TeamMember, TeamRole } from './api/types';

export const TEAM_ROLES: Record<TeamRole, { title: string; text: string }> = {
  owner: { title: 'Propietario', text: 'Administra personal, precios, planes y documentos, además de la operación.' },
  manager: { title: 'Gerente', text: 'Supervisa operación, reportes y clases. Puede rechazar identidad y rescindir con motivo. No administra personal ni cambia precios.' },
  receptionist: { title: 'Recepcionista', text: 'Atiende inscripciones, validación de identidad y accesos. No cambia precios, rechaza identidad ni administra personal.' },
};
export const TEAM_STATUS = {invited: 'Invitación pendiente', expired: 'Invitación vencida', active: 'Con acceso', inactive: 'Sin acceso', cancelled: 'Invitación cancelada'};
export const normalizedEmail = (value: string) => value.trim().toLowerCase();
export function effectiveStatus(member: TeamMember, now: number): TeamMember['status'] {
  return member.status === 'invited' && member.expires_at && Date.parse(member.expires_at) <= now ? 'expired' : member.status;
}
export function usedSlots(team: Team, gymId: number, role: TeamRole, now: number, excludeId?: number) {
  return team.members.filter(m => m.id !== excludeId && m.gym_id === gymId && m.role === role && ['active', 'invited'].includes(effectiveStatus(m, now))).length;
}
export function validateTeamInvite(input: Partial<TeamInvite>, team: Team, now: number, excludeId?: number) {
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email ?? '')) errors.email = 'Escribe un correo válido.';
  else if (team.members.some(m => m.id !== excludeId && normalizedEmail(m.email) === normalizedEmail(input.email!))) errors.email = 'Esta persona ya está registrada en tu organización. Abre su ficha para administrar su acceso.';
  if (!input.role || !Object.hasOwn(TEAM_ROLES, input.role)) errors.role = 'Selecciona un rol.';
  if (!team.gyms.some(g => g.id === input.gym_id)) errors.gym_id = 'Selecciona una sucursal disponible.';
  if (input.role && Object.hasOwn(TEAM_ROLES, input.role) && input.gym_id && usedSlots(team, input.gym_id, input.role, now, excludeId) >= team.limits[input.role]) errors.role = `Esta sucursal ya tiene los ${team.limits[input.role]} lugares de este rol ocupados o reservados.`;
  if (!input.reason?.trim()) errors.reason = 'Escribe el motivo para el historial.';
  return errors;
}
export function canRemoveOwner(team: Team, member: TeamMember) {
  return member.role !== 'owner' || member.status !== 'active' || team.members.some(m => m.id !== member.id && m.gym_id === member.gym_id && m.role === 'owner' && m.status === 'active');
}
