import Link from "next/link";

const PRODUCT_CAPABILITIES = [
  {
    value: "Тести",
    label: "структура, правила проходження, посилання для респондентів",
  },
  {
    value: "Відповіді",
    label: "збір коротких, закритих і розгорнутих відповідей",
  },
  {
    value: "Аналіз",
    label: "перевірка тексту на ознаки ШІ з поясненнями і сигналами",
  },
];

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

const PLATFORM_FITS = [
  "викладачам і школам для перевірки письмових відповідей",
  "командам, яким потрібен окремий інструмент для аналізу тексту",
  "внутрішнім опитуванням, де важливі і структура тесту, і перегляд результатів",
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
    <main className="min-h-[calc(100vh-56px)] bg-[#f3f1eb] text-[#111111]">
      <section className="border-b border-neutral-300 bg-[linear-gradient(180deg,#f7f4ee_0%,#ece7dc_100%)]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 lg:grid-cols-[minmax(0,1.1fr)_430px] lg:gap-12 lg:px-10 lg:py-20">
          <div className="min-w-0">
            <div className="mb-5 inline-flex border border-neutral-400 bg-white px-3 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-neutral-600">
              Inspectra / тести та аналіз тексту
            </div>
            <h1 className="max-w-4xl text-balance text-5xl font-semibold leading-[1] tracking-[-0.05em] text-neutral-950 sm:text-6xl lg:text-7xl lg:leading-[0.96]">
              Платформа, де оцінювання і перевірка тексту працюють як одна
              система.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-neutral-700 sm:text-lg">
              Inspectra це платформа для тих, кому потрібно не просто зібрати
              відповіді, а й оцінити текстові матеріали в одному середовищі:
              створити тест, отримати відповіді, відкрити результати і
              перевірити тексти на ознаки ШІ-генерації.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/auth/register"
                className="surface-primary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Зареєструватися в Inspectra
              </Link>
              <Link
                href="/auth/login"
                className="surface-secondary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Увійти в платформу
              </Link>
              <Link
                href="/detector"
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-950"
              >
                Перейти до детектора
              </Link>
            </div>

            <div className="mt-5 font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-500">
              Початок роботи: реєстрація → створення тесту → збір відповідей →
              аналіз тексту
            </div>
          </div>

          <div className="grid min-w-0 gap-3">
            <div className="border border-[#c9bea9] bg-[#f8f4eb] p-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-500">
                Основний сценарій
              </div>
              <div className="mt-6 grid gap-4">
                <div className="min-w-0 border border-[#d8cfbf] bg-white px-4 py-4">
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-500">
                    Запуск
                  </div>
                  <p className="mt-2 text-lg font-medium leading-snug text-neutral-950">
                    Тести
                  </p>
                  <p className="mt-1 text-sm leading-6 text-neutral-600">
                    Створення структури, запрошення респондентів, керування
                    відповідями.
                  </p>
                </div>
                <div className="min-w-0 border border-[#d8cfbf] bg-white px-4 py-4">
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-neutral-500">
                    Аналіз
                  </div>
                  <p className="mt-2 text-lg font-medium leading-snug text-neutral-950">
                    Детектор ШІ
                  </p>
                  <p className="mt-1 text-sm leading-6 text-neutral-600">
                    Імовірність, фрагменти, попередження й технічні сигнали в
                    одному поданні.
                  </p>
                </div>
              </div>
            </div>

            <div className="border border-neutral-300 bg-white">
              {PRODUCT_CAPABILITIES.map((item, index) => (
                <div
                  key={item.value}
                  className={`grid min-w-0 gap-2 px-4 py-4 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-start ${
                    index !== PRODUCT_CAPABILITIES.length - 1 ? "border-b border-neutral-200" : ""
                  }`}
                >
                  <div className="text-lg font-semibold tracking-[-0.03em] text-neutral-950">
                    {item.value}
                  </div>
                  <p className="text-sm leading-6 text-neutral-600">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-neutral-300 bg-[#f8f6f1]">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-10 lg:py-16">
          <div className="mb-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
            <div className="min-w-0 max-w-2xl">
              <div className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-500">
                Чому це працює
              </div>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-[-0.03em] text-neutral-950">
                Inspectra пояснює свій сценарій одразу на старті.
              </h2>
            </div>
            <div className="min-w-0 border border-[#d8cfbf] bg-[#f3ede1] px-5 py-5">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-neutral-500">
                Кому підходить
              </div>
              <div className="mt-3 space-y-2">
                {PLATFORM_FITS.map((item) => (
                  <p key={item} className="text-sm leading-7 text-neutral-700">
                    {item}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {PRODUCT_SECTIONS.map((section) => (
              <article
                key={section.title}
                className="min-w-0 border border-neutral-300 bg-white p-6"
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

      <section className="border-b border-neutral-300 bg-[#ebe5d8]">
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
                Лендинг тепер пояснює, навіщо існує Inspectra, а всередині
                продукту користувач одразу потрапляє у функціональні розділи.
              </p>
            </div>

            <div className="grid gap-3">
              {WORKFLOW_STEPS.map((step) => (
                <div
                  key={step.index}
                  className="grid min-w-0 gap-4 border border-[#d0c5b3] bg-[#f7f3ea] px-5 py-5 md:grid-cols-[72px_minmax(0,1fr)] md:items-start"
                >
                  <div className="font-mono text-xl tracking-[-0.03em] text-[#9e8d72]">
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

      <section className="bg-[#f3f1eb]">
        <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-10 lg:py-16">
          <div className="grid gap-4 border border-neutral-950 bg-white p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:p-8">
            <div className="min-w-0">
              <div className="font-mono text-xs uppercase tracking-[0.18em] text-neutral-500">
                Почати роботу
              </div>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-[-0.03em] text-neutral-950">
                Створіть акаунт і заходьте одразу в розділ, який має сенс для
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
                Зареєструватися
              </Link>
              <Link
                href="/auth/login"
                className="surface-secondary inline-flex items-center justify-center px-5 py-3 text-sm font-medium"
              >
                Увійти в Inspectra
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
