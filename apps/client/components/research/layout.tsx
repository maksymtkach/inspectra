import Link from "next/link";
import { TOC } from "@/components/research/shared";

export function ResearchSidebar() {
  return (
    <aside className="hidden lg:block">
      <div className="sticky top-20">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
          Зміст
        </p>
        <nav className="space-y-0.5">
          {TOC.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="block rounded px-2 py-1.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="mt-8 space-y-2">
          <Link
            href="/detector"
            className="block rounded-lg bg-teal-600 px-3 py-2 text-center text-xs font-medium text-white shadow-sm transition-colors hover:bg-teal-700"
          >
            Спробувати детектор
          </Link>
          <Link
            href="/tests"
            className="block rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
          >
            Перейти до тестів
          </Link>
        </div>
      </div>
    </aside>
  );
}

export function ResearchHero() {
  return (
    <div className="mb-8">
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-teal-500">
        Документація
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
        Як працює Inspectra
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500">
        Технічний та методологічний опис системи підтримки академічної доброчесності.
        Сторінка призначена для викладачів, дослідників і всіх, хто хоче зрозуміти
        логіку роботи платформи.
      </p>
    </div>
  );
}
