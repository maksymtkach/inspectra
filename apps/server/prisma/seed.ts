import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function card(faces: { label: string; content: string }[], order: number) {
  return { faces, order };
}

async function main() {
  // ── User ───────────────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash("password123", 10);
  const user = await prisma.user.upsert({
    where: { email: "demo@inspectra.dev" },
    update: {},
    create: { email: "demo@inspectra.dev", name: "Demo User", passwordHash },
  });
  console.log(`User: ${user.email}`);

  // ── Clear existing flashcard sets ──────────────────────────────────────────
  const existingSets = await prisma.flashcardSet.findMany({ where: { ownerId: user.id } });
  for (const s of existingSets) {
    await prisma.flashcard.deleteMany({ where: { setId: s.id } });
    await prisma.flashcardSet.delete({ where: { id: s.id } });
  }

  // ── Flashcard set 1 — Ukraine history (2 faces) ───────────────────────────
  const set1 = await prisma.flashcardSet.create({
    data: {
      title: "Історія України — ключові дати",
      description: "Основні події та дати. Кожна картка: подія → рік → контекст.",
      ownerId: user.id,
      cards: {
        create: [
          card([
            { label: "Подія", content: "Переяславська рада" },
            { label: "Рік", content: "1654" },
            { label: "Контекст", content: "Гетьман Хмельницький уклав угоду з Московією" },
          ], 0),
          card([
            { label: "Подія", content: "Проголошення незалежності України" },
            { label: "Рік", content: "1991" },
            { label: "Контекст", content: "24 серпня прийнятий Акт про незалежність" },
          ], 1),
          card([
            { label: "Подія", content: "Початок правління Ярослава Мудрого" },
            { label: "Рік", content: "1019" },
            { label: "Контекст", content: "За його правління Київська Русь досягла розквіту" },
          ], 2),
          card([
            { label: "Подія", content: "Полтавська битва" },
            { label: "Рік", content: "1709" },
            { label: "Контекст", content: "Шведські війська Карла XII зазнали поразки від Петра I" },
          ], 3),
          card([
            { label: "Подія", content: "Конституція Пилипа Орлика" },
            { label: "Рік", content: "1710" },
            { label: "Контекст", content: "Одна з перших конституцій у світі" },
          ], 4),
          card([
            { label: "Подія", content: "Помаранчева революція" },
            { label: "Рік", content: "2004" },
            { label: "Контекст", content: "Масові протести проти фальсифікації президентських виборів" },
          ], 5),
          card([
            { label: "Подія", content: "Євромайдан" },
            { label: "Рік", content: "2013" },
            { label: "Контекст", content: "Розпочався у листопаді після відмови підписати угоду з ЄС" },
          ], 6),
        ],
      },
    },
  });
  console.log(`Set 1: "${set1.title}"`);

  // ── Flashcard set 2 — Irregular verbs (3 faces) ───────────────────────────
  const set2 = await prisma.flashcardSet.create({
    data: {
      title: "Англійська — Irregular Verbs",
      description: "Неправильні дієслова: Infinitive → Past Simple → Past Participle",
      ownerId: user.id,
      cards: {
        create: [
          card([{ label: "Infinitive", content: "go" }, { label: "Past Simple", content: "went" }, { label: "Past Participle", content: "gone" }], 0),
          card([{ label: "Infinitive", content: "be" }, { label: "Past Simple", content: "was / were" }, { label: "Past Participle", content: "been" }], 1),
          card([{ label: "Infinitive", content: "have" }, { label: "Past Simple", content: "had" }, { label: "Past Participle", content: "had" }], 2),
          card([{ label: "Infinitive", content: "do" }, { label: "Past Simple", content: "did" }, { label: "Past Participle", content: "done" }], 3),
          card([{ label: "Infinitive", content: "make" }, { label: "Past Simple", content: "made" }, { label: "Past Participle", content: "made" }], 4),
          card([{ label: "Infinitive", content: "get" }, { label: "Past Simple", content: "got" }, { label: "Past Participle", content: "gotten / got" }], 5),
          card([{ label: "Infinitive", content: "know" }, { label: "Past Simple", content: "knew" }, { label: "Past Participle", content: "known" }], 6),
          card([{ label: "Infinitive", content: "take" }, { label: "Past Simple", content: "took" }, { label: "Past Participle", content: "taken" }], 7),
          card([{ label: "Infinitive", content: "give" }, { label: "Past Simple", content: "gave" }, { label: "Past Participle", content: "given" }], 8),
          card([{ label: "Infinitive", content: "come" }, { label: "Past Simple", content: "came" }, { label: "Past Participle", content: "come" }], 9),
          card([{ label: "Infinitive", content: "see" }, { label: "Past Simple", content: "saw" }, { label: "Past Participle", content: "seen" }], 10),
          card([{ label: "Infinitive", content: "think" }, { label: "Past Simple", content: "thought" }, { label: "Past Participle", content: "thought" }], 11),
          card([{ label: "Infinitive", content: "speak" }, { label: "Past Simple", content: "spoke" }, { label: "Past Participle", content: "spoken" }], 12),
          card([{ label: "Infinitive", content: "write" }, { label: "Past Simple", content: "wrote" }, { label: "Past Participle", content: "written" }], 13),
          card([{ label: "Infinitive", content: "break" }, { label: "Past Simple", content: "broke" }, { label: "Past Participle", content: "broken" }], 14),
        ],
      },
    },
  });
  console.log(`Set 2: "${set2.title}"`);

  // ── Flashcard set 3 — Biology (2 faces + note) ────────────────────────────
  const set3 = await prisma.flashcardSet.create({
    data: {
      title: "Біологія — Клітина",
      description: "Органели клітини та їх функції",
      ownerId: user.id,
      cards: {
        create: [
          card([{ label: "Органела", content: "Мітохондрія" }, { label: "Функція", content: "Виробляє АТФ шляхом клітинного дихання — «електростанція» клітини" }], 0),
          card([{ label: "Органела", content: "Рибосома" }, { label: "Функція", content: "Синтез білків на основі мРНК" }], 1),
          card([{ label: "Органела", content: "Ендоплазматичний ретикулум" }, { label: "Функція", content: "Транспорт речовин, синтез білків і ліпідів" }], 2),
          card([{ label: "Органела", content: "Лізосома" }, { label: "Функція", content: "Перетравлює клітинне сміття та чужорідні частинки за допомогою ферментів" }], 3),
          card([{ label: "Органела", content: "Клітинна мембрана" }, { label: "Функція", content: "Подвійний шар фосфоліпідів; регулює обмін речовин між клітиною та середовищем" }], 4),
          card([{ label: "Органела", content: "Ядро" }, { label: "Функція", content: "Зберігає ДНК та керує всіма процесами клітини" }], 5),
          card([{ label: "Органела", content: "Вакуоля" }, { label: "Функція", content: "Зберігання поживних речовин, підтримка тургору (у рослинних клітинах)" }], 6),
        ],
      },
    },
  });
  console.log(`Set 3: "${set3.title}"`);

  // ── Flashcard set 4 — Academic English vocab (2 faces) ───────────────────
  const set4 = await prisma.flashcardSet.create({
    data: {
      title: "Англійська — Academic Vocabulary",
      description: "Академічна лексика для IELTS / TOEFL",
      ownerId: user.id,
      cards: {
        create: [
          card([{ label: "Word", content: "albeit" }, { label: "Meaning", content: "хоча, незважаючи на те що (although)" }], 0),
          card([{ label: "Word", content: "coherent" }, { label: "Meaning", content: "зв'язний, логічно послідовний" }], 1),
          card([{ label: "Word", content: "facilitate" }, { label: "Meaning", content: "полегшувати, сприяти" }], 2),
          card([{ label: "Word", content: "hypothesis" }, { label: "Meaning", content: "гіпотеза — припущення, що потребує перевірки" }], 3),
          card([{ label: "Word", content: "inevitable" }, { label: "Meaning", content: "неминучий, закономірний" }], 4),
          card([{ label: "Word", content: "paradigm" }, { label: "Meaning", content: "парадигма — загальноприйнята модель або система поглядів" }], 5),
          card([{ label: "Word", content: "scrutinize" }, { label: "Meaning", content: "ретельно вивчати, прискіпливо розглядати" }], 6),
          card([{ label: "Word", content: "ubiquitous" }, { label: "Meaning", content: "всюдисущий, поширений скрізь" }], 7),
        ],
      },
    },
  });
  console.log(`Set 4: "${set4.title}"`);

  // ── Clear and seed tests ───────────────────────────────────────────────────
  await prisma.answer.deleteMany({ where: { submission: { test: { ownerId: user.id } } } });
  await prisma.testSubmission.deleteMany({ where: { test: { ownerId: user.id } } });
  await prisma.question.deleteMany({ where: { test: { ownerId: user.id } } });
  await prisma.test.deleteMany({ where: { ownerId: user.id } });

  const test1 = await prisma.test.create({
    data: {
      title: "Загальні знання — Географія",
      description: "Пробний тест з географії. Всі відповіді перевіряються автоматично.",
      ownerId: user.id,
      shuffleQuestions: false,
      questions: {
        create: [
          { text: "Яка столиця України?", type: "single-choice", options: ["Харків", "Київ", "Львів", "Одеса"], correctAnswers: ["Київ"], order: 0, points: 1 },
          { text: "Яка найдовша річка в Україні?", type: "single-choice", options: ["Десна", "Дністер", "Дніпро", "Південний Буг"], correctAnswers: ["Дніпро"], order: 1, points: 1 },
          { text: "Які міста входять до п'ятірки найбільших за населенням в Україні?", type: "multiple-choice", options: ["Київ", "Харків", "Ужгород", "Одеса", "Тернопіль"], correctAnswers: ["Київ", "Харків", "Одеса"], order: 2, points: 2 },
          { text: "Скільки областей в Україні? (введіть число)", type: "short-text", options: [], correctAnswers: ["25"], order: 3, points: 2, description: "Введіть кількість цифрою" },
          { text: "На якому морі переважно омивається Крим?", type: "single-choice", options: ["Чорне море", "Азовське море", "Середземне море", "Каспійське море"], correctAnswers: ["Чорне море"], order: 4, points: 1 },
        ],
      },
    },
  });
  console.log(`Test 1: "${test1.title}"`);

  const test2 = await prisma.test.create({
    data: {
      title: "Есе-питання — Практика написання",
      description: "Тест з відкритими питаннями. Відповіді перевіряються викладачем вручну та аналізуються на ознаки ШІ.",
      ownerId: user.id,
      questions: {
        create: [
          { text: "Опишіть основні причини та наслідки Другої світової війни (3–5 речень)", type: "open-ended", options: [], correctAnswers: [], order: 0, points: 5, description: "Відповідь буде перевірена вручну та проаналізована на ознаки ШІ-генерації" },
          { text: "Як ви розумієте поняття 'академічна доброчесність'? Наведіть приклад.", type: "open-ended", options: [], correctAnswers: [], order: 1, points: 5 },
        ],
      },
    },
  });
  console.log(`Test 2: "${test2.title}"`);

  console.log("\nSeed complete.");
  console.log("Login: demo@inspectra.dev / password123");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
