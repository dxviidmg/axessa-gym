import type { GuestPass } from './api/types';

// Se valida el pase, nunca el saldo posterior del titular. El servidor decide qr_allowed.
export function canShowGuestQr(pass: GuestPass, now = Date.now()) {
  return pass.qr_allowed && pass.state === 'authorized' && (!pass.expires_at || Date.parse(pass.expires_at) > now);
}
export const guestStatus: Record<GuestPass['state'], string> = {
  pending_registration: 'Falta completar el registro', pending_verification: 'Falta validación en recepción', authorized: 'Invitado autorizado', used: 'Pase utilizado', expired: 'Pase vencido', cancelled: 'Invitación cancelada',
};
