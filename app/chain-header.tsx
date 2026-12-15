import { chainBranding } from "../lib/chain-branding";
import ChainLogo from "./chain-logo";

export default function ChainHeader() {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-neutral-800 px-6 py-6 sm:px-9">
      <span className="font-display text-[1.4rem] font-semibold tracking-[0.19em]">BELLWORT</span>
      <span className="max-w-[50%] break-words border-l border-neutral-700 pl-3 text-right text-sm text-neutral-400" aria-label={`Cadena: ${chainBranding.name}`}>
        <ChainLogo name={chainBranding.name} />
      </span>
    </header>
  );
}
