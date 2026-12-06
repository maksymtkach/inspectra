"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { ApiClient } from "@/lib/api-client";
import {
  FlashcardPreviewList,
  FlashcardSetHeader,
  FlashcardStudyModes,
} from "@/components/flashcards-set/sections";
import { Breadcrumbs } from "@/components/ui";
import type { FlashcardSet } from "@core/types";

export default function FlashcardSetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [set, setSet] = useState<FlashcardSet | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDuplicating, setIsDuplicating] = useState(false);

  useEffect(() => {
    ApiClient.flashcardSets
      .getById(id)
      .then(setSet)
      .catch((err) => setError(err instanceof Error ? err.message : "Помилка завантаження"))
      .finally(() => setIsLoading(false));
  }, [id]);

  async function handleDuplicate() {
    setIsDuplicating(true);
    try {
      const copy = await ApiClient.flashcardSets.duplicate(id);
      router.push(`/flashcards/${copy.id}`);
    } catch {
      setIsDuplicating(false);
    }
  }

  if (isLoading) return <div className="p-8 text-neutral-400 text-sm">Завантаження...</div>;
  if (error) return <div className="p-8 text-red-600 text-sm">{error}</div>;
  if (!set) return null;

  return (
    <div className="page-shell">
      <Breadcrumbs
        className="mb-5"
        items={[
          { label: "Картки", href: "/flashcards" },
          { label: set.title },
        ]}
      />

      <FlashcardSetHeader
        isDuplicating={isDuplicating}
        onDuplicate={() => void handleDuplicate()}
        set={set}
        setId={id}
      />
      <FlashcardStudyModes setId={id} />
      <FlashcardPreviewList set={set} />
    </div>
  );
}
