import AppLock from "./app-lock";
import PasskeyOffer from "./passkey-offer";
import SessionButton from "./session-button";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-svh bg-black text-white sm:p-6">
      <div className="mx-auto flex min-h-svh w-full max-w-[520px] flex-col bg-black sm:min-h-[calc(100svh-3rem)] sm:overflow-hidden sm:rounded-[20px] sm:border sm:border-neutral-700">
        <header className="flex items-center justify-between gap-4 px-[clamp(20px,6vw,36px)] py-[22px]">
          <div className="flex items-center">
            <span className="font-display text-[1.4rem] font-semibold tracking-[0.19em]">
              BELLWORT
            </span>
            <span className="ml-3 border-l border-neutral-700 pl-3 text-xs text-neutral-400">
              Gimnasio
            </span>
          </div>
          <SessionButton />
        </header>
        <main className="flex-1 px-[clamp(20px,6vw,36px)] pb-[26px] pt-[34px]">
          <AppLock />
          <PasskeyOffer />
          {children}
        </main>
        <footer className="mx-[clamp(20px,6vw,36px)] border-t border-neutral-700 py-[18px] text-[0.83rem] text-neutral-400">
          Tecnología Axessa
        </footer>
      </div>
    </div>
  );
}
