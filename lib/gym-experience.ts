export type TenantCapabilities = {
  gym_limit: number | null;
  gym_count: number;
  gym_management_mode: "single" | "multi";
  primary_gym_id: number | null;
  can_create_gym: boolean;
};
export type GymExperience = { mode: "single" | "multi" | "unknown" | "invalid"; home: string; canCreate: boolean; message?: string };
export function gymExperience(tenant: TenantCapabilities | undefined, gyms: { id: number }[]): GymExperience {
  if (!tenant) return { mode: "unknown", home: "/admin/gimnasios", canCreate: false, message: "El paquete de tu organización aún no está disponible. La navegación no se ajustará por cantidad de gimnasios." };
  const invalid = (): GymExperience => ({ mode: "invalid", home: "/admin", canCreate: false, message: "El paquete y las sucursales asignadas no coinciden. Solicita que Axessa revise la configuración de tu organización." });
  if (!Number.isInteger(tenant.gym_count) || tenant.gym_count < 0 || typeof tenant.can_create_gym !== "boolean") return invalid();
  if (tenant.gym_limit !== null && (!Number.isInteger(tenant.gym_limit) || tenant.gym_limit < 1)) return invalid();
  if (tenant.gym_management_mode === "single") {
    if (tenant.gym_limit !== 1 || tenant.gym_count > 1 || gyms.length > 1) return invalid();
    if (tenant.gym_count === 0 && gyms.length === 0 && tenant.primary_gym_id === null && tenant.can_create_gym) return { mode: "single", home: "/admin/gimnasios/nuevo", canCreate: true };
    if (tenant.gym_count === 1 && gyms.length === 1 && gyms[0].id === tenant.primary_gym_id) return { mode: "single", home: `/admin/gimnasios/${tenant.primary_gym_id}`, canCreate: false };
    return invalid();
  }
  if (tenant.gym_management_mode !== "multi" || tenant.gym_limit === 1 || (tenant.gym_limit !== null && tenant.gym_count > tenant.gym_limit)) return invalid();
  return { mode: "multi", home: "/admin/gimnasios", canCreate: tenant.can_create_gym && (tenant.gym_limit === null || tenant.gym_count < tenant.gym_limit) };
}
