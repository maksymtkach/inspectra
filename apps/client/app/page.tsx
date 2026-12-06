import Link from "next/link";
import {
  HomeCta,
  HomeHero,
  HomePrinciples,
  HomeWorkflow,
} from "@/components/home/sections";

export default function HomePage() {
  return (
    <main className="min-h-[calc(100vh-56px)] bg-white text-slate-900">
      <HomeHero />
      <HomePrinciples />
      <HomeWorkflow />
      <HomeCta />
    </main>
  );
}
