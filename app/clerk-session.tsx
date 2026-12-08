"use client";

import { useAuth, useClerk, useUser } from "@clerk/nextjs";
import { useMemo } from "react";

import { API_BASE } from "@/lib/api-base";
import { SessionProvider, type AppSession } from "./session-context";

// Adaptador real: Clerk y el backend configurado. Conserva el comportamiento anterior.
export default function ClerkSession({ children }: { children: React.ReactNode }) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { user } = useUser();
  const firstName = user?.firstName ?? "";
  const lastName = user?.lastName ?? "";
  const phone = (user?.primaryPhoneNumber?.phoneNumber ?? "").replace(/\D/g, "").slice(-10);
  const value = useMemo<AppSession>(
    () => ({
      mode: "real",
      apiBase: API_BASE ?? "",
      getToken: () => getToken(),
      signOut: () => void signOut({ redirectUrl: "/sign-in" }),
      onUnauthorized: () => window.location.assign("/sign-in"),
      demo: null,
      ready: Boolean(isLoaded && isSignedIn),
      identity: user ? { firstName, lastName, phone } : null,
    }),
    [getToken, signOut, isLoaded, isSignedIn, user, firstName, lastName, phone],
  );
  return <SessionProvider value={value}>{children}</SessionProvider>;
}
