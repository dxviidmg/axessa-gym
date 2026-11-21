"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useGymExperience } from "../shell";

// En un paquete de un solo gym el listado no aplica: se redirige a configurar el gym existente
// o a crear el primero. Si el paquete aún no llega del backend o es inconsistente, se avisa
// sin inferir el modo.
export default function GymExperienceGuard() {
  const experience = useGymExperience();
  const router = useRouter();
  const single = experience?.mode === "single";
  const home = experience?.home;

  useEffect(() => {
    if (single && home) router.replace(home);
  }, [single, home, router]);

  if (!experience || experience.mode === "multi" || single) return null;
  return (
    <p role={experience.mode === "invalid" ? "alert" : "status"} className="notice mb-6 max-w-3xl">
      {experience.message}
    </p>
  );
}
