"use client";

import { Redirect, toBranch, useTargetBranch } from "./branches";
import { useStaff } from "./shell";

export default function BranchRedirect({ section, tab }: { section?: string; tab?: string }) {
  const { staff } = useStaff();
  return <Redirect to={toBranch(useTargetBranch(staff.gyms), section, tab)} />;
}
