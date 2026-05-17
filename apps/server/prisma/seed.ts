import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function card(faces: { label: string; content: string }[], order: number) {
  return { faces, order };
}

// Typing history helpers
function humanTypingHistory(text: string, totalMs: number) {
  // Simulate realistic human typing: many small events, occasional deletes, pauses
  const events: { t: number; type: string; delta: string }[] = [];
  let t = 800 + Math.floor(Math.random() * 400);
  const chars = text.split("");
  let i = 0;
  while (i < chars.length) {
    // occasionally delete and retype
    if (i > 3 && Math.random() < 0.06) {
      events.push({ t, type: "delete", delta: chars[i - 1] });
      t += 120 + Math.floor(Math.random() * 180);
      events.push({ t, type: "type", delta: chars[i - 1] });
      t += 80 + Math.floor(Math.random() * 120);
    }
    // occasional pause (thinking)
    if (Math.random() < 0.03) {
      t += 1200 + Math.floor(Math.random() * 3000);
    }
    // type 1–3 chars at a time
    const chunk = Math.random() < 0.7 ? 1 : Math.random() < 0.6 ? 2 : 3;
    const piece = chars.slice(i, i + chunk).join("");
    events.push({ t, type: "type", delta: piece });
    t += 60 + Math.floor(Math.random() * 160);
    i += chunk;
  }
  // scale timestamps to fit totalMs
  const rawMax = events[events.length - 1]?.t ?? totalMs;
  const scale = totalMs / rawMax;
  const scaled = events.map((e) => ({ ...e, t: Math.floor(e.t * scale) }));
  return JSON.stringify({ totalMs, events: scaled });
}

function aiTypingHistory(text: string, totalMs: number) {
  // Simulate AI-assisted submission: short pause then one big paste
  const pauseMs = Math.floor(totalMs * 0.07);
  return JSON.stringify({
    totalMs,
    events: [
      { t: pauseMs, type: "paste", delta: text },
    ],
  });
}

// AI detection result builders
function humanAiDetectionResult(probability: number) {
  return JSON.stringify({
    probability,
    label: "human",
    confidence: 0.88,
    explanation: "Текст демонструє нерівномірний ритм, розмовну лексику та особисті судження, характерні для людського письма.",
    likelyFamily: null,
    attribution: null,
    perModel: {
      roberta: {
        ai_score: probability * 0.9,
        human_score: 1 - probability * 0.9,
        predicted_class: "human",
        model_name: "xlm-roberta-base-ft",
        model_variant: "fine_tuned",
        n_chunks: 1,
        chunk_scores: [probability * 0.9],
      },
      tfidf: {
        ai_score: probability * 1.1,
        human_score: 1 - probability * 1.1,
        predicted_class: "human",
        model_name: "tfidf_svc",
      },
    },
    roberta: {
      ai_score: probability * 0.9,
      human_score: 1 - probability * 0.9,
      predicted_class: "human",
      model_name: "xlm-roberta-base-ft",
      model_variant: "fine_tuned",
      n_chunks: 1,
      chunk_scores: [probability * 0.9],
    },
    warnings: [],
    modelsConflict: false,
    textQuality: "sufficient",
    chunkAnalysis: {
      chunk_count: 1,
      chunk_scores: [probability],
      chunk_max: probability,
      chunk_mean: probability,
      suspicious_chunks: [],
    },
    chunks: null,
    analysis: {
      raw_score: probability,
      adjusted_score: probability,
      threshold: 0.35,
      aggregation: { mean: probability, max: probability, ai_ratio: 0, score: probability },
      tfidf_mean: probability * 1.1,
      variance: 0.002,
      disagreement_ratio: 0.0,
      disagreement_count: 0,
      chunk_count: 1,
      stability: "stable",
      style_bias_detected: false,
      verdict_subtype: null,
      uniform_ai_pattern: false,
      human_signals_detected: ["colloquial_markers", "self_reference", "hedging_language"],
      strong_human_signals_detected: ["self_reference"],
      weak_human_signals_detected: ["hedging_language"],
      notes: ["Низька оцінка ШІ — ймовірно, людський текст"],
      top_chunks: { most_human_like: [], most_ai_like: [] },
    },
  });
}

function uncertainAiDetectionResult(probability: number) {
  return JSON.stringify({
    probability,
    label: "uncertain",
    confidence: 0.52,
    explanation: "Текст містить окремі AI-подібні ознаки, але водночас демонструє елементи живого стилю. Висновок не може бути однозначним — рекомендується аналіз поведінки при наборі.",
    likelyFamily: null,
    attribution: null,
    perModel: {
      roberta: {
        ai_score: probability + 0.04,
        human_score: 1 - (probability + 0.04),
        predicted_class: "human",
        model_name: "xlm-roberta-base-ft",
        model_variant: "fine_tuned",
        n_chunks: 3,
        chunk_scores: [probability - 0.05, probability + 0.10, probability + 0.02],
      },
      tfidf: {
        ai_score: probability - 0.08,
        human_score: 1 - (probability - 0.08),
        predicted_class: "human",
        model_name: "tfidf_svc",
      },
    },
    roberta: {
      ai_score: probability + 0.04,
      human_score: 1 - (probability + 0.04),
      predicted_class: "human",
      model_name: "xlm-roberta-base-ft",
      model_variant: "fine_tuned",
      n_chunks: 3,
      chunk_scores: [probability - 0.05, probability + 0.10, probability + 0.02],
    },
    warnings: ["models_disagree", "chunk_variance_high"],
    modelsConflict: true,
    textQuality: "sufficient",
    chunkAnalysis: {
      chunk_count: 3,
      chunk_scores: [probability - 0.05, probability + 0.10, probability + 0.02],
      chunk_max: probability + 0.10,
      chunk_mean: probability + 0.023,
      suspicious_chunks: [1],
    },
    chunks: null,
    analysis: {
      raw_score: probability,
      adjusted_score: probability,
      threshold: 0.35,
      aggregation: { mean: probability + 0.023, max: probability + 0.10, ai_ratio: 0.33, score: probability },
      tfidf_mean: probability - 0.08,
      variance: 0.018,
      disagreement_ratio: 0.33,
      disagreement_count: 1,
      chunk_count: 3,
      stability: "unstable",
      style_bias_detected: true,
      verdict_subtype: null,
      uniform_ai_pattern: false,
      human_signals_detected: ["irregular_structure", "concrete_details"],
      strong_human_signals_detected: [],
      weak_human_signals_detected: ["irregular_structure"],
      notes: ["Chunk scores vary significantly — висновок нестабільний", "Модельні сигнали розходяться після перевірки лексичних і структурних ознак"],
      top_chunks: { most_human_like: [], most_ai_like: [] },
    },
  });
}

function aiAiDetectionResult(probability: number) {
  return JSON.stringify({
    probability,
    label: "ai",
    confidence: 0.91,
    explanation: "Текст демонструє структуровану академічну мову, рівномірний ритм та формальну лексику, що є характерним для ШІ-генерації.",
    likelyFamily: "instruction-tuned LLM",
    attribution: null,
    perModel: {
      roberta: {
        ai_score: probability + 0.03,
        human_score: 1 - (probability + 0.03),
        predicted_class: "ai",
        model_name: "xlm-roberta-base-ft",
        model_variant: "fine_tuned",
        n_chunks: 2,
        chunk_scores: [probability + 0.02, probability + 0.05],
      },
      tfidf: {
        ai_score: probability - 0.04,
        human_score: 1 - (probability - 0.04),
        predicted_class: "ai",
        model_name: "tfidf_svc",
      },
    },
    roberta: {
      ai_score: probability + 0.03,
      human_score: 1 - (probability + 0.03),
      predicted_class: "ai",
      model_name: "xlm-roberta-base-ft",
      model_variant: "fine_tuned",
      n_chunks: 2,
      chunk_scores: [probability + 0.02, probability + 0.05],
    },
    warnings: ["uniform_structure", "no_personal_voice"],
    modelsConflict: false,
    textQuality: "sufficient",
    chunkAnalysis: {
      chunk_count: 2,
      chunk_scores: [probability + 0.02, probability + 0.05],
      chunk_max: probability + 0.05,
      chunk_mean: probability + 0.035,
      suspicious_chunks: [0, 1],
    },
    chunks: null,
    analysis: {
      raw_score: probability,
      adjusted_score: probability,
      threshold: 0.35,
      aggregation: { mean: probability + 0.035, max: probability + 0.05, ai_ratio: 1.0, score: probability },
      tfidf_mean: probability - 0.04,
      variance: 0.001,
      disagreement_ratio: 0.0,
      disagreement_count: 0,
      chunk_count: 2,
      stability: "stable",
      style_bias_detected: false,
      verdict_subtype: null,
      uniform_ai_pattern: true,
      human_signals_detected: [],
      strong_human_signals_detected: [],
      weak_human_signals_detected: [],
      notes: ["Висока оцінка ШІ — ймовірно, згенерований текст", "Рівномірна структура по всіх чанках"],
      top_chunks: { most_human_like: [], most_ai_like: [] },
    },
  });
}

async function main() {
  // ── User ───────────────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash("passdemostudent", 10);
  const user = await prisma.user.upsert({
    where: { email: "demo@inspectra.dev" },
    update: { passwordHash },
    create: { email: "demo@inspectra.dev", name: "Олексій Коваль", passwordHash },
  });
  console.log(`User: ${user.email}`);

  const studentHash = await bcrypt.hash("passdemo", 10);
  const student = await prisma.user.upsert({
    where: { email: "student@inspectra.dev" },
    update: { name: "Максим Ткач", passwordHash: studentHash },
    create: { email: "student@inspectra.dev", name: "Максим Ткач", passwordHash: studentHash },
  });
  console.log(`Student: ${student.email}`);

  // ── Clear existing flashcard sets ──────────────────────────────────────────
  const existingSets = await prisma.flashcardSet.findMany({ where: { ownerId: user.id } });
  for (const s of existingSets) {
    await prisma.flashcard.deleteMany({ where: { setId: s.id } });
    await prisma.flashcardSet.delete({ where: { id: s.id } });
  }

  // ── Flashcard set 1 — Ukraine history (2 faces) ───────────────────────────
  const set1 = await prisma.flashcardSet.create({
    data: {
      title: "Історія України: ключові дати",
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
      title: "Англійська: неправильні дієслова",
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
      title: "Біологія: клітина",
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
      title: "Англійська: академічна лексика",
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

  // ── Test 1: Geography (auto-graded) ───────────────────────────────────────
  const test1 = await prisma.test.create({
    include: { questions: true },
    data: {
      title: "Загальні знання: географія",
      description: "Пробний тест з географії. Всі відповіді перевіряються автоматично.",
      ownerId: user.id,
      isPublic: true,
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

  const t1q = test1.questions.sort((a, b) => a.order - b.order);

  // Test 1 — Submission: perfect score (anonymous respondent)
  const sub1 = await prisma.testSubmission.create({
    data: {
      testId: test1.id,
      respondentId: null,
      startedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 - 8 * 60 * 1000),
      submittedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 7,
      maxScore: 7,
      timeSpentSeconds: 480,
    },
  });

  await prisma.answer.createMany({
    data: [
      {
        submissionId: sub1.id,
        questionId: t1q[0].id,
        value: "Київ",
        isCorrect: true,
        awardedPoints: 1,
        manualReviewStatus: "not-required",
      },
      {
        submissionId: sub1.id,
        questionId: t1q[1].id,
        value: "Дніпро",
        isCorrect: true,
        awardedPoints: 1,
        manualReviewStatus: "not-required",
      },
      {
        submissionId: sub1.id,
        questionId: t1q[2].id,
        value: JSON.stringify(["Київ", "Одеса", "Харків"]),
        isCorrect: true,
        awardedPoints: 2,
        manualReviewStatus: "not-required",
      },
      {
        submissionId: sub1.id,
        questionId: t1q[3].id,
        value: "25",
        isCorrect: true,
        awardedPoints: 2,
        manualReviewStatus: "not-required",
      },
      {
        submissionId: sub1.id,
        questionId: t1q[4].id,
        value: "Чорне море",
        isCorrect: true,
        awardedPoints: 1,
        manualReviewStatus: "not-required",
      },
    ],
  });
  console.log(`  → Submission 1/1 seeded (7/7)`);

  // ── Test 2: Essays (manual review + AI detection) ─────────────────────────
  const test2 = await prisma.test.create({
    include: { questions: true },
    data: {
      title: "Есе-питання: практика написання",
      description: "Тест з відкритими питаннями. Відповіді перевіряються викладачем вручну та аналізуються на ознаки ШІ.",
      ownerId: user.id,
      allowMultipleSubmissions: true,
      questions: {
        create: [
          {
            text: "Опишіть основні причини та наслідки Другої світової війни (3–5 речень)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 0,
            points: 5,
            description: "Відповідь буде перевірена вручну та проаналізована на ознаки ШІ-генерації",
          },
          {
            text: "Як ви розумієте поняття «академічна доброчесність»? Наведіть приклад.",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 1,
            points: 5,
          },
        ],
      },
    },
  });
  console.log(`Test 2: "${test2.title}"`);

  const t2q = test2.questions.sort((a, b) => a.order - b.order);

  // ── Human submission (honest student, graded 9/10) ─────────────────────────
  const humanAnswer1 =
    "Друга світова розпочалась через кілька ключових причин: агресивна політика нацистської Германії та провал мирних перемовин у 30-х. Плюс ще Версальський договір дуже принизив Германію після Першої, тож Гітлер використав це для маніпуляцій. Наслідки були жахливими — десятки мільйонів загиблих, знищені міста. Але й позитив є: виникла ООН, розпочалась деколонізація.";
  const humanAnswer2 =
    "Академічна доброчесність — це чесне ставлення до навчання. Не списувати, не здавати чужу роботу як свою. Я сам завжди намагаюся писати своїми словами, навіть якщо є спокуса взяти готове. Приклад: якщо я цитую джерело, то обов'язково вказую автора.";

  const sub2 = await prisma.testSubmission.create({
    data: {
      testId: test2.id,
      respondentId: student.id,
      startedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 - 18 * 60 * 1000),
      submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 9,
      maxScore: 10,
      timeSpentSeconds: 1080,
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub2.id,
      questionId: t2q[0].id,
      value: humanAnswer1,
      isCorrect: null,
      awardedPoints: 5,
      manualReviewStatus: "checked",
      teacherFeedback: "Добре розкрито, але варто більше деталей про Голокост як наслідок",
      reviewedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      aiProbability: 0.07,
      aiLabel: "human",
      aiDetectionDetails: humanAiDetectionResult(0.07),
      typingHistory: humanTypingHistory(humanAnswer1, 540000),
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub2.id,
      questionId: t2q[1].id,
      value: humanAnswer2,
      isCorrect: null,
      awardedPoints: 4,
      manualReviewStatus: "checked",
      teacherFeedback: "Гарна відповідь, але варто розкрити тему глибше — що конкретно загрожує доброчесності сьогодні?",
      reviewedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      aiProbability: 0.11,
      aiLabel: "human",
      aiDetectionDetails: humanAiDetectionResult(0.11),
      typingHistory: humanTypingHistory(humanAnswer2, 420000),
    },
  });
  console.log(`  → Submission 1/2 seeded (human, 9/10, graded)`);

  // ── AI submission (cheater, pending grading) ───────────────────────────────
  const aiAnswer1 =
    "Друга світова війна (1939–1945) стала результатом складної взаємодії політичних, економічних та ідеологічних чинників. Серед ключових причин виокремлюють: агресивний експансіонізм нацистської Германії під керівництвом Адольфа Гітлера, провальну політику умиротворення з боку Великобританії та Франції, а також незавершеність Першої світової війни, що відобразилась у Версальській системі. Наслідки конфлікту виявились безпрецедентними: понад 70 мільйонів жертв, Голокост як геноцид єврейського народу, масштабні руйнування інфраструктури та формування нового біполярного світопорядку під керівництвом США та СРСР.";
  const aiAnswer2 =
    "Академічна доброчесність являє собою фундаментальний принцип освітнього процесу, що передбачає дотримання етичних норм при виконанні навчальних завдань. Даний принцип охоплює відмову від плагіату, фабрикації даних та несанкціонованої допомоги. Прикладом практичного застосування може слугувати самостійне виконання письмових робіт із відповідним цитуванням першоджерел згідно з академічними стандартами оформлення бібліографічних посилань.";

  const sub3 = await prisma.testSubmission.create({
    data: {
      testId: test2.id,
      respondentId: null, // anonymous — suspicious fast submission
      startedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 - 90 * 1000),
      submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 0,
      maxScore: 10,
      timeSpentSeconds: 87,
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub3.id,
      questionId: t2q[0].id,
      value: aiAnswer1,
      isCorrect: null,
      awardedPoints: null,
      manualReviewStatus: "unchecked",
      aiProbability: 0.87,
      aiLabel: "ai",
      aiDetectionDetails: aiAiDetectionResult(0.87),
      typingHistory: aiTypingHistory(aiAnswer1, 51000),
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub3.id,
      questionId: t2q[1].id,
      value: aiAnswer2,
      isCorrect: null,
      awardedPoints: null,
      manualReviewStatus: "unchecked",
      aiProbability: 0.91,
      aiLabel: "ai",
      aiDetectionDetails: aiAiDetectionResult(0.91),
      typingHistory: aiTypingHistory(aiAnswer2, 36000),
    },
  });
  console.log(`  → Submission 2/2 seeded (AI-generated, 0/10, pending review)`);

  // ── Test 3: Literature analysis — demo for AI detection showcase ──────────
  const test3 = await prisma.test.create({
    include: { questions: true },
    data: {
      title: "Аналіз літературних творів: демо виявлення ШІ",
      description: "Тест з відкритими питаннями для демонстрації роботи AI-детектора. Містить приклади людських і AI-згенерованих відповідей із різними рівнями впевненості моделі.",
      ownerId: user.id,
      allowMultipleSubmissions: true,
      questions: {
        create: [
          {
            text: "Проаналізуйте проблематику драми Генріка Ібсена «Ляльковий будинок» (5–8 речень)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 0,
            points: 10,
            description: "Відповідь буде проаналізована на ознаки AI-генерації. Пишіть своїми словами.",
          },
          {
            text: "Дайте характеристику творчості Василя Симоненка та його ролі в українській літературі (4–6 речень)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 1,
            points: 10,
            description: "Відповідь буде проаналізована на ознаки AI-генерації. Пишіть своїми словами.",
          },
        ],
      },
    },
  });
  console.log(`Test 3: "${test3.title}"`);

  const t3q = test3.questions.sort((a, b) => a.order - b.order);

  // ── Texts ──────────────────────────────────────────────────────────────────
  // Text A: AI-generated essay on Ibsen — uncertain verdict (35%, models disagree)
  const textAI_uncertain =
    "Драма Генріка Ібсена «Ляльковий будинок» стала одним із найважливіших творів європейської літератури XIX століття, бо в ній звичайна сімейна історія перетворюється на розмову про свободу людини. Письменник не показує великих історичних подій чи зовнішніх катастроф. У центрі пєси — дім, подружжя, діти, гроші, листи, розмови. Але саме через ці буденні речі розкривається гостра драма особистості. Найпомітнішою у творі є проблема становища жінки в родині та суспільстві. Нора Гельмер зовні здається щасливою дружиною: вона живе в достатку, має чоловіка, дітей, красивий дім. Проте поступово стає зрозуміло, що її життя побудоване не на рівноправності, а на підкоренні. Торвальд любить не справжню Нору, а той образ, який сам для себе створив. Вона має бути легкою, слухняною, веселою і беззахисною. Назва «Ляльковий будинок» точно передає суть цієї проблеми. Дім Гельмерів виглядає затишним і благополучним, але в ньому Нора почувається не повноцінною людиною, а гарною іграшкою. Спершу нею керував батько, потім — чоловік. Обидва нібито бажали їй добра, але не давали права мислити самостійно. Ібсен показує, що навіть м'яка опіка може бути формою несвободи. Важливою є також моральна проблема твору. Нора підробила підпис, щоб отримати гроші на лікування Торвальда. З юридичного погляду вона винна, але її вчинок був здійснений заради порятунку близької людини. Тут виникає конфлікт між законом і людським почуттям. Ібсен змушує читача замислитися, чи завжди офіційна мораль є справедливою, якщо вона не враховує мотивів і життєвих обставин. Образ Торвальда розкриває проблему лицемірства та залежності від суспільної думки. Він багато говорить про честь, мораль і сімейні цінності. Однак у момент небезпеки думає передусім про свою репутацію. Його хвилює не страждання Нори, а те, що про нього скажуть інші. Саме тоді руйнується її віра в чоловіка. Вона бачить, що в їхньому шлюбі не було справжнього духовного партнерства. Окремо в драмі порушено проблему самопізнання. Нора довго живе так, як від неї очікують. Вона грає роль безтурботної дружини, приховує тривогу, боїться осуду і водночас сподівається на диво. Але правда відкриває їй очі. Вона розуміє, що не знає себе, не має власного досвіду й не навчилася відповідати за своє життя. Її рішення піти з дому є болючим, але внутрішньо необхідним. Ібсен не подає Нору як бездоганну героїню. Вона помиляється, приховує правду, іноді поводиться наївно. Саме тому її образ виглядає живим. Її сила не в тому, що вона завжди права, а в здатності визнати неправду свого існування. Вона обирає важкий шлях, бо не хоче більше жити в декоративному світі, де за неї все вирішують інші. Отже, проблематика «Лялькового будинку» значно ширша за історію одного подружжя. Ібсен говорить про свободу, відповідальність, нерівність, силу суспільних умовностей і потребу людини бути собою. Фінал пєси не дає легкого заспокоєння, але саме цим він і сильний. Двері, які зачиняє Нора, символізують кінець старої ілюзії та початок складного пошуку справжнього життя.";

  // Text B: AI-generated about Symonenko — clear AI verdict (~78%)
  const textAI_clear =
    "Василь Симоненко — один із найяскравіших українських поетів-шістдесятників, чия творчість стала символом правди, людської гідності та любові до України. Він народився 8 січня 1935 року на Полтавщині. Дитинство поета припало на тяжкі воєнні й повоєнні роки, тому змалку він пізнав нестатки, біль і несправедливість. Саме це згодом відобразилося в його творах. Симоненко писав просто, щиро й водночас дуже сильно. У його поезіях звучить глибока любов до рідної землі, повага до людини, протест проти приниження та безправ'я. Найвідоміші його твори — «Лебеді материнства», «Ти знаєш, що ти — людина?», «Де зараз ви, кати мого народу?», «Задивляюсь у твої зіниці». У них поет говорить про відповідальність перед Батьківщиною, про неповторність кожної людини, про потребу бути чесним і вільним. Життя Василя Симоненка було коротким: він помер у 1963 році, проживши лише 28 років. Проте його слово залишилося живим. Симоненко не боявся говорити правду, тому його поезія й сьогодні хвилює читачів. Він став голосом покоління, яке прагнуло свободи, справедливості й національного відродження.";

  // Text C: Human academic text about Ibsen — clearly human (~6%)
  const textHuman_ibsen =
    "ІБСЕН ГЕНРІК (1828-1906) Норвезький письменник, зачинатель європейської нової драматургії. Життя його було нелегким: ще в дитинстві він зазнав матеріальних нестатків (батько збанкрутував і Генрік з 8 років працює учнем аптекаря). Свою першу п'єсу написав у 20 років, вона створювалася у вільний від роботи час — уночі. П'єса успіху не мала, але Ібсена помітили, і вже в 23 роки йому пропонують стати директором Норвезького театру у Бергені. Завдяки діяльності Ібсена утверджувався новий тип театру, ним були висунуті сучасні естетичні принципи: актуальність проблеми, зближення драми з життям, показ подій через інтелектуально-аналітичне осмислення, принцип відкритого фіналу. Відкритий фінал, або ж незавершена кінцівка, представлений в п'єсі «Ляльковий дім» (1879), де розв'язка по суті є постановкою нового питання, конфлікт не розв'язується, а загострюється. Так Ібсен намагався наблизити театральне мистецтво до життя, запросити глядача до дискусії у вирішенні актуальних проблем. Проблематика драми Г. Ібсена «Ляльковий будинок». Генрік Ібсен — відомий норвезький драматург, якого перш за все цікавили соціальні трагедії та морально-етичні проблеми. Почуття власної гідності, на думку письменника, людина повинна зберігати за будь-яких обставин. «Ляльковий будинок» є одним з найвідоміших творів Ібсена, в якому випливає проблема самопожертви заради кохання. Автор взяв історію однієї родини, де родинні стосунки розкрилися під час вимушеного обману. Головна героїня Нора бачить сенс життя в любові до близьких. Вона вірить, що в її родині панують мир і любов, тому що вони з чоловіком по-справжньому кохають один одного. Саме заради коханого чоловіка Нора вісім років тому підробила підпис свого померлого батька, щоб мати можливість позичити гроші. Свій вчинок вона зберегла в таємниці. Крогстад починає шантажувати Нору, мріючи зайняти високу посаду в банку Торвальда. Лист Крогстада Торвальду не тільки відкриває давню таємницю, але і визначає, хто є хто. Довідавшись про Норин борг, чоловік починає турбуватися. Він уже говорить із дружиною як з дійсною злочинницею. Торвальд прагне дотриматись зовнішньої благопристойності. Ситуація вирішується сама собою: зрозумівши, що вчинив непорядно, Крогстад відмовляється від своїх домагань. Торвальд щасливий, однак Нора вже не та. Жінка зрозуміла, що в руках чоловіка стала улюбленою іграшкою. Нора збирається залишити родину. На питання Торвальда, чи повернеться вона, звучить рішуча відповідь: «Для цього повинне відбутися чудо з чудес». Своєю драмою Ібсен розкрив глибоку невідповідність між благопристойною видимістю і внутрішньою порочністю зображуваної дійсності, виразив протест проти всієї системи суспільних установ, вимагаючи максимальної емансипації жінки.";

  // Text E: AI-generated description of a classroom — clear AI (~81%)
  const textAI_classroom =
    "Кабінет української мови та літератури є спеціалізованим навчальним приміщенням, оснащеним відповідно до вимог сучасного освітнього процесу. На стінах розміщені тематичні стенди з портретами видатних українських письменників, таблиці з граматичними правилами та хронологічні схеми розвитку літературних напрямів. Бібліотечний фонд кабінету містить навчально-методичну літературу, художні твори шкільної програми та словниково-довідкові видання. Робочі місця учнів забезпечені необхідними навчальними матеріалами, а технічне обладнання включає мультимедійний проєктор та інтерактивну дошку для унаочнення навчального матеріалу. Загальна атмосфера кабінету сприяє формуванню мовно-літературної компетентності учнів та розвитку їхнього творчого потенціалу.";

  // Text F: Human personal description of a classroom — clearly human (~4%)
  const textHuman_classroom =
    "Наш кабінет літератури на третьому поверсі. Заходиш — одразу видно великий плакат з Шевченком над дошкою, він там, мабуть, ще з радянських часів, трохи покосившись. Парти розставлені рядами, але ми їх часто зсуваємо, коли обговорюємо твори, бо так зручніше дискутувати. Є ще стара бібліотечка збоку — там Франко, Леся Українка, Коцюбинський, всі в однаковій синій обкладинці. Вікна виходять у двір, тому влітку там гамірно і всі відволікаються на перерву. Наша вчителька завжди ставить каву на підвіконня — це такий неофіційний знак, що вона не в настрої і краще не питати зайвого.";

  // Text D: Human journalistic text about the Sixties — clearly human (~5%)
  const textHuman_sixtiers =
    "Після знаменитого 20 з'їзду КПРС, на якому тодішній більшовицький генсек Микита Хрущов вжахнув світ убивчо-викривальною доповіддю про нечувані злодіяння сталінської бандократії, здавалося б, на нашій вистражданій землі ніколи не повториться розгнуздана вакханалія багатомільйонного людомору. Та недарма в народі кажуть: із крокодилових яєць орли не вилітають. Як засвідчило життя, ніколи тоталітаризму не набути людського обличчя. Не минуло й десяти років після останнього цунамі сталінських репресій зими 1953 року, як над Україною знову замаячила лиховісна примара політичного терору. На той час на політичну арену ступило бунтівливе покоління шістдесятників, яке й стало об'єктом звірячої ненависті принишклих після критики культу особи сталіністів. Ще не сп'янілий від необмеженої влади Хрущов лишався на всіх найвищих партійних та державних щаблях, а вчорашні сталінські круки зграями потайки злетілися під чорне крило Леоніда Брежнєва і затято гострили сокири для реваншистського терору. Першими мали злетіти голови розумників із «гнилої» інтелігенції, яка за природою своєю була непримиренним ворогом будь-якої тиранії. А найпершими серед перших повинні були розкришитися під обухом нового людомору черепи вільнодумних письменників. І коли розпочалася повзуча реставрація сталінщини, саме народні речники відкрили своїми лобами брами концтаборів і таємних кадебістських психушок.";

  // ── Submission 1: AI cheater — pastes both answers quickly ────────────────
  const sub_ai = await prisma.testSubmission.create({
    data: {
      testId: test3.id,
      respondentId: student.id,
      startedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 - 95 * 1000),
      submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 0,
      maxScore: 20,
      timeSpentSeconds: 93,
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub_ai.id,
      questionId: t3q[0].id,
      value: textAI_uncertain,
      isCorrect: null,
      awardedPoints: null,
      manualReviewStatus: "unchecked",
      aiProbability: 0.35,
      aiLabel: "uncertain",
      aiDetectionDetails: uncertainAiDetectionResult(0.35),
      typingHistory: aiTypingHistory(textAI_uncertain, 58000),
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub_ai.id,
      questionId: t3q[1].id,
      value: textAI_clear,
      isCorrect: null,
      awardedPoints: null,
      manualReviewStatus: "unchecked",
      aiProbability: 0.78,
      aiLabel: "ai",
      aiDetectionDetails: aiAiDetectionResult(0.78),
      typingHistory: aiTypingHistory(textAI_clear, 35000),
    },
  });
  console.log(`  → Submission 1/2 seeded (AI cheater: uncertain+ai, 93 сек, обидва paste)`);

  // ── Submission 2: Human student — types gradually with corrections ─────────
  const sub_human = await prisma.testSubmission.create({
    data: {
      testId: test3.id,
      respondentId: student.id,
      startedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 - 42 * 60 * 1000),
      submittedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 16,
      maxScore: 20,
      timeSpentSeconds: 2520,
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub_human.id,
      questionId: t3q[0].id,
      value: textHuman_ibsen,
      isCorrect: null,
      awardedPoints: 8,
      manualReviewStatus: "checked",
      teacherFeedback: "Добрий аналіз, але варто більше розкрити мотивацію Нори у фіналі",
      reviewedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      aiProbability: 0.06,
      aiLabel: "human",
      aiDetectionDetails: humanAiDetectionResult(0.06),
      typingHistory: humanTypingHistory(textHuman_ibsen, 1440000),
    },
  });

  await prisma.answer.create({
    data: {
      submissionId: sub_human.id,
      questionId: t3q[1].id,
      value: textHuman_sixtiers,
      isCorrect: null,
      awardedPoints: 8,
      manualReviewStatus: "checked",
      teacherFeedback: "Яскравий публіцистичний стиль, добре передано атмосферу епохи",
      reviewedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      aiProbability: 0.05,
      aiLabel: "human",
      aiDetectionDetails: humanAiDetectionResult(0.05),
      typingHistory: humanTypingHistory(textHuman_sixtiers, 1080000),
    },
  });
  console.log(`  → Submission 2/2 seeded (human: 6%+5%, ~42 хв, 16/20, перевірено)`);

  // ── Test 4: Demo — 4 open-ended questions (2 pairs for AI vs human contrast) ─
  const test4 = await prisma.test.create({
    include: { questions: true },
    data: {
      title: "Контрольна з літератури: демо перевірки",
      description: "Чотири відкритих питання — по два на кожну тему. Один варіант відповіді згенерований ШІ, інший написаний людиною. Для демонстрації роботи детектора.",
      ownerId: user.id,
      allowMultipleSubmissions: true,
      questions: {
        create: [
          {
            text: "Охарактеризуйте творчість Василя Симоненка та епоху шістдесятників (ШІ)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 0,
            points: 10,
            description: "Відповідь буде проаналізована AI-детектором",
          },
          {
            text: "Охарактеризуйте творчість Василя Симоненка та епоху шістдесятників (людський)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 1,
            points: 10,
            description: "Відповідь буде проаналізована AI-детектором",
          },
          {
            text: "Опишіть кабінет української мови та літератури у вашій школі (ШІ)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 2,
            points: 10,
            description: "Відповідь буде проаналізована AI-детектором",
          },
          {
            text: "Опишіть кабінет української мови та літератури у вашій школі (людський)",
            type: "open-ended",
            options: [],
            correctAnswers: [],
            order: 3,
            points: 10,
            description: "Відповідь буде проаналізована AI-детектором",
          },
        ],
      },
    },
  });
  console.log(`Test 4: "${test4.title}"`);

  const t4q = test4.questions.sort((a, b) => a.order - b.order);

  // Test 4 — submission showing AI vs human contrast across all 4 answers
  const sub4 = await prisma.testSubmission.create({
    data: {
      testId: test4.id,
      respondentId: null,
      startedAt: new Date(Date.now() - 6 * 60 * 60 * 1000 - 22 * 60 * 1000),
      submittedAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 0,
      maxScore: 40,
      timeSpentSeconds: 1320,
    },
  });

  await prisma.answer.createMany({
    data: [
      {
        submissionId: sub4.id,
        questionId: t4q[0].id,
        value: textAI_clear,
        isCorrect: null,
        awardedPoints: null,
        manualReviewStatus: "unchecked",
        aiProbability: 0.81,
        aiLabel: "ai",
        aiDetectionDetails: aiAiDetectionResult(0.81),
        typingHistory: aiTypingHistory(textAI_clear, 38000),
      },
      {
        submissionId: sub4.id,
        questionId: t4q[1].id,
        value: textHuman_sixtiers,
        isCorrect: null,
        awardedPoints: null,
        manualReviewStatus: "unchecked",
        aiProbability: 0.05,
        aiLabel: "human",
        aiDetectionDetails: humanAiDetectionResult(0.05),
        typingHistory: humanTypingHistory(textHuman_sixtiers, 960000),
      },
      {
        submissionId: sub4.id,
        questionId: t4q[2].id,
        value: textAI_classroom,
        isCorrect: null,
        awardedPoints: null,
        manualReviewStatus: "unchecked",
        aiProbability: 0.81,
        aiLabel: "ai",
        aiDetectionDetails: aiAiDetectionResult(0.81),
        typingHistory: aiTypingHistory(textAI_classroom, 32000),
      },
      {
        submissionId: sub4.id,
        questionId: t4q[3].id,
        value: textHuman_classroom,
        isCorrect: null,
        awardedPoints: null,
        manualReviewStatus: "unchecked",
        aiProbability: 0.04,
        aiLabel: "human",
        aiDetectionDetails: humanAiDetectionResult(0.04),
        typingHistory: humanTypingHistory(textHuman_classroom, 360000),
      },
    ],
  });
  console.log(`  → Submission 1/1 seeded (AI+human contrast, 4 відповіді, очікує перевірки)`);

  // ── Test 5: Strict mode + time limit demo ─────────────────────────────────
  const test5 = await prisma.test.create({
    include: { questions: true },
    data: {
      title: "Онлайн-контроль: правознавство 10 кл.",
      description: "Контрольна в суворому режимі з обмеженням часу. Перехід між вкладками фіксується.",
      ownerId: user.id,
      isPublic: true,
      timeLimit: 20,
      strictModeEnabled: true,
      shuffleQuestions: true,
      allowMultipleSubmissions: false,
      questions: {
        create: [
          { text: "Що є основним законом України?", type: "single-choice", options: ["Цивільний кодекс", "Конституція України", "Кримінальний кодекс", "Закон про освіту"], correctAnswers: ["Конституція України"], order: 0, points: 2 },
          { text: "Скільки розділів містить Конституція України?", type: "single-choice", options: ["10", "12", "15", "18"], correctAnswers: ["15"], order: 1, points: 2 },
          { text: "Які права відносяться до громадянських прав? (оберіть всі правильні)", type: "multiple-choice", options: ["Право на життя", "Право на освіту", "Право на свободу думки", "Право на підприємницьку діяльність"], correctAnswers: ["Право на життя", "Право на свободу думки"], order: 2, points: 3 },
          { text: "Із якого віку настає повна цивільна дієздатність в Україні? (введіть число)", type: "short-text", options: [], correctAnswers: ["18"], order: 3, points: 2, description: "Введіть цифрою" },
          { text: "Поясніть різницю між правом і обов'язком громадянина. Наведіть по одному прикладу.", type: "open-ended", options: [], correctAnswers: [], order: 4, points: 6, description: "Відповідь перевіряється вручну" },
        ],
      },
    },
  });
  console.log(`Test 5: "${test5.title}" (strict, 20 хв)`);

  const t5q = test5.questions.sort((a, b) => a.order - b.order);

  // Test 5 — submission 1: Максим Ткач — completed, partial score, essay pending
  const sub5a = await prisma.testSubmission.create({
    data: {
      testId: test5.id,
      respondentId: student.id,
      startedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 - 16 * 60 * 1000),
      submittedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      completionReason: "manual",
      score: 7,
      maxScore: 15,
      timeSpentSeconds: 960,
    },
  });

  const essayText5a = "Право — це те, що держава гарантує людині, наприклад, право на освіту. Обов'язок — те, що вона зобов'язана виконувати, наприклад, платити податки.";
  await prisma.answer.createMany({
    data: [
      { submissionId: sub5a.id, questionId: t5q[0].id, value: "Конституція України", isCorrect: true, awardedPoints: 2, manualReviewStatus: "not-required" },
      { submissionId: sub5a.id, questionId: t5q[1].id, value: "10", isCorrect: false, awardedPoints: 0, manualReviewStatus: "not-required" },
      { submissionId: sub5a.id, questionId: t5q[2].id, value: JSON.stringify(["Право на життя", "Право на свободу думки"]), isCorrect: true, awardedPoints: 3, manualReviewStatus: "not-required" },
      { submissionId: sub5a.id, questionId: t5q[3].id, value: "18", isCorrect: true, awardedPoints: 2, manualReviewStatus: "not-required" },
      {
        submissionId: sub5a.id,
        questionId: t5q[4].id,
        value: essayText5a,
        isCorrect: null,
        awardedPoints: null,
        manualReviewStatus: "unchecked",
        aiProbability: 0.09,
        aiLabel: "human",
        aiDetectionDetails: humanAiDetectionResult(0.09),
        typingHistory: humanTypingHistory(essayText5a, 280000),
      },
    ],
  });
  console.log(`  → Submission 1/2 seeded (Максим Ткач, 7/15 авто, есе очікує перевірки)`);

  // Test 5 — submission 2: anonymous — timed out, essay missing
  const sub5b = await prisma.testSubmission.create({
    data: {
      testId: test5.id,
      respondentId: null,
      startedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 - 22 * 60 * 1000),
      submittedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 - 2 * 60 * 1000),
      completionReason: "timeout",
      score: 2,
      maxScore: 15,
      timeSpentSeconds: 1200,
    },
  });

  await prisma.answer.createMany({
    data: [
      { submissionId: sub5b.id, questionId: t5q[0].id, value: "Цивільний кодекс", isCorrect: false, awardedPoints: 0, manualReviewStatus: "not-required" },
      { submissionId: sub5b.id, questionId: t5q[1].id, value: "12", isCorrect: false, awardedPoints: 0, manualReviewStatus: "not-required" },
      { submissionId: sub5b.id, questionId: t5q[2].id, value: JSON.stringify(["Право на освіту", "Право на підприємницьку діяльність"]), isCorrect: false, awardedPoints: 0, manualReviewStatus: "not-required" },
      { submissionId: sub5b.id, questionId: t5q[3].id, value: "18", isCorrect: true, awardedPoints: 2, manualReviewStatus: "not-required" },
    ],
  });
  console.log(`  → Submission 2/2 seeded (анонімний, timeout, 2/15, есе не надіслано)`);

  // ── Other users with their own content ────────────────────────────────────
  const hash2 = await bcrypt.hash("pass123", 10);
  const user2 = await prisma.user.upsert({
    where: { email: "iryna.bondar@inspectra.dev" },
    update: {},
    create: { email: "iryna.bondar@inspectra.dev", name: "Ірина Бондар", passwordHash: hash2 },
  });

  const hash3 = await bcrypt.hash("pass123", 10);
  const user3 = await prisma.user.upsert({
    where: { email: "dmytro.savchenko@inspectra.dev" },
    update: {},
    create: { email: "dmytro.savchenko@inspectra.dev", name: "Дмитро Савченко", passwordHash: hash3 },
  });

  // Clear and recreate content for user2 and user3
  for (const uid of [user2.id, user3.id]) {
    const sets = await prisma.flashcardSet.findMany({ where: { ownerId: uid } });
    for (const s of sets) {
      await prisma.flashcard.deleteMany({ where: { setId: s.id } });
      await prisma.flashcardSet.delete({ where: { id: s.id } });
    }
    const tests = await prisma.test.findMany({ where: { ownerId: uid } });
    for (const t of tests) {
      await prisma.answer.deleteMany({ where: { submission: { testId: t.id } } });
      await prisma.testSubmission.deleteMany({ where: { testId: t.id } });
      await prisma.question.deleteMany({ where: { testId: t.id } });
      await prisma.test.delete({ where: { id: t.id } });
    }
  }

  // Ірина Бондар — flashcard sets
  await prisma.flashcardSet.create({
    data: {
      title: "Англійська граматика B2",
      description: "Часові форми та умовні речення",
      ownerId: user2.id,
      cards: {
        create: [
          { faces: [{ label: "Питання", content: "Present Perfect vs Past Simple" }, { label: "Відповідь", content: "Present Perfect — для дій пов'язаних з теперішнім, Past Simple — для завершених дій у минулому" }], order: 0 },
          { faces: [{ label: "Питання", content: "Перший тип умовного речення" }, { label: "Відповідь", content: "If + Present Simple, will + infinitive. Реальна умова в майбутньому" }], order: 1 },
          { faces: [{ label: "Питання", content: "Другий тип умовного речення" }, { label: "Відповідь", content: "If + Past Simple, would + infinitive. Нереальна умова в теперішньому" }], order: 2 },
          { faces: [{ label: "Питання", content: "Passive Voice утворення" }, { label: "Відповідь", content: "to be + Past Participle (V3). Час визначається формою to be" }], order: 3 },
          { faces: [{ label: "Питання", content: "Reported Speech зміна часів" }, { label: "Відповідь", content: "Present Simple → Past Simple, Present Continuous → Past Continuous, will → would" }], order: 4 },
        ],
      },
    },
  });

  await prisma.flashcardSet.create({
    data: {
      title: "Французька для початківців",
      description: "Базова лексика та фрази",
      ownerId: user2.id,
      cards: {
        create: [
          { faces: [{ label: "Слово", content: "bonjour" }, { label: "Переклад", content: "добрий день / привіт" }], order: 0 },
          { faces: [{ label: "Слово", content: "merci" }, { label: "Переклад", content: "дякую" }], order: 1 },
          { faces: [{ label: "Слово", content: "s'il vous plaît" }, { label: "Переклад", content: "будь ласка" }], order: 2 },
          { faces: [{ label: "Слово", content: "excusez-moi" }, { label: "Переклад", content: "вибачте" }], order: 3 },
          { faces: [{ label: "Слово", content: "où est…?" }, { label: "Переклад", content: "де знаходиться…?" }], order: 4 },
        ],
      },
    },
  });

  // Ірина Бондар — test
  await prisma.test.create({
    data: {
      title: "Граматика англійської мови B2",
      description: "Контрольна робота з граматики для рівня Upper-Intermediate",
      ownerId: user2.id,
      isPublic: true,
      shuffleQuestions: true,
      questions: {
        create: [
          { text: "Оберіть правильну форму дієслова: She ___ to Paris three times.", type: "single-choice", options: ["has been", "was", "went", "have been"], correctAnswers: ["has been"], order: 0, points: 2, required: true, description: "" },
          { text: "Яка з форм правильна для другого типу умовного речення?", type: "single-choice", options: ["If I will have money, I buy it", "If I had money, I would buy it", "If I have money, I will buy it", "If I had money, I buy it"], correctAnswers: ["If I had money, I would buy it"], order: 1, points: 2, required: true, description: "" },
          { text: "Перетворіть на Passive Voice: 'The teacher explains the rule'", type: "short-text", options: [], correctAnswers: ["The rule is explained by the teacher"], order: 2, points: 3, required: true, description: "" },
          { text: "Поясніть різницю між Present Perfect та Past Simple. Наведіть приклади.", type: "open-ended", options: [], correctAnswers: [], order: 3, points: 5, required: true, description: "" },
        ],
      },
    },
  });

  // Дмитро Савченко — flashcard sets
  await prisma.flashcardSet.create({
    data: {
      title: "Алгоритми та структури даних",
      description: "Основні поняття для підготовки до технічних співбесід",
      ownerId: user3.id,
      cards: {
        create: [
          { faces: [{ label: "Поняття", content: "Big O нотація" }, { label: "Пояснення", content: "Спосіб опису верхньої межі складності алгоритму за часом або пам'яттю" }], order: 0 },
          { faces: [{ label: "Поняття", content: "Бінарний пошук" }, { label: "Пояснення", content: "Пошук у відсортованому масиві за O(log n) шляхом ділення навпіл" }], order: 1 },
          { faces: [{ label: "Поняття", content: "Хеш-таблиця" }, { label: "Пояснення", content: "Структура даних зі вставкою та пошуком за O(1) в середньому через хеш-функцію" }], order: 2 },
          { faces: [{ label: "Поняття", content: "Стек (Stack)" }, { label: "Пояснення", content: "LIFO структура. Операції push і pop за O(1). Застосування: рекурсія, скасування дій" }], order: 3 },
          { faces: [{ label: "Поняття", content: "Черга (Queue)" }, { label: "Пояснення", content: "FIFO структура. Enqueue і dequeue за O(1). Застосування: BFS, обробка задач" }], order: 4 },
          { faces: [{ label: "Поняття", content: "Динамічне програмування" }, { label: "Пояснення", content: "Розбиття задачі на підзадачі з збереженням результатів. Memoization або табуляція" }], order: 5 },
        ],
      },
    },
  });

  await prisma.flashcardSet.create({
    data: {
      title: "SQL основи",
      description: "Базові запити та оператори",
      ownerId: user3.id,
      cards: {
        create: [
          { faces: [{ label: "Запит", content: "SELECT" }, { label: "Опис", content: "Вибрати дані з таблиці. SELECT * FROM table WHERE умова" }], order: 0 },
          { faces: [{ label: "Запит", content: "JOIN" }, { label: "Опис", content: "INNER JOIN — тільки збіги. LEFT JOIN — всі рядки лівої таблиці + збіги" }], order: 1 },
          { faces: [{ label: "Запит", content: "GROUP BY" }, { label: "Опис", content: "Групування рядків за значенням стовпця. Використовується з агрегатними функціями" }], order: 2 },
          { faces: [{ label: "Запит", content: "HAVING" }, { label: "Опис", content: "Фільтрація після GROUP BY. Аналог WHERE але для агрегатних функцій" }], order: 3 },
        ],
      },
    },
  });

  // Дмитро Савченко — test
  await prisma.test.create({
    data: {
      title: "Основи програмування Python",
      description: "Тест для перевірки базових знань Python",
      ownerId: user3.id,
      isPublic: true,
      questions: {
        create: [
          { text: "Який з варіантів є правильним оголошенням списку в Python?", type: "single-choice", options: ["list = (1, 2, 3)", "list = [1, 2, 3]", "list = {1, 2, 3}", "list = <1, 2, 3>"], correctAnswers: ["list = [1, 2, 3]"], order: 0, points: 1, required: true, description: "" },
          { text: "Оберіть всі незмінні (immutable) типи даних Python:", type: "multiple-choice", options: ["list", "tuple", "str", "dict", "int"], correctAnswers: ["tuple", "str", "int"], order: 1, points: 2, required: true, description: "" },
          { text: "Що виведе: print(type(3/2))?", type: "short-text", options: [], correctAnswers: ["<class 'float'>"], order: 2, points: 2, required: true, description: "" },
          { text: "Поясніть різницю між списком і кортежем у Python та коли використовувати кожен з них.", type: "open-ended", options: [], correctAnswers: [], order: 3, points: 5, required: true, description: "" },
        ],
      },
    },
  });

  console.log("Users: Ірина Бондар, Дмитро Савченко — додані з тестами та картками");

  console.log("\nSeed complete.");
  console.log("Teacher : demo@inspectra.dev    / passdemostudent");
  console.log("Student : student@inspectra.dev / passdemo");
  console.log("");
  console.log("Demo scenario:");
  console.log("  Test 1 — Географія          : авто-перевірка, 1 здача (7/7)");
  console.log("  Test 2 — Есе-питання        : 2 здачі (людська 9/10 перевірена | анонімна 87%+91% AI)");
  console.log("  Test 3 — Аналіз літератури  : 2 здачі (AI uncertain+clear | людська 16/20 перевірена)");
  console.log("  Test 4 — Демо перевірки     : 1 здача (4 відповіді: AI 81%+81% | людська 5%+4%)");
  console.log("  Test 5 — Правознавство      : strict + 20хв | 2 здачі (Марія 7/15 + анонімний timeout)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
