import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Detection Platform",
  description: "Create tests, collect answers, and detect AI-generated content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
