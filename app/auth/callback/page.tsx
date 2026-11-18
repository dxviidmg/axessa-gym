"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";

import { useApi } from "../../gimnasios/use-api";

// El personal entra al portal; los socios, a sus gimnasios. El rol lo decide la API.
export default function PostSignInRedirect() {
  const { isLoaded, isSignedIn } = useUser();
  const api = useApi();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) return router.replace("/sign-in");
    api("/api/me/")
      .then(({ body }) => router.replace(body?.staff ? "/admin" : "/gimnasios"))
      .catch(() => router.replace("/gimnasios"));
  }, [isLoaded, isSignedIn, api, router]);

  return null;
}
