import type { Metadata } from "next";
import { company } from "@/config/company";
import "../../styles/globals.css";

export const metadata: Metadata = {
  title: `${company.brand} - Sistema de Gerenciamento para Oficinas Automotivas`,
  description: "Sistema de gerenciamento para oficinas automotivas",
  icons: {
    icon: "/images/logo-f1.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
