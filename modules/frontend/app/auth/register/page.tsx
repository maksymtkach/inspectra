"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { Button, Input, SectionLabel } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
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
      router.push("/auth/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка реєстрації");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-shell flex min-h-[calc(100vh-56px)] items-center justify-center">
      <div className="w-full max-w-md border border-neutral-200 bg-white p-8 md:p-10">
        <SectionLabel as="div" className="mb-1">Inspectra</SectionLabel>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-neutral-950">Реєстрація</h1>
        <p className="mt-3 text-sm leading-7 text-neutral-600">
          Створіть акаунт, щоб працювати з тестами, відповідями та перевіркою тексту в одному середовищі.
        </p>

        {error && (
          <div className="mb-4 p-3 border border-red-200 bg-red-50 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="mt-8 flex flex-col gap-4">
          <div>
            <SectionLabel as="div" className="mb-2">Ім'я</SectionLabel>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <SectionLabel as="div" className="mb-2">Email</SectionLabel>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <SectionLabel as="div" className="mb-2">Пароль</SectionLabel>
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

        <p className="mt-5 text-sm text-center text-neutral-500">
          Вже є акаунт?{" "}
          <Link href="/auth/login" className="underline text-neutral-950">
            Увійти
          </Link>
        </p>
      </div>
    </div>
  );
}
