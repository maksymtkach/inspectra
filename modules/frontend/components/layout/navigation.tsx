"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clearAuthSession, isAuthenticated } from "@/lib/auth-token";

export function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    setAuthenticated(isAuthenticated());
  }, [pathname]);

  const isActive = (href: string) => pathname.startsWith(href);

  function handleLogout() {
    clearAuthSession();
    router.push("/auth/login");
  }

  return (
    <nav className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 md:px-8 lg:px-10">
      <Link href="/" className="font-mono text-sm font-bold uppercase tracking-[0.18em] text-neutral-950">
        Inspectra
      </Link>
      <div className="flex items-center gap-5 text-sm md:gap-6">
        {authenticated && (
          <>
            <Link
              href="/tests"
              className={isActive("/tests") ? "text-neutral-950 font-medium" : "text-neutral-500 hover:text-neutral-950"}
            >
              Тести
            </Link>
            <Link
              href="/detector"
              className={isActive("/detector") ? "text-neutral-950 font-medium" : "text-neutral-500 hover:text-neutral-950"}
            >
              Детектор
            </Link>
            <button
              onClick={handleLogout}
              className="text-neutral-500 hover:text-neutral-950"
            >
              Вийти
            </button>
          </>
        )}
        {!authenticated && (
          <>
            <Link href="/auth/login" className="text-neutral-500 hover:text-neutral-950">
              Увійти
            </Link>
            <Link href="/auth/register" className="border border-neutral-950 bg-neutral-950 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800">
              Зареєструватися
            </Link>
          </>
        )}
      </div>
      </div>
    </nav>
  );
}
