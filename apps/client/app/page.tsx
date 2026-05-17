import Link from "next/link";


const PRODUCT_SECTIONS = [
  {
    title: "Єдиний маршрут від створення до перевірки",
    body: "Inspectra прибирає проміжні екрани й веде користувача від конструктора тесту до результатів та аналізу тексту без розриву сценарію.",
  },
  {
    title: "Детектор як окремий, зрозумілий інструмент",
    body: "Перевірка тексту не захована всередині форми. Її можна використовувати окремо для аналізу відповідей, есе, пояснень або будь-яких інших текстів.",
  },
  {
    title: "Інтерфейс, зібраний навколо читабельності",
    body: "Світла нейтральна палітра, пласкі квадратні блоки та контрольована типографіка допомагають швидко зчитувати структуру сторінки і дані.",
  },
];


const WORKFLOW_STEPS = [
  {
    index: "01",
    title: "Створіть тест",
    text: "Зберіть питання, часові обмеження й порядок показу в одному компактному сценарії.",
  },
  {
    index: "02",
    title: "Отримайте відповіді",
    text: "Передайте посилання респондентам і збирайте як короткі, так і розгорнуті текстові відповіді.",
  },
  {
    index: "03",
    title: "Перевірте текст",
    text: "Оцініть імовірність ШІ-походження, подивіться пояснення, фрагменти та сигнали моделей.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-[calc(100vh-56px)] bg-white text-slate-900">
      <section className="border-b border-slate-200 bg-gradient-to-b from-teal-50 to-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 lg:grid-cols-[minmax(0,1.1fr)_430px] lg:gap-12 lg:px-10 lg:py-20">
          <div className="min-w-0">
            <div className="mb-5 inline-flex rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-teal-700">
              Inspectra · тести, картки та аналіз текстів
            </div>
            <h1 className="max-w-4xl text-balance text-5xl font-semibold leading-[1] tracking-[-0.05em] text-neutral-950 sm:text-6xl lg:text-7xl lg:leading-[0.96]">
              Тести, картки та перевірка текстів на ознаки ШІ.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-neutral-700 sm:text-lg">
              Створюйте навчальні матеріали, збирайте відповіді та перевіряйте тексти на ознаки ШІ без перемикання між інструментами.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/auth/register"
                className="surface-primary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Почати роботу
              </Link>
              <Link
                href="/auth/login"
                className="surface-secondary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Увійти
              </Link>
              <Link
                href="/detector"
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
              >
                Перейти до детектора
              </Link>
            </div>

            <div className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-500">
              Початок роботи: реєстрація · створення тесту · збір відповідей · аналіз тексту
            </div>
          </div>

          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-400">
              Що всередині
            </div>
            <div className="mt-5 space-y-5">
              <div className="flex gap-4">
                <span className="font-mono text-sm font-medium text-teal-600 shrink-0 pt-0.5">01</span>
                <div>
                  <p className="font-medium text-neutral-950">Конструктор тестів</p>
                  <p className="mt-1 text-sm leading-6 text-neutral-500">Різні типи питань, обмеження часу, збір відповідей і перевірка — в одному інструменті.</p>
                </div>
              </div>
              <div className="border-t border-slate-100" />
              <div className="flex gap-4">
                <span className="font-mono text-sm font-medium text-teal-600 shrink-0 pt-0.5">02</span>
                <div>
                  <p className="font-medium text-neutral-950">Навчальні картки</p>
                  <p className="mt-1 text-sm leading-6 text-neutral-500">Набори з будь-якою кількістю сторін і п'ять режимів навчання під різні цілі.</p>
                </div>
              </div>
              <div className="border-t border-slate-100" />
              <div className="flex gap-4">
                <span className="font-mono text-sm font-medium text-teal-600 shrink-0 pt-0.5">03</span>
                <div>
                  <p className="font-medium text-neutral-950">Детектор ШІ</p>
                  <p className="mt-1 text-sm leading-6 text-neutral-500">Ймовірність ШІ-походження, впевненість моделі й поведінка набору тексту для кожної відповіді.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-10 lg:py-16">
          <div className="mb-8">
            <div className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-500">
              Принципи
            </div>
            <h2 className="mt-2 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.03em] text-neutral-950">
              Інструмент, зібраний навколо одного сценарію.
            </h2>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {PRODUCT_SECTIONS.map((section) => (
              <article
                key={section.title}
                className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <h3 className="text-balance text-xl font-medium leading-snug tracking-[-0.02em] text-neutral-950">
                  {section.title}
                </h3>
                <p className="mt-4 text-sm leading-7 text-neutral-600">
                  {section.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-10 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12">
            <div className="min-w-0">
              <div className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-600">
                Робочий цикл
              </div>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-[-0.03em] text-neutral-950">
                Від конструктора до висновку без зміни контексту.
              </h2>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Головна сторінка пояснює, навіщо існує Inspectra, а всередині
                продукту користувач одразу потрапляє у функціональні розділи.
              </p>
            </div>

            <div className="grid gap-3">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.index}
                  className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-slate-50 px-5 py-5 transition-shadow hover:shadow-sm md:grid-cols-[72px_minmax(0,1fr)] md:items-start"
                >
                  <div className="font-mono text-xl tracking-[-0.03em] text-teal-600">
                    {step.index}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-balance text-xl font-medium leading-snug tracking-[-0.02em] text-neutral-950">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-7 text-neutral-600">
                      {step.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-10 lg:py-16">
          <div className="grid gap-4 rounded-2xl border border-neutral-950 bg-white p-6 shadow-sm lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:p-8">
            <div className="min-w-0">
              <div className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-500">
                Почати роботу
              </div>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-[-0.03em] text-neutral-950">
                Зареєструйтесь і переходьте одразу в розділ, який потрібен для
                поточної задачі.
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-neutral-600">
                Реєстрація є головною точкою входу в платформу. Після входу
                користувач потрапляє безпосередньо в тести, а детектор доступний
                як окремий інструмент для перевірки тексту.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href="/auth/register"
                className="surface-primary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Почати роботу
              </Link>
              <Link
                href="/auth/login"
                className="surface-secondary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Увійти
              </Link>
              <Link
                href="/detector"
                className="inline-flex items-center justify-center border border-transparent px-5 py-3 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
              >
                Спробувати детектор
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
