import GymList from "./gym-list";

export default function DashboardPage() {
  return (
    <>
      <h1 className="mb-[14px] font-display text-[clamp(2.4rem,9vw,3.65rem)] font-semibold leading-[1.05]">
        Gimnasios
      </h1>
      <p className="mb-6 text-[#A3A3A3]">Elige un gimnasio para entrar.</p>
      <GymList />
    </>
  );
}
