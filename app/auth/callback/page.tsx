"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";

export default function PostSignInRedirect() {
  const { isLoaded } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (isLoaded) router.replace("/dashboard");
  }, [isLoaded, router]);

  return null;
}
