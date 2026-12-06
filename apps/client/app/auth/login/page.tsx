"use client";

import { useState, type FormEvent, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { saveAuthSession } from "@/lib/auth-token";
import { Button, Input, SectionLabel } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const token = await ApiClient.auth.login(email, password);
      saveAuthSession(token.accessToken, token.userId, token.name);
      router.push(redirect ?? "/tests");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка входу");
    } finally {
      setIsSubmitting(false);
    }
  }

  const registerHref = redirect ? `/auth/register?redirect=${encodeURIComponent(redirect)}` : "/auth/register";

  return (
    <div className="page-shell flex min-h-[calc(100vh-56px)] items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 shadow-sm md:p-10">
        <SectionLabel as="div" className="mb-1">Inspectra</SectionLabel>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-slate-900">Вхід</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500">
          {redirect
            ? "Увійдіть або зареєструйтесь, щоб перейти до тесту."
            : "Увійдіть у платформу, щоб перейти безпосередньо до тестів і керування відповідями."}
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-8 flex flex-col gap-4">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">Пароль</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full justify-center">
            {isSubmitting ? "Виконується вхід..." : "Увійти"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          Немає акаунту?{" "}
          <Link href={registerHref} className="font-medium text-teal-600 hover:text-teal-700">
            Зареєструватися
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
