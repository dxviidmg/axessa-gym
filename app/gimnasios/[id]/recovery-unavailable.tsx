import Link from "next/link";

// Bandera apagada (lib/features.ts): la función existe pero aún no se publica a los socios.
export default function RecoveryUnavailable({ gymId }: { gymId: string }) {
  return (
    <div className="grid gap-4">
      <p role="status" className="notice">Por ahora esta opción no está disponible en la app. Acude a recepción para resolverlo.</p>
      <Link href={`/gimnasios/${gymId}`} className="secondary w-full">Volver a mi acceso</Link>
    </div>
  );
}
