"use client";

import { Copy, Plus, Trash2, X } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import {
  FIELD_CLASS,
  TEMPLATES,
  type CardDraft,
} from "@/components/flashcards-builder/shared";

export function FlashcardSetMetaSection({
  description,
  onDescriptionChange,
  onTitleChange,
  title,
}: {
  description: string;
  onDescriptionChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  title: string;
}) {
  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div>
          <label className="mb-2 block text-[10px] font-medium uppercase tracking-widest text-neutral-400">
            Назва набору *
          </label>
          <Input
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="Наприклад: Irregular Verbs"
            className="text-base"
          />
        </div>
        <div>
          <label className="mb-2 block text-[10px] font-medium uppercase tracking-widest text-neutral-400">
            Опис (необов'язково)
          </label>
          <Input
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            placeholder="Коротко опишіть набір"
          />
        </div>
      </div>
    </Card>
  );
}

export function TemplateChooserSection({
  activeTemplate,
  onSelect,
}: {
  activeTemplate: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
        Шаблон карток
      </p>
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((template, index) => (
          <button
            key={template.name}
            type="button"
            onClick={() => onSelect(index)}
            className={`rounded-xl border px-3 py-1.5 text-xs transition-all ${
              activeTemplate === index
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-900"
            }`}
          >
            {template.name}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-neutral-400">
        Шаблон задає назви граней. Можна змінити вручну або додати/видалити
        грані на кожній картці.
      </p>
    </div>
  );
}

export function FlashcardDraftList({
  cards,
  onAddFace,
  onDuplicateCard,
  onRemoveCard,
  onRemoveFace,
  onUpdateFace,
}: {
  cards: CardDraft[];
  onAddFace: (draftId: string) => void;
  onDuplicateCard: (draftId: string) => void;
  onRemoveCard: (draftId: string) => void;
  onRemoveFace: (draftId: string, faceId: string) => void;
  onUpdateFace: (
    draftId: string,
    faceId: string,
    field: "label" | "content",
    value: string
  ) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {cards.map((card, cardIndex) => (
        <Card key={card.draftId} padding="none">
          <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-2.5">
            <span className="font-mono text-xs font-medium text-neutral-400">
              {cardIndex + 1}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDuplicateCard(card.draftId)}
                className="p-1 text-neutral-300 transition-colors hover:text-neutral-600"
                title="Дублювати картку"
              >
                <Copy size={13} />
              </button>
              {cards.length > 2 && (
                <button
                  type="button"
                  onClick={() => onRemoveCard(card.draftId)}
                  className="p-1 text-neutral-300 transition-colors hover:text-red-500"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="flex divide-x divide-neutral-100">
            {card.faces.map((face, faceIndex) => (
              <div
                key={face.faceId}
                className="group/face relative min-w-0 flex-1 px-4 py-4"
              >
                <div className="mb-2 flex items-center gap-2">
                  <input
                    type="text"
                    value={face.label}
                    onChange={(event) =>
                      onUpdateFace(
                        card.draftId,
                        face.faceId,
                        "label",
                        event.target.value
                      )
                    }
                    placeholder={`Грань ${faceIndex + 1}`}
                    className="w-full bg-transparent text-[10px] font-medium uppercase tracking-widest text-neutral-400 outline-none placeholder:text-neutral-300"
                  />
                  {card.faces.length > 2 && (
                    <button
                      type="button"
                      onClick={() => onRemoveFace(card.draftId, face.faceId)}
                      className="shrink-0 text-neutral-200 opacity-0 transition-colors group-hover/face:opacity-100 hover:text-red-400"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
                <textarea
                  className={`${FIELD_CLASS} min-h-[60px] resize-none`}
                  placeholder="Вміст..."
                  value={face.content}
                  onChange={(event) =>
                    onUpdateFace(
                      card.draftId,
                      face.faceId,
                      "content",
                      event.target.value
                    )
                  }
                  rows={3}
                />
              </div>
            ))}

            <div className="flex items-center px-3">
              <button
                type="button"
                onClick={() => onAddFace(card.draftId)}
                className="flex flex-col items-center gap-1 py-4 text-neutral-300 transition-colors hover:text-neutral-950"
                title="Додати грань"
              >
                <Plus size={14} />
                <span
                  className="writing-mode-vertical text-[9px] uppercase tracking-widest"
                  style={{ writingMode: "vertical-rl" }}
                >
                  грань
                </span>
              </button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function FlashcardDraftFooter({
  isSubmitting,
  onAddCard,
  onCancel,
  totalCards,
}: {
  isSubmitting: boolean;
  onAddCard: () => void;
  onCancel: () => void;
  totalCards: number;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onAddCard}
        className="group flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-4 text-sm text-slate-400 transition-all hover:border-slate-500 hover:text-slate-700"
      >
        <Plus size={15} className="transition-transform group-hover:rotate-90" />
        Додати картку
      </button>

      <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-5">
        <Button type="button" variant="outline" onClick={onCancel}>
          Скасувати
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? "Збереження..." : `Створити набір (${totalCards})`}
        </Button>
      </div>
    </>
  );
}
