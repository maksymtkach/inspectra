"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clearAuthSession, getUserName, isAuthenticated } from "@/lib/auth-token";

export function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);

  useEffect(() => {
    setAuthenticated(isAuthenticated());
    setUserName(getUserName());
  }, [pathname]);

  const isActive = (href: string) => pathname.startsWith(href);

  function handleLogout() {
    clearAuthSession();
    router.push("/auth/login");
  }

  const navLink = (href: string, label: string) =>
    isActive(href)
      ? "rounded-lg bg-teal-50 px-3 py-1.5 text-sm font-medium text-teal-700 transition-colors"
      : "rounded-lg px-3 py-1.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900";

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
      <div className="layout-shell flex items-center justify-between py-3.5">
        <Link
          href="/"
          className="text-sm font-bold tracking-tight text-slate-900 hover:text-teal-700 transition-colors"
        >
          Inspectra
        </Link>

        <div className="flex items-center gap-1">
          {authenticated && (
            <>
              <Link href="/tests" className={navLink("/tests", "Тести")}>Тести</Link>
              <Link href="/flashcards" className={navLink("/flashcards", "Картки")}>Картки</Link>
              <Link href="/detector" className={navLink("/detector", "Детектор")}>Детектор</Link>
              <Link href="/research" className={navLink("/research", "Про систему")}>Про систему</Link>
              <div className="ml-2 h-4 w-px bg-slate-200" />
              {userName && (
                <span className="px-2 text-sm text-slate-400">{userName}</span>
              )}
              <button
                onClick={handleLogout}
                className="rounded-lg px-3 py-1.5 text-sm text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                Вийти
              </button>
            </>
          )}
          {!authenticated && (
            <>
              <Link href="/research" className={navLink("/research", "Про систему")}>Про систему</Link>
              <div className="h-4 w-px bg-slate-200" />
              <Link href="/auth/login" className="rounded-lg px-3 py-1.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900">
                Увійти
              </Link>
              <Link
                href="/auth/register"
                className="rounded-lg bg-teal-600 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-teal-700 active:scale-[0.98]"
              >
                Зареєструватися
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
