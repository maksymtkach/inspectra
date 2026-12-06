import Image from "next/image";

export const TOC = [
  { id: "overview", label: "Огляд системи" },
  { id: "problem", label: "Проблематика" },
  { id: "pipeline", label: "Pipeline аналізу" },
  { id: "signals", label: "Типи сигналів" },
  { id: "ml-module", label: "ML-модуль" },
  { id: "dataset", label: "Датасет" },
  { id: "results", label: "Результати оцінювання" },
  { id: "limitations", label: "Обмеження" },
  { id: "interpretation", label: "Інтерпретація результатів" },
  { id: "artifacts", label: "Артефакти дослідження" },
];

export function SectionHeading({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <h2
      id={id}
      className="mb-4 mt-12 scroll-mt-20 border-b border-slate-200 pb-2 text-xl font-semibold tracking-tight text-slate-900"
    >
      {children}
    </h2>
  );
}

export function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-widest text-teal-600">
      {children}
    </h3>
  );
}

export function Paragraph({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 text-sm leading-7 text-slate-600">{children}</p>;
}

export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 rounded-lg border border-teal-100 bg-teal-50 px-4 py-3 text-sm leading-6 text-teal-800">
      {children}
    </div>
  );
}

export function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
      {children}
    </div>
  );
}

export function Figure({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption: string;
}) {
  return (
    <figure className="my-6">
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <Image
          src={src}
          alt={alt}
          width={1200}
          height={600}
          className="w-full object-contain"
          style={{ maxHeight: 480 }}
        />
      </div>
      <figcaption className="mt-2 text-center text-xs leading-5 text-slate-400">
        {caption}
      </figcaption>
    </figure>
  );
}
