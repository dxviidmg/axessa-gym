/** Public display configuration only; never use branding to authorize a tenant.
 * Replace this adapter with the owner-configured organization resolved by host/slug
 * once the public branding API contract is available.
 */
export const chainBranding = {
  name: process.env.NEXT_PUBLIC_CHAIN_NAME?.trim() || "BWellness",
  isExample: !process.env.NEXT_PUBLIC_CHAIN_NAME?.trim(),
};
