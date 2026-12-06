"use client";

import { useState, type FormEvent, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { Button, Input, SectionLabel } from "@/components/ui";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleRegister(event: FormEvent) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await ApiClient.auth.register(name, email, password);
      const loginHref = redirect ? `/auth/login?redirect=${encodeURIComponent(redirect)}` : "/auth/login";
      router.push(loginHref);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка реєстрації");
    } finally {
      setIsSubmitting(false);
    }
  }

  const loginHref = redirect ? `/auth/login?redirect=${encodeURIComponent(redirect)}` : "/auth/login";

  return (
    <div className="page-shell flex min-h-[calc(100vh-56px)] items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 shadow-sm md:p-10">
        <SectionLabel as="div" className="mb-1">Inspectra</SectionLabel>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-slate-900">Реєстрація</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500">
          {redirect
            ? "Створіть акаунт, щоб пройти тест. Після реєстрації потрібно буде увійти."
            : "Створіть акаунт, щоб працювати з тестами, відповідями та перевіркою тексту в одному середовищі."}
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="mt-8 flex flex-col gap-4">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">Ім'я</label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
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
              minLength={8}
              required
            />
            <p className="mt-1 text-xs text-neutral-400">Мінімум 8 символів</p>
          </div>
          <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full justify-center">
            {isSubmitting ? "Триває реєстрація..." : "Зареєструватися"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          Вже є акаунт?{" "}
          <Link href={loginHref} className="font-medium text-teal-600 hover:text-teal-700">
            Увійти
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
