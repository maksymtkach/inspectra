import type { Metadata } from "next";
import { Navigation } from "@/components/layout/navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: "Inspectra",
  description: "Inspectra допомагає створювати тести, збирати відповіді та аналізувати тексти на ознаки ШІ-генерації",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body className="min-h-screen bg-[#fbfbfa] text-[#111111] antialiased">
        <Navigation />
        <main>{children}</main>
      </body>
    </html>
  );
}
