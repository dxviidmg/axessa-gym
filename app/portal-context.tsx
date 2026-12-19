"use client";

import { createContext, useContext } from "react";
import type { Portal } from "@/lib/portals";

const PortalContext = createContext<Portal>("legacy");
export const usePortal = () => useContext(PortalContext);

export function PortalProvider({ portal, children }: { portal: Portal; children: React.ReactNode }) {
  return <PortalContext.Provider value={portal}>{children}</PortalContext.Provider>;
}
