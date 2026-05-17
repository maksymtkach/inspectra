import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Navigation } from "@/components/layout/navigation";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Inspectra",
  description: "Inspectra допомагає створювати тести, збирати відповіді та аналізувати тексти на ознаки ШІ-генерації",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={inter.variable}>
      <body className={`min-h-screen bg-slate-50 text-slate-900 antialiased ${inter.className}`}>
        <Navigation />
        <main>{children}</main>
      </body>
    </html>
  );
}
