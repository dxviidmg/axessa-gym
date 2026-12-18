"use client";

import { Redirect } from "../branches";

export default function LegacyRedirect({ to }: { to: string }) {
  return <Redirect to={to} />;
}
