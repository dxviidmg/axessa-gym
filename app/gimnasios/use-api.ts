"use client";

import { useCallback } from "react";
import { useAuth } from "@clerk/nextjs";

import { API_BASE as API } from "@/lib/api-base";

export function useApi() {
  const { getToken } = useAuth();

  return useCallback(
    async (path: string, init?: RequestInit) => {
      const res = await fetch(`${API}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getToken()}`,
        },
      });
      return { res, body: await res.json().catch(() => null) };
    },
    [getToken],
  );
}

export type Membership = {
  member_id: number;
  gym: { id: number; name: string };
  kind: string;
  status: string;
  verification_status: "pending" | "verified";
  subscription: { status: string; plan: string } | null;
  access: { allowed: boolean; reason: string; message: string };
};

export type Gym = {
  id: number;
  name: string;
  enrollment_fee: string;
  maintenance_fee: string;
  plans: { id: number; name: string; monthly_price: string; benefits: string[] }[];
  membership: Membership | null;
};

export const mxn = (value: string | number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    Number(value),
  );
