import GoogleData from "./google-data";
import Me from "./me";

export default function DebugPage() {
  return (
    <>
      <h1 className="font-display text-3xl font-semibold">Depuración</h1>
      <Me />
      <GoogleData />
    </>
  );
}
