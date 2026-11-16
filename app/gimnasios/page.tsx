import GymList from "./gym-list";

export default function DashboardPage() {
  return (
    <>
      <h1 className="mb-[14px] title">
        Gimnasios
      </h1>
      <p className="mb-6 text-neutral-400">Elige un gimnasio para entrar.</p>
      <GymList />
    </>
  );
}
