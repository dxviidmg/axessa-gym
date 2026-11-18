import GymsOverview from "./gyms-overview";

export default function GymsPage() {
  return (
    <>
      <h1 className="mb-[14px] title">Gimnasios</h1>
      <p className="mb-6 text-neutral-400">Todas las sucursales de tu organización.</p>
      <GymsOverview />
    </>
  );
}
