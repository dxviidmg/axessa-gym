export type Role = "owner" | "manager" | "receptionist" | "superadmin";

export type StaffMe = {
  tenant?: import("./gym-experience").TenantCapabilities;
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  staff?: { role: Role; gyms: { id: number; name: string }[] };
};

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  receptionist: "Recepción",
  superadmin: "Superadmin",
};

// RN-16: rechazar una identidad es de manager u owner.
export const canReject = (role: Role) => role === "owner" || role === "manager";
// Verificar y capturar documentos lo hace quien atiende el mostrador.
export const canCapture = (role: Role) => role !== "superadmin";

export const canEditPrices = (role: Role) => role === "owner";
export const canRescind = (role: Role) => role === "owner" || role === "manager";
export const canRemoteOpen = (role: Role) => ["owner", "manager", "receptionist"].includes(role);
export const canProgramClasses = canRescind;
export const canVoidCharges = canEditPrices;
export const canRefund = (role: Role, authorizedRoles: Role[] = []) => authorizedRoles.includes(role);
