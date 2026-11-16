import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[520px] flex-col justify-center px-6 py-10">
      <p className="mb-6 font-display text-[1.4rem] font-semibold tracking-[0.19em]">BELLWORT</p>
      <h1 className="title mb-4">Tu gimnasio, a un QR de distancia</h1>
      <p className="muted mb-8 leading-relaxed">
        Inscríbete, paga y entra con tu código de acceso.
      </p>
      <div className="grid gap-3">
        <Link href="/sign-in" className="primary w-full">
          Iniciar sesión
        </Link>
        <Link href="/gimnasios" className="secondary w-full">
          Ver gimnasios
        </Link>
      </div>
    </main>
  );
}
