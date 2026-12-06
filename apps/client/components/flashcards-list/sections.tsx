"use client";

import Link from "next/link";
import { BookOpen, Copy, Download, Plus, Trash2, Upload } from "lucide-react";
import { Button, Card, ConfirmModal } from "@/components/ui";
import {
  exportSet,
  pluralCards,
  type Tab,
} from "@/components/flashcards-list/shared";
import type { FlashcardSet } from "@core/types";

export function FlashcardsHeader() {
  return (
    <div className="page-heading flex items-end justify-between gap-4">
      <h1 className="page-title">Картки</h1>
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/flashcards/import">
          <Button variant="outline" size="sm">
            <Upload size={13} className="mr-1.5" />
            Імпорт
          </Button>
        </Link>
        <Link href="/flashcards/create">
          <Button variant="primary" size="sm">
            <Plus size={14} className="mr-1.5" />
            Створити набір
          </Button>
        </Link>
      </div>
    </div>
  );
}

export function FlashcardsSearch({
  isSearching,
  onSearch,
  onSearchChange,
  search,
}: {
  isSearching: boolean;
  onSearch: () => void;
  onSearchChange: (value: string) => void;
  search: string;
}) {
  return (
    <div className="mb-4 flex gap-2">
      <input
        type="text"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && onSearch()}
        placeholder="Пошук за назвою, описом або автором..."
        className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
      />
      <Button
        variant="outline"
        size="sm"
        onClick={onSearch}
        disabled={isSearching}
      >
        {isSearching ? "..." : "Знайти"}
      </Button>
    </div>
  );
}

export function FlashcardsTabs({
  allCount,
  mineCount,
  onTabChange,
  tab,
}: {
  allCount: number;
  mineCount: number;
  onTabChange: (tab: Tab) => void;
  tab: Tab;
}) {
  return (
    <div className="mb-6 flex items-center gap-1 border-b border-slate-100 pb-3">
      <TabButton
        active={tab === "all"}
        count={allCount}
        label="Всі набори"
        onClick={() => onTabChange("all")}
      />
      <TabButton
        active={tab === "mine"}
        count={mineCount}
        label="Мої"
        onClick={() => onTabChange("mine")}
      />
    </div>
  );
}

function TabButton({
  active,
  count,
  label,
  onClick,
}: {
  active: boolean;
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
        active
          ? "bg-teal-50 font-medium text-teal-700"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      {label}
      <span
        className={`ml-1.5 text-xs ${active ? "text-teal-400" : "text-slate-400"}`}
      >
        {count}
      </span>
    </button>
  );
}

export function FlashcardsEmptyState({ tab }: { tab: Tab }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-20 text-center">
      <BookOpen size={32} className="mb-4 text-slate-300" />
      <p className="mb-1 text-sm font-medium text-neutral-500">
        {tab === "mine"
          ? "Ви ще не створили жодного набору"
          : "Наборів ще немає"}
      </p>
      {tab === "mine" && (
        <div className="mt-4 flex gap-2">
          <Link href="/flashcards/import">
            <Button variant="outline" size="sm">
              <Upload size={13} className="mr-1.5" />
              Імпорт
            </Button>
          </Link>
          <Link href="/flashcards/create">
            <Button variant="primary" size="sm">
              Створити набір
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}

export function FlashcardsSetList({
  confirmSet,
  deletingId,
  duplicatingId,
  onCloseConfirm,
  onConfirmDelete,
  onDuplicate,
  onRequestDelete,
  sets,
  userId,
}: {
  confirmSet: FlashcardSet | null;
  deletingId: string | null;
  duplicatingId: string | null;
  onCloseConfirm: () => void;
  onConfirmDelete: () => void;
  onDuplicate: (set: FlashcardSet) => void;
  onRequestDelete: (set: FlashcardSet) => void;
  sets: FlashcardSet[];
  userId: string | null;
}) {
  return (
    <>
      <ConfirmModal
        open={!!confirmSet}
        title="Видалити набір?"
        message={
          confirmSet
            ? `"${confirmSet.title}" буде видалено назавжди. Цю дію не можна скасувати.`
            : ""
        }
        onConfirm={onConfirmDelete}
        onCancel={onCloseConfirm}
      />

      <div className="flex flex-col gap-2">
        {sets.map((set) => {
          const isOwner = set.ownerId === userId;

          return (
            <Card
              key={set.id}
              padding="none"
              className="group transition-colors hover:border-neutral-300"
            >
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-slate-50 font-mono text-sm font-medium text-slate-600">
                  {set.cards.length}
                </div>

                <Link href={`/flashcards/${set.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-medium text-neutral-950 group-hover:underline">
                    {set.title}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    {set.ownerName && (
                      <span className="text-xs text-neutral-400">
                        {set.ownerName}
                      </span>
                    )}
                    {set.description && (
                      <>
                        <span className="text-xs text-neutral-300">·</span>
                        <span className="truncate text-xs text-neutral-400">
                          {set.description}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-400">
                    {pluralCards(set.cards.length)}
                  </p>
                </Link>

                <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <Link href={`/flashcards/${set.id}/study/flashcards`}>
                    <Button variant="outline" size="sm">
                      Вчити
                    </Button>
                  </Link>
                  {isOwner && (
                    <>
                      <button
                        onClick={() => onDuplicate(set)}
                        disabled={duplicatingId === set.id}
                        title="Дублювати"
                        className="p-2 text-neutral-400 transition-colors hover:text-neutral-950 disabled:opacity-40"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        onClick={() => exportSet(set)}
                        title="Експорт"
                        className="p-2 text-neutral-400 transition-colors hover:text-neutral-950"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={() => onRequestDelete(set)}
                        disabled={deletingId === set.id}
                        title="Видалити"
                        className="p-2 text-red-400 transition-colors hover:text-red-600 disabled:opacity-40"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
