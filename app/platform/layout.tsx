import Shell from "../admin/(portal)/shell";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
