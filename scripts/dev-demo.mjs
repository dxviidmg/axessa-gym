// Demo local sin Clerk (docs/14): arranca `next dev` solo en loopback con la demo y los mocks
// activados. Funciona igual en Windows (npm.cmd run dev:demo) y en macOS/Linux. No edita .env.local.
// Uso: npm run dev:demo            → http://admin.localhost:3000/demo
//      npm run dev:demo -- -p 3001 → otro puerto
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const args = ["dev", "--hostname", "127.0.0.1", ...process.argv.slice(2)];
const port = (() => {
  const i = args.findIndex((a) => a === "-p" || a === "--port");
  return i >= 0 ? args[i + 1] : "3000";
})();

console.log(`\nDemo local · Datos ficticios · Sin conexión al gimnasio\nAbre http://admin.localhost:${port}/demo (solo esta computadora).\n`);

const child = spawn(process.execPath, [next, ...args], {
  stdio: "inherit",
  // La demo muestra también los flujos detrás de bandera para revisarlos (lib/features.ts).
  env: { ...process.env, LOCAL_REVIEW_MODE: "true", NEXT_PUBLIC_API_MOCKING: "enabled", NEXT_PUBLIC_GP_PAYMENT_RECOVERY: "enabled", NEXT_PUBLIC_GP_CLASS_BOOKING: "enabled" },
});
child.on("exit", (code) => process.exit(code ?? 0));
