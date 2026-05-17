import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui";

// ---------------------------------------------------------------------------
// Table of contents
// ---------------------------------------------------------------------------

const TOC = [
  { id: "overview",        label: "Огляд системи" },
  { id: "problem",         label: "Проблематика" },
  { id: "pipeline",        label: "Pipeline аналізу" },
  { id: "signals",         label: "Типи сигналів" },
  { id: "ml-module",       label: "ML-модуль" },
  { id: "dataset",         label: "Датасет" },
  { id: "results",         label: "Результати оцінювання" },
  { id: "limitations",     label: "Обмеження" },
  { id: "interpretation",  label: "Інтерпретація результатів" },
  { id: "artifacts",       label: "Артефакти дослідження" },
];

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="mt-12 mb-4 scroll-mt-20 text-xl font-semibold tracking-tight text-slate-900 border-b border-slate-200 pb-2"
    >
      {children}
    </h2>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mt-6 mb-2 text-sm font-semibold uppercase tracking-widest text-teal-600">
      {children}
    </h3>
  );
}

function Paragraph({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 text-sm leading-7 text-slate-600">{children}</p>;
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 rounded-lg border border-teal-100 bg-teal-50 px-4 py-3 text-sm leading-6 text-teal-800">
      {children}
    </div>
  );
}

function Figure({ src, alt, caption }: { src: string; alt: string; caption: string }) {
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
      <figcaption className="mt-2 text-center text-xs text-slate-400 leading-5">{caption}</figcaption>
    </figure>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-4 rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ResearchPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 md:px-8 lg:px-10">

      {/* Breadcrumb */}
      <Breadcrumbs className="mb-6" items={[{ label: "Головна", href: "/" }, { label: "Про систему" }]} />

      <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">

        {/* ── Sidebar TOC ─────────────────────────────────────────────── */}
        <aside className="hidden lg:block">
          <div className="sticky top-20">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Зміст
            </p>
            <nav className="space-y-0.5">
              {TOC.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="block rounded px-2 py-1.5 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="mt-8 space-y-2">
              <Link
                href="/detector"
                className="block rounded-lg bg-teal-600 px-3 py-2 text-center text-xs font-medium text-white shadow-sm hover:bg-teal-700 transition-colors"
              >
                Спробувати детектор
              </Link>
              <Link
                href="/tests"
                className="block rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900 transition-colors"
              >
                Перейти до тестів
              </Link>
            </div>
          </div>
        </aside>

        {/* ── Main content ────────────────────────────────────────────── */}
        <main className="min-w-0">

          {/* Title */}
          <div className="mb-8">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-teal-500">
              Документація
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Як працює Inspectra
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-500 max-w-2xl">
              Технічний та методологічний опис системи підтримки академічної доброчесності.
              Сторінка призначена для викладачів, дослідників і всіх, хто хоче зрозуміти
              логіку роботи платформи.
            </p>
          </div>

          {/* ── Overview ──────────────────────────────────────────────── */}
          <SectionHeading id="overview">Огляд системи</SectionHeading>

          <Paragraph>
            Inspectra - освітня вебплатформа для підтримки академічної доброчесності.
            Вона дозволяє викладачам створювати тести, збирати відповіді студентів,
            аналізувати відкриті відповіді на ознаки AI-асистованого написання
            та вручну приймати фінальне рішення щодо оцінювання.
          </Paragraph>

          <Paragraph>
            Система не є автоматичним детектором шахрайства. Вона надає аналітичні сигнали
            двох типів - лінгвістичні та поведінкові - і залишає фінальне рішення за людиною.
          </Paragraph>

          <Note>
            <strong>Ключовий принцип:</strong> Inspectra є інструментом підтримки рішень,
            а не системою автоматичного покарання. Жоден сигнал сам по собі не є доказом.
          </Note>

          {/* ── Problem ───────────────────────────────────────────────── */}
          <SectionHeading id="problem">Проблематика</SectionHeading>

          <Paragraph>
            Генеративні AI-інструменти стають дедалі доступнішими для студентів.
            Кінцевий текст відповіді сам по собі не завжди достатній для оцінки авторства:
            AI-текст може бути відредагований вручну, а формальний людський стиль може
            виглядати AI-подібним.
          </Paragraph>

          <Paragraph>
            Викладачі потребують прозорих сигналів для пріоритизації перевірки -
            а не автоматичних вироків, що не підлягають оскарженню.
          </Paragraph>

          <div className="my-6 overflow-hidden rounded-lg border border-slate-200">
            <div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">Традиційний підхід</p>
                <ul className="space-y-1.5 text-sm text-slate-600">
                  <li className="flex gap-2"><span className="text-slate-300 shrink-0">-</span>Аналіз лише фінального тексту</li>
                  <li className="flex gap-2"><span className="text-slate-300 shrink-0">-</span>Бінарна відповідь без пояснень</li>
                  <li className="flex gap-2"><span className="text-slate-300 shrink-0">-</span>Немає контексту процесу написання</li>
                  <li className="flex gap-2"><span className="text-slate-300 shrink-0">-</span>Ручна перевірка не передбачена</li>
                </ul>
              </div>
              <div className="bg-teal-50 p-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-teal-500">Inspectra</p>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  <li className="flex gap-2"><span className="text-teal-400 shrink-0">✓</span>Текст + поведінкові сигнали</li>
                  <li className="flex gap-2"><span className="text-teal-400 shrink-0">✓</span>Chunk-level аналіз із поясненнями</li>
                  <li className="flex gap-2"><span className="text-teal-400 shrink-0">✓</span>Ручне оцінювання та фідбек</li>
                  <li className="flex gap-2"><span className="text-teal-400 shrink-0">✓</span>Фінальне рішення - за людиною</li>
                </ul>
              </div>
            </div>
          </div>

          {/* ── Pipeline ──────────────────────────────────────────────── */}
          <SectionHeading id="pipeline">Pipeline аналізу</SectionHeading>

          <Paragraph>
            Повний цикл обробки відповіді складається з п&apos;яти кроків від введення тексту
            студентом до отримання зведеного результату викладачем.
          </Paragraph>

          <div className="my-6 space-y-2">
            {[
              { n: "01", title: "Введення відповіді", desc: "Студент пише розгорнуту відповідь у браузері. Жодна додаткова дія не потрібна." },
              { n: "02", title: "Запис поведінкових даних", desc: "Браузер фіксує кожну клавішу, вставку, видалення та паузи як timestamped-події. Дані зберігаються локально до відправлення." },
              { n: "03", title: "Передача на сервер", desc: "Текст і поведінкові події передаються у зашифрованому запиті та зберігаються разом." },
              { n: "04", title: "ML-аналіз тексту", desc: "Модель оцінює ймовірність AI-походження через sliding window інференс. Повертається probability, label, confidence і chunk-level scores." },
              { n: "05", title: "Результати для викладача", desc: "Панель результатів відображає текстові та поведінкові сигнали поруч. Рішення залишається за викладачем." },
            ].map((step) => (
              <div key={step.n} className="flex gap-4 rounded-lg border border-slate-200 bg-white px-4 py-4">
                <span className="shrink-0 font-mono text-sm font-medium text-slate-400">{step.n}</span>
                <div>
                  <p className="text-sm font-medium text-slate-900">{step.title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-slate-500">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* ── Signals ───────────────────────────────────────────────── */}
          <SectionHeading id="signals">Типи сигналів</SectionHeading>

          <SubHeading>Текстові (лінгвістичні) сигнали</SubHeading>
          <Paragraph>
            Формуються на основі аналізу фінального тексту відповіді моделлю машинного навчання.
          </Paragraph>
          <ul className="mb-6 space-y-1.5 text-sm text-slate-600">
            {[
              "Ймовірність AI-походження (0–1)",
              "Confidence моделі та узгодженість між незалежними моделями",
              "Chunk-level scores - аналіз окремих фрагментів тексту",
              "Підозрілий рівномірний стиль без варіативності",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-0.5 shrink-0 text-teal-400">·</span>{item}
              </li>
            ))}
          </ul>

          <SubHeading>Поведінкові сигнали</SubHeading>
          <Paragraph>
            Записуються під час введення відповіді і відображають процес написання, а не лише результат.
          </Paragraph>
          <ul className="mb-6 space-y-1.5 text-sm text-slate-600">
            {[
              "Paste events - розмір і момент вставки тексту",
              "Швидкість введення (символів за хвилину, розподіл у часі)",
              "Частота та тривалість пауз між введенням",
              "Кількість і розподіл видалень і виправлень",
              "Загальна тривалість активної роботи над відповіддю",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-0.5 shrink-0 text-teal-400">·</span>{item}
              </li>
            ))}
          </ul>

          <SubHeading>Рішення викладача</SubHeading>
          <Paragraph>
            Ручна перевірка є обов&apos;язковим компонентом системи, а не опціональним.
            Викладач має ручне оцінювання, можливість залишити фідбек і переглянути
            повну typing history перед прийняттям рішення.
          </Paragraph>

          {/* ── ML Module ─────────────────────────────────────────────── */}
          <SectionHeading id="ml-module">ML-модуль</SectionHeading>

          <Paragraph>
            Детектор реалізований як окремий ML-сервіс, що обробляє текст відповіді та
            повертає структурований результат. У платформі використовуються дві незалежні
            моделі, результати яких агрегуються.
          </Paragraph>

          <SubHeading>Архітектура</SubHeading>
          <div className="my-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Компонент</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Деталі</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ["TF-IDF + LinearSVC", "Базова лінійна модель на TF-IDF ознаках. Швидка, інтерпретована, стабільна."],
                  ["XLM-RoBERTa-base", "Fine-tuned трансформер на задачі human vs all AI. Sliding window для довгих текстів."],
                  ["Агрегація", "Hybrid score: 0.7 × mean + 0.3 × max по chunk-ам. Результати обох моделей порівнюються."],
                  ["Вихід", "probability (0–1), label, confidence, chunk_scores, warnings, modelsConflict"],
                ].map(([comp, detail]) => (
                  <tr key={comp}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 align-top whitespace-nowrap">{comp}</td>
                    <td className="px-4 py-3 text-slate-600 leading-6">{detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Dataset ───────────────────────────────────────────────── */}
          <SectionHeading id="dataset">Датасет</SectionHeading>

          <Paragraph>
            Дослідницький компонент побудований на датасеті v9 - корпусі українськомовних
            текстів людського написання та AI-генерованих варіантів. Розбиття відбувалось
            за <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">source_id</code>,
            {" "}що виключає витік між split-ами.
          </Paragraph>

          <div className="my-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Параметр</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Значення</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ["Версія", "v9"],
                  ["Загальна кількість текстів", "36 526"],
                  ["Унікальних джерел (source_id)", "8 890"],
                  ["Train / Validation / Test", "25 554 / 3 666 / 7 306"],
                  ["Стратегія split", "GroupShuffleSplit по source_id"],
                  ["Мова", "Українська"],
                ].map(([k, v]) => (
                  <tr key={k}>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{k}</td>
                    <td className="px-4 py-2.5 text-slate-700">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <SubHeading>Класи</SubHeading>
          <div className="my-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Клас</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Опис</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-widest text-slate-400">Кількість</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ["human", "Тексти людського написання", "8 890"],
                  ["gemini_generation", "Тексти, згенеровані Gemini", "8 890"],
                  ["gpt_generation", "Тексти, згенеровані GPT", "8 890"],
                  ["gemini_paraphrase", "Перефразовані Gemini людські тексти", "8 890"],
                  ["gemini_humanized", "AI-тексти, оброблені для наближення до людського стилю", "966"],
                ].map(([cls, desc, n]) => (
                  <tr key={cls}>
                    <td className="px-4 py-2.5 font-mono text-xs text-teal-700">{cls}</td>
                    <td className="px-4 py-2.5 text-slate-600 text-xs leading-6">{desc}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500">{n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="my-4 grid gap-4 sm:grid-cols-2">
            <Figure
              src="/research/class_balance.png"
              alt="Баланс класів датасету v9"
              caption="Баланс класів. human, gemini_generation, gpt_generation і gemini_paraphrase - по 8 890 прикладів; gemini_humanized - 966."
            />
            <Figure
              src="/research/wordcount_boxplot.png"
              alt="Розподіл довжини текстів за класами"
              caption="Розподіл кількості слів за класами. Медіана та розкид стабільні між AI-класами."
            />
          </div>

          <Figure
            src="/research/umap_class_vs_domain.png"
            alt="UMAP-проєкція класів і доменів"
            caption="UMAP-проєкція TF-IDF ознак. Клас (колір) vs домен (форма). Human-тексти утворюють чітко відокремлені кластери відносно AI-класів."
          />

          {/* ── Results ───────────────────────────────────────────────── */}
          <SectionHeading id="results">Результати оцінювання</SectionHeading>

          <SubHeading>Базові моделі - TF-IDF + LinearSVC (бінарні задачі)</SubHeading>
          <Paragraph>
            Кожна модель навчалась на окремій бінарній задачі. Найкращий результат у всіх
            трьох - <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">LinearSVC_Combined</code>.
            Різниця між задачами мінімальна (ΔF1 ≤ 0.0025).
          </Paragraph>

          <div className="my-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Задача</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-widest text-slate-400">F1</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-widest text-slate-400">Accuracy</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-widest text-slate-400">ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ["human vs gemini_generation", "0.9972", "0.9972", "1.0000"],
                  ["human vs gpt_generation",    "0.9997", "0.9997", "1.0000"],
                  ["human vs gemini_paraphrase", "0.9986", "0.9986", "1.0000"],
                ].map(([task, f1, acc, auc]) => (
                  <tr key={task}>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{task}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-slate-900">{f1}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500">{acc}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-500">{auc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="my-4 grid gap-4 sm:grid-cols-2">
            <Figure
              src="/research/heatmap_f1_auc.png"
              alt="Теплова карта F1 і ROC-AUC по моделях і задачах"
              caption="F1 (ліворуч) і ROC-AUC (праворуч) по всіх моделях і трьох задачах. Результати однорідно високі."
            />
            <Figure
              src="/research/model_stability.png"
              alt="Стабільність моделей"
              caption="Середнє F1 ± std по трьох задачах. LinearSVC демонструє найвищу стабільність."
            />
          </div>

          <div className="my-4 grid gap-4 sm:grid-cols-2">
            <Figure
              src="/research/roc_curves.png"
              alt="ROC-криві (human vs gemini_generation)"
              caption="ROC-криві для задачі human vs gemini_generation. AUC = 1.00 для LinearSVC і LogReg."
            />
            <Figure
              src="/research/confusion_matrices.png"
              alt="Матриці помилок (human vs gemini_generation)"
              caption="Матриці помилок. Хибнопозитивні випадки рідкісні."
            />
          </div>

          <Figure
            src="/research/shap_features.png"
            alt="SHAP - найвагоміші ознаки"
            caption="Найвагоміші TF-IDF ознаки за SHAP-значеннями (human vs gemini_generation). Лексичні маркери AI-тексту добре відокремлені."
          />

          <SubHeading>Трансформерна модель - XLM-RoBERTa-base (human vs all AI)</SubHeading>
          <Paragraph>
            Бінарний класифікатор для всіх чотирьох AI-класів одночасно. Дисбаланс 1:3
            компенсовано зваженою функцією втрат. Інференс - sliding window (chunk=512, stride=256).
          </Paragraph>

          <div className="my-4 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Метрика</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-widest text-slate-400">Split</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-widest text-slate-400">Значення</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ["F1 (macro avg)",  "test",  "0.9901"],
                  ["Accuracy",        "test",  "0.9849"],
                  ["Recall (AI)",     "test",  "1.0000"],
                  ["Precision (AI)",  "test",  "0.9805"],
                  ["ROC-AUC",         "test",  "1.0000"],
                ].map(([metric, split, val]) => (
                  <tr key={metric + split}>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{metric}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-400">{split}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold text-slate-900">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Note>
            Найважчий клас - <code className="font-mono text-xs">gemini_humanized</code> (тексти, навмисно
            наближені до людського стилю). Це узгоджується з реальними умовами, де навмисне
            редагування AI-тексту може знижувати впевненість детектора.
          </Note>

          <div className="my-4 grid gap-4 sm:grid-cols-2">
            <Figure
              src="/research/transformer_score_dist.png"
              alt="Розподіл P(AI) трансформерної моделі"
              caption="Розподіл P(AI) для трансформерної моделі на датасеті extra human eval. Human-тексти концентруються біля 0, AI - біля 1."
            />
            <Figure
              src="/research/transformer_dataset_compare.png"
              alt="Порівняння розподілів між датасетами"
              caption="Порівняння розподілу P(AI) між стандартним і розширеним human eval. Модель стабільна між датасетами."
            />
          </div>

          <Figure
            src="/research/three_system_comparison.png"
            alt="Порівняння трьох систем"
            caption="Фінальне порівняння трьох систем (NB28): baseline TF-IDF, розширений baseline і трансформерна модель. ROC-AUC і F1 по задачах."
          />

          <div className="my-4 grid gap-4 sm:grid-cols-2">
            <Figure
              src="/research/score_distribution_errors.png"
              alt="Розподіл score для помилок детектора"
              caption="Розподіл P(AI) для хибнопозитивних і хибнонегативних прикладів (OOD deep dive, NB27). Більшість помилок - у зоні невизначеності 0.3-0.7."
            />
            <Figure
              src="/research/bootstrap_ci_auc.png"
              alt="Bootstrap CI для AUC"
              caption="Bootstrap довірчі інтервали для ROC-AUC по класах. Стабільність результатів підтверджена ресемплінгом."
            />
          </div>

          <Figure
            src="/research/umap_humanized_focus.png"
            alt="UMAP - фокус на gemini_humanized"
            caption="UMAP-проєкція з фокусом на gemini_humanized клас. Частина humanized-прикладів перекривається з human-кластером - це пояснює знижену точність для цього класу."
          />

          {/* ── Limitations ───────────────────────────────────────────── */}
          <SectionHeading id="limitations">Обмеження</SectionHeading>

          <Warning>
            Цей розділ є обов&apos;язковою частиною документації. Використання системи без
            розуміння її обмежень може призвести до необґрунтованих рішень.
          </Warning>

          <ul className="my-4 space-y-4">
            {[
              {
                title: "Детектори можуть помилятися",
                desc: "Жодна ML-модель не є ідеальною. Хибнопозитивні та хибнонегативні результати є нормальним явищем.",
              },
              {
                title: "Людський текст може виглядати AI-подібним",
                desc: "Формальний, академічний або структурований стиль письма може давати підвищену ймовірність AI-походження.",
              },
              {
                title: "AI-текст може бути відредагований людиною",
                desc: "Частковий AI-асистанс із подальшим ручним редагуванням дає змішані сигнали, що не піддаються однозначній інтерпретації.",
              },
              {
                title: "Paste event - не доказ",
                desc: "Вставка тексту може відповідати цитаті, власним нотаткам або скопійованому умовою завдання фрагменту.",
              },
              {
                title: "Модель навчалась на конкретному корпусі",
                desc: "Результати отримано на українськомовному датасеті. Якість детекції на інших мовах або доменах не гарантується.",
              },
              {
                title: "Система - інструмент підтримки, не вирок",
                desc: "Жоден сигнал не є підставою для автоматичних наслідків. Система призначена для пріоритизації ручної перевірки.",
              },
            ].map((item) => (
              <li key={item.title} className="rounded-lg border border-slate-200 bg-white px-4 py-4">
                <p className="text-sm font-medium text-slate-900 mb-1">{item.title}</p>
                <p className="text-sm leading-6 text-slate-500">{item.desc}</p>
              </li>
            ))}
          </ul>

          {/* ── Interpretation ────────────────────────────────────────── */}
          <SectionHeading id="interpretation">Інтерпретація результатів</SectionHeading>

          <Paragraph>
            Нижче наведено орієнтовні сценарії для інтерпретації комбінованих сигналів.
            Контекст завдання та академічна історія студента завжди мають пріоритет.
          </Paragraph>

          <div className="my-4 space-y-3">
            {[
              {
                risk: "Низький ризик",
                color: "border-l-emerald-500",
                badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
                signals: "Низька ймовірність AI + органічна типізація з паузами та виправленнями + тривала сесія",
                action: "Стандартна перевірка за змістом. Додаткові дії, ймовірно, не потрібні.",
              },
              {
                risk: "Потребує уваги",
                color: "border-l-amber-500",
                badge: "bg-amber-50 text-amber-700 border-amber-200",
                signals: "Висока ймовірність AI + велика вставка на початку + коротка сесія",
                action: "Рекомендується уважна перевірка змісту. Порівняйте стиль із попередніми роботами студента.",
              },
              {
                risk: "Змішані сигнали",
                color: "border-l-blue-400",
                badge: "bg-blue-50 text-blue-700 border-blue-200",
                signals: "Середня ймовірність AI + комбінована поведінка (вставка + правки + доповнення вручну)",
                action: "Перевірте вміст вручну. Зверніть увагу на контекст завдання.",
              },
            ].map((c) => (
              <div key={c.risk} className={`rounded-lg border border-slate-200 bg-white border-l-4 ${c.color} px-5 py-4`}>
                <div className="flex items-center gap-3 mb-2">
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${c.badge}`}>{c.risk}</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-400">Сигнали</p>
                    <p className="leading-6 text-slate-600">{c.signals}</p>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-400">Рекомендована дія</p>
                    <p className="leading-6 text-slate-600">{c.action}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <SubHeading>Загальні принципи</SubHeading>
          <ul className="space-y-1.5 text-sm text-slate-600">
            {[
              "Завжди враховуйте контекст завдання та рівень підготовки студента.",
              "Порівнюйте стиль відповіді з попередніми роботами.",
              "Використовуйте ручне оцінювання та фідбек для всіх відкритих відповідей.",
              "Один сигнал не є підставою для рішення - аналізуйте в сукупності.",
              "Не застосовуйте автоматичних санкцій на основі ймовірності.",
            ].map((tip) => (
              <li key={tip} className="flex gap-2">
                <span className="mt-0.5 shrink-0 text-teal-400">·</span>{tip}
              </li>
            ))}
          </ul>

          {/* ── Artifacts ─────────────────────────────────────────────── */}
          <SectionHeading id="artifacts">Артефакти дослідження</SectionHeading>

          <Paragraph>
            Дослідницький компонент задокументований у ноутбуках у директорії{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">research/notebooks/</code>.
          </Paragraph>

          {[
            {
              group: "1_pipeline - Підготовка даних",
              notebooks: ["01_VERSIONING", "02_BUILD_CANONICAL_SPLITS", "03_DATASET_OVERVIEW", "04_GEMINI_STYLE_BIAS", "05_UNICODE_CLEANUP_AUDIT", "06_SOURCE_CLEANUP_AUDIT"],
            },
            {
              group: "2_eda - Розвідувальний аналіз",
              notebooks: ["07_LEAKAGE_AUDIT", "08_STRUCTURE_ARTIFACTS", "09_GENRE_CONFOUND_AUDIT", "10_ADDITIONAL_ANALYSIS", "11_STYLOMETRY", "12_UMAP_VISUALIZATION"],
            },
            {
              group: "3_experiments - Базові моделі та аналіз",
              notebooks: ["13_HUMAN_VS_GEMINI", "14_HUMAN_VS_GPT", "15_HUMAN_VS_PARAPHRASE", "16_RESULTS_SUMMARY", "17_TRANSFER", "18_DOMAIN_HOLDOUT", "19_HUMANIZED_ROBUSTNESS", "20_ROBUSTNESS_EXPERIMENT", "25_BENCHMARK_ANALYSIS", "26_FEATURE_ANALYSIS", "27_OOD_DEEP_DIVE", "28_THIRD_BASELINE"],
            },
            {
              group: "4_transformers - Трансформерна модель",
              notebooks: ["21_TRANSFORMER_BASELINE", "22_TRANSFORMER_CROSS_MODEL", "23_FINETUNE_EXTRA_HUMAN", "24_EXTRA_HUMAN_EVAL"],
            },
          ].map((group) => (
            <div key={group.group} className="my-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">{group.group}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.notebooks.map((nb) => (
                  <span
                    key={nb}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-500"
                  >
                    {nb}
                  </span>
                ))}
              </div>
            </div>
          ))}

          {/* Final note */}
          <div className="mt-12 rounded-lg border border-slate-200 bg-slate-50 px-5 py-5">
            <p className="text-sm leading-7 text-slate-600">
              <strong className="text-slate-900">Підсумок.</strong>{" "}
              Inspectra розроблена для того, щоб зробити академічну перевірку прозорішою,
              а не каральнішою. Система надає викладачу структурований спосіб переглянути
              і текст, і процес написання перед тим, як прийняти фінальне рішення.
              Фінальне рішення завжди залишається за людиною.
            </p>
          </div>

        </main>
      </div>
    </div>
  );
}
