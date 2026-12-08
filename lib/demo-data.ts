// Datos de ejemplo para las pantallas que aún no tienen API (vista previa, ADM-001).
// Solo existen con los mocks activos: el simulador (mocks/world.ts) registra su proveedor al
// arrancar. Sin mocks, demoRows regresa null y la pantalla usa sus propios ejemplos o queda vacía.
type Row = Record<string, string>;
type Provider = (moduleId: string, scope: string) => Row[] | null;

let provider: Provider | null = null;

export function registerDemoData(next: Provider) {
  provider = next;
}

export const demoRows = (moduleId: string, scope: string): Row[] | null => provider?.(moduleId, scope) ?? null;
