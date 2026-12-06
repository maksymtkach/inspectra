"use client";

import { Input } from "@/components/ui";
import {
  getPasteHint,
  getPlaceholder,
  getRecognizedCardsLabel,
  PRESETS,
  SEP_OPTIONS,
  type Preset,
} from "@/components/flashcards-import/shared";

export function ImportFormatSection({
  cardSep,
  faceSep,
  onApplyPreset,
  onCardSepChange,
  onFaceSepChange,
  preset,
}: {
  cardSep: string;
  faceSep: string;
  onApplyPreset: (preset: Preset) => void;
  onCardSepChange: (value: string) => void;
  onFaceSepChange: (value: string) => void;
  preset: Preset;
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
        Формат
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((presetOption) => (
          <button
            key={presetOption.key}
            type="button"
            onClick={() => onApplyPreset(presetOption.key)}
            className={`rounded-xl border px-3 py-1.5 text-xs transition-all ${
              preset === presetOption.key
                ? "border-teal-600 bg-teal-600 text-white"
                : "border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-900"
            }`}
          >
            {presetOption.label}
          </button>
        ))}
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap gap-4">
          <SeparatorSelect
            label="Між гранями (term/definition)"
            options={SEP_OPTIONS.filter((option) => option.value !== cardSep)}
            value={faceSep}
            onChange={onFaceSepChange}
          />
          <SeparatorSelect
            label="Між картками"
            options={SEP_OPTIONS.filter((option) => option.value !== faceSep)}
            value={cardSep}
            onChange={onCardSepChange}
          />
        </div>
      )}
    </div>
  );
}

function SeparatorSelect({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: { label: string; value: string }[];
  value: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-medium uppercase tracking-widest text-neutral-400">
        {label}
      </label>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none transition-all focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
      >
        {options.map((option) => (
          <option key={option.label} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function PasteInputSection({
  onTextChange,
  parsedCount,
  preset,
  text,
}: {
  onTextChange: (value: string) => void;
  parsedCount: number;
  preset: Preset;
  text: string;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[10px] font-medium uppercase tracking-widest text-neutral-400">
          Текст
        </p>
        {parsedCount > 0 && (
          <span className="text-xs font-medium text-neutral-500">
            {parsedCount} {getRecognizedCardsLabel(parsedCount)} розпізнано
          </span>
        )}
      </div>
      <textarea
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        placeholder={getPlaceholder(preset)}
        rows={8}
        className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 font-mono text-sm outline-none transition-all placeholder:text-slate-300 focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20"
      />
      <p className="mt-1 text-xs text-neutral-400">{getPasteHint(preset)}</p>
    </div>
  );
}

export function FaceLabelsSection({
  faceCount,
  faceLabels,
  onLabelChange,
}: {
  faceCount: number;
  faceLabels: string[];
  onLabelChange: (index: number, value: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
        Назви граней
      </p>
      <div className="flex flex-wrap gap-3">
        {Array.from({ length: faceCount }).map((_, index) => (
          <div key={index} className="flex min-w-[140px] flex-col gap-1">
            <label className="text-[10px] uppercase tracking-widest text-neutral-400">
              Грань {index + 1}
            </label>
            <Input
              value={faceLabels[index] ?? ""}
              onChange={(event) => onLabelChange(index, event.target.value)}
              placeholder={`Грань ${index + 1}`}
              className="text-sm"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PreviewSection({
  faceCount,
  faceLabels,
  parsed,
}: {
  faceCount: number;
  faceLabels: string[];
  parsed: string[][];
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-widest text-neutral-400">
        Попередній перегляд
      </p>
      <div className="overflow-hidden rounded-2xl border border-slate-100">
        <div className="flex border-b border-neutral-100 bg-neutral-50">
          <div className="w-8 shrink-0 border-r border-neutral-100" />
          {Array.from({ length: faceCount }).map((_, index) => (
            <div
              key={index}
              className={`flex-1 px-3 py-2 text-[9px] font-medium uppercase tracking-widest text-neutral-400 ${
                index > 0 ? "border-l border-neutral-100" : ""
              }`}
            >
              {faceLabels[index] || `Грань ${index + 1}`}
            </div>
          ))}
        </div>

        {parsed.slice(0, 8).map((faces, rowIndex) => (
          <div
            key={rowIndex}
            className="flex border-b border-neutral-50 transition-colors hover:bg-neutral-50"
          >
            <div className="flex w-8 shrink-0 items-center justify-center border-r border-neutral-100 font-mono text-[10px] text-neutral-300">
              {rowIndex + 1}
            </div>
            {Array.from({ length: faceCount }).map((_, faceIndex) => (
              <div
                key={faceIndex}
                className={`flex-1 px-3 py-2.5 text-sm text-neutral-700 ${
                  faceIndex > 0 ? "border-l border-neutral-100" : ""
                }`}
              >
                {faces[faceIndex] ?? (
                  <span className="italic text-neutral-300">—</span>
                )}
              </div>
            ))}
          </div>
        ))}

        {parsed.length > 8 && (
          <div className="bg-neutral-50 px-4 py-2 text-xs text-neutral-400">
            + ще {parsed.length - 8} карток
          </div>
        )}
      </div>
    </div>
  );
}
