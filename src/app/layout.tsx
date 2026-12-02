import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DecisionHarbor",
  description: "Decisões, pendências e evidências reunidas por projeto.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
