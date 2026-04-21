"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import { saveAuthSession } from "@/lib/auth-token";
import { Button, Input, SectionLabel } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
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
      saveAuthSession(token.accessToken, token.userId);
      router.push("/tests");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка входу");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="page-shell flex min-h-[calc(100vh-56px)] items-center justify-center">
      <div className="w-full max-w-md border border-neutral-200 bg-white p-8 md:p-10">
        <SectionLabel as="div" className="mb-1">Inspectra</SectionLabel>
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-neutral-950">Вхід</h1>
        <p className="mt-3 text-sm leading-7 text-neutral-600">
          Увійдіть у платформу, щоб перейти безпосередньо до тестів і керування відповідями.
        </p>

        {error && (
          <div className="mb-4 p-3 border border-red-200 bg-red-50 text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-8 flex flex-col gap-4">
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
              required
            />
          </div>
          <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full justify-center">
            {isSubmitting ? "Виконується вхід..." : "Увійти"}
          </Button>
        </form>

        <p className="mt-5 text-sm text-center text-neutral-500">
          Немає акаунту?{" "}
          <Link href="/auth/register" className="underline text-neutral-950">
            Зареєструватися
          </Link>
        </p>
      </div>
    </div>
  );
}
