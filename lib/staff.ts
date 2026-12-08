import type { Me, Role } from "./api/types";

// Contrato de GET /api/me/ (docs/api/openapi.yaml).
export type { Role };
export type StaffMe = Me;

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Propietario",
  manager: "Gerente",
  receptionist: "Recepcionista",
  superadmin: "Superadmin",
};

// RN-16: rechazar una identidad es de manager u owner.
export const canReject = (role: Role) => role === "owner" || role === "manager";
// Verificar y capturar documentos lo hace quien atiende el mostrador.
export const canCapture = (role: Role) => role !== "superadmin";
// Las imágenes de la identificación (INE o pasaporte) solo se necesitan para validar. Ya validado el
// socio, recepción solo ve su fotografía; gerente y propietario conservan el acceso para auditoría.
// El backend debe aplicar la misma regla al servir el archivo: ocultarlo aquí no es protección.
export const canViewIdDocuments = (role: Role, verified: boolean) => !(verified && role === "receptionist");

export const canEditPrices = (role: Role) => role === "owner";
export const canRescind = (role: Role) => role === "owner" || role === "manager";
export const canRemoteOpen = (role: Role) => ["owner", "manager", "receptionist"].includes(role);
export const canProgramClasses = canRescind;
export const canVoidCharges = canEditPrices;
export const canRefund = (role: Role, authorizedRoles: Role[] = []) => authorizedRoles.includes(role);
