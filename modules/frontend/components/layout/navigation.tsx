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
    <nav className="border-b bg-white px-6 py-3 flex items-center justify-between">
      <Link href="/" className="font-bold text-lg">
        AI Detection
      </Link>
      <div className="flex items-center gap-6 text-sm">
        {authenticated && (
          <>
            <Link
              href="/dashboard"
              className={isActive("/dashboard") ? "font-semibold" : "text-gray-600 hover:text-black"}
            >
              Dashboard
            </Link>
            <Link
              href="/tests"
              className={isActive("/tests") ? "font-semibold" : "text-gray-600 hover:text-black"}
            >
              Tests
            </Link>
            <Link
              href="/detector"
              className={isActive("/detector") ? "font-semibold" : "text-gray-600 hover:text-black"}
            >
              Detector
            </Link>
            <button
              onClick={handleLogout}
              className="text-gray-600 hover:text-black"
            >
              Logout
            </button>
          </>
        )}
        {!authenticated && (
          <>
            <Link href="/auth/login" className="text-gray-600 hover:text-black">
              Login
            </Link>
            <Link href="/auth/register" className="px-3 py-1 bg-black text-white rounded text-sm">
              Register
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
