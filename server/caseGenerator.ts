import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  CaseEngine,
  CaseSecret,
  ClueSecret,
  GameDifficulty,
  SettingKey,
  SuspectSecret,
  TwistEvent,
} from '../src/shared/types';
import {
  answerProceduralInterrogation,
  generateProceduralCase,
  type CaseHistoryEntry,
} from './proceduralEngine';
import { repairCaseFairness, validateCaseFairness } from './caseFairness';

/**
 * Default Gemini model. Verified against the live Gemini catalogue on
 * 2026-12-06: `gemini-4-hydrogen` is a valid GA model id. Override with
 * the GEMINI_MODEL environment variable without a code change.
 */
export const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';

export function hasConfiguredAiKey(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI | null {
  if (!hasConfiguredAiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Maps any AI failure to a short Arabic reason category for players.
 * Raw provider errors, status payloads, and secrets never reach clients.
 */
export function formatAiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'خادم الذكاء الاصطناعي يشهد ضغطًا مؤقتًا الآن.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'تم تجاوز حد الطلبات المؤقت لمفتاح الذكاء الاصطناعي.';
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return 'تعذر التحقق من صلاحية مفتاح الذكاء الاصطناعي.';
  }
  if (raw.includes('انتهت مهلة')) {
    return 'انتهت مهلة الاتصال بنموذج توليد القضايا.';
  }
  if (
    raw.includes('بيانات صالحة') ||
    raw.includes('بيانات غير صالحة') ||
    raw.includes('غير مكتمل') ||
    raw.includes('عدالة')
  ) {
    return 'أرجع نموذج الذكاء الاصطناعي قضية غير صالحة أو غير عادلة الحل.';
  }
  return 'تعذر توليد القضية عبر الذكاء الاصطناعي حاليًا.';
}

/** AI case generation failed; carries only an Arabic reason category. */
export class AiCaseGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiCaseGenerationError';
  }
}

export const AI_NO_KEY_MESSAGE =
  'التأليف الإبداعي غير متاح حاليًا لأنه لا يوجد مفتاح ذكاء اصطناعي مُعدّ على الخادم. يمكنك الموافقة على البحث السريع للمتابعة فورًا.';

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(label)), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer!);
  }
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await withTimeout(
        fn(),
        28000,
        'انتهت مهلة الاتصال بنموذج توليد القضايا. يرجى المحاولة مرة أخرى.'
      );
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
  }
  throw new Error(formatAiError(lastErr));
}

const SETTING_PROMPTS: Record<SettingKey, string> = {
  manor: 'قصر تاريخي عريق في ليلة عاصفة',
  train: 'قطار ليلي فاخر وسط عاصفة',
  yacht: 'يخت كلاسيكي في عرض البحر ليلاً',
  museum: 'متحف آثار ملكي مغلق في منتصف الليل',
  hotel: 'فندق صحراوي معزول تحاصره عاصفة رملية',
  observatory: 'مرصد فلكي جبلي أثناء الخسوف القمري',
};

const CASE_ARCHETYPES = [
  'تسمم بطيء في مشروب خاص',
  'جريمة داخل غرفة مقفلة من الداخل',
  'ابتزاز متسلسل ينتهي بقتل',
  'سرقة تحفة نادرة تحولت لجريمة قتل',
  'صراع ميراث ووصية معدّلة',
  'تصفية حساب قديم بين شركاء سفر',
];

export interface GeneratedCase {
  caseData: CaseSecret;
}

/**
 * Runs an AI case generator and enforces case fairness (validate, repair,
 * re-validate). ANY failure — provider error, timeout, invalid payload, or
 * a case still unfair after repair — throws AiCaseGenerationError with an
 * Arabic reason category. It never substitutes a procedural case: switching
 * to fast search is the host's explicit decision. Exported separately so
 * tests can inject failures without network calls.
 */
function normalizeNameForNovelty(name: string): string {
  return name
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** First+last token key, so honorific differences (بيك/هانم) still match. */
function nameKeyForNovelty(name: string): string {
  const tokens = normalizeNameForNovelty(name).split(' ').filter(Boolean);
  if (tokens.length === 0) return '';
  return `${tokens[0]}|${tokens[tokens.length - 1]}`;
}

/**
 * Story-novelty validation: an AI case that reuses a suspect or victim name
 * from the room's recent cases is rejected as a generation failure (which
 * surfaces the host retry/approve decision; it never silently switches
 * engines). Returns an Arabic reason, or null when the case is fresh.
 */
export function validateCaseNovelty(caseData: CaseSecret, history: CaseHistoryEntry[]): string | null {
  const recent = history.slice(-5);
  if (recent.length === 0) return null;
  const recentSuspectKeys = new Set(
    recent.flatMap((h) => h.suspectNames.map(nameKeyForNovelty)),
  );
  const recentVictimKeys = new Set(recent.map((h) => nameKeyForNovelty(h.victimName)));
  for (const suspect of caseData.suspects) {
    if (recentSuspectKeys.has(nameKeyForNovelty(suspect.name))) {
      return 'أرجع نموذج الذكاء الاصطناعي أسماء مكررة من قضية سابقة في الغرفة.';
    }
  }
  if (recentVictimKeys.has(nameKeyForNovelty(caseData.victimName))) {
    return 'أرجع نموذج الذكاء الاصطناعي اسم ضحية مكرراً من قضية سابقة في الغرفة.';
  }
  return null;
}

export async function generateAiCaseWithValidation(
  aiGenerate: () => Promise<CaseSecret>,
  history: CaseHistoryEntry[] = []
): Promise<CaseSecret> {
  let caseData: CaseSecret;
  try {
    caseData = await aiGenerate();
  } catch (err) {
    throw new AiCaseGenerationError(formatAiError(err));
  }
  const noveltyProblem = validateCaseNovelty(caseData, history);
  if (noveltyProblem) {
    throw new AiCaseGenerationError(noveltyProblem);
  }
  if (!validateCaseFairness(caseData).ok) {
    repairCaseFairness(caseData);
    if (!validateCaseFairness(caseData).ok) {
      throw new AiCaseGenerationError(
        'أرجع نموذج الذكاء الاصطناعي قضية غير صالحة أو غير عادلة الحل.'
      );
    }
  }
  return caseData;
}

export async function generateDynamicCase(
  settingKey: SettingKey,
  previousSignatures: Set<string>,
  engine: CaseEngine = 'ai',
  difficulty: GameDifficulty = 'classic',
  history: CaseHistoryEntry[] = []
): Promise<GeneratedCase> {
  if (engine === 'fast') {
    return {
      caseData: generateProceduralCase(settingKey, previousSignatures, Math.random, difficulty, history),
    };
  }
  const ai = getAiClient();
  if (!ai) {
    // No configured key: surface the host decision instead of silently
    // switching engines.
    throw new AiCaseGenerationError(AI_NO_KEY_MESSAGE);
  }
  const caseData = await generateAiCaseWithValidation(
    () => generateAiCase(ai, settingKey, previousSignatures, history),
    history,
  );
  return { caseData };
}

async function generateAiCase(
  ai: GoogleGenAI,
  settingKey: SettingKey,
  previousSignatures: Set<string>,
  history: CaseHistoryEntry[] = []
): Promise<CaseSecret> {

  const archetype =
    CASE_ARCHETYPES[Math.floor(Math.random() * CASE_ARCHETYPES.length)];
  const randomSeed = Math.floor(10000 + Math.random() * 90000);
  const avoidList = Array.from(previousSignatures).slice(-4).join(' | ');
  const recentHistory = history.slice(-5);
  const avoidNames = recentHistory.flatMap((h) => [...h.suspectNames, h.victimName]);
  const avoidThemes = recentHistory.map((h) => `${h.culpritProfession} / ${h.motiveType}`);
  const noveltyBlock = recentHistory.length > 0
    ? `
- الأسماء التالية استُخدمت في قضايا سابقة في هذه الغرفة ويُمنع منعاً باتاً إعادة استخدام أي منها (لا للمشتبهين ولا للضحية): ${avoidNames.join('، ')}
- تجنب أيضاً تكرار هذه التركيبات السابقة (مهنة الجاني / نوع الدافع): ${avoidThemes.join('؛ ')}
- اخترع أسماء عربية جديدة تماماً لم ترد أعلاه، ومهناً ودوافع وأحداثاً مختلفة كلياً عن القضايا السابقة.`
    : `
- اخترع أسماء عربية جديدة ومتنوعة للمشتبهين والضحية، وتجنب الأسماء الشائعة المكررة.`;

  const prompt = `أنشئ لغز جريمة قتل معقد ومليء بالصدمات باللغة العربية الفصحى السلسة على مدار 6 جولات.
- المكان: ${SETTING_PROMPTS[settingKey]}
- النمط: ${archetype}
- البذرة: ${randomSeed}
${avoidList ? `- تجنب تكرار: ${avoidList}` : ''}${noveltyBlock}

اجعل كل جملة موجزة ومشوقة (١٠-١٨ كلمة) مع الالتزام الصارم:
- 4 مشتبهين (suspect-1 إلى suspect-4)، واحد فقط isCulprit: true، وللأبرياء أسرار وتصرفات مريبة تضلل المحققين.
- 18 دليلاً (clue-1 إلى clue-18): 3 أدلة لكل جولة من الجولة 1 إلى الجولة 6، فئاتها فقط "scene" أو "forensic" أو "records". لكل دليل حقل summary: عنوان قصير جداً من 4 إلى 8 كلمات يلخص الدليل بصرياً دون كشف تفاصيل زائدة.
- 6 تطورات عنيفة تقلب القصة (twists) من الجولة 1 إلى الجولة 6 (كل جولة فيها حدث يقلب الشكوك: أدلة مزروعة، ابتزاز متبادل، خيانة، وتضليل).
- عدالة القضية إلزامية: بحلول الجولة 6 يجب أن تحسم الأدلة المكتشفة هوية القاتل وأداة الجريمة والدافع حسمًا منطقيًا؛ الشك المتبقي يخص فقط احتمال شريك أو تفصيلًا جانبيًا، ولا يجوز أن يمنع تحديد القاتل.
- يجب أن تدين القاتل ثلاثة أدلة على الأقل: تناقض في حجة غيابه، وأثر يربطه بأداة الجريمة، وسجل يربطه بالدافع.
- يجب أن يحصل كل مشتبه به بريء على دليل تبرئة واحد على الأقل بحلول الجولة 6 (كاميرا أو سجل دخول أو شهادة تثبت بعده عن مسرح الجريمة).
- لا يجوز أن يناقض أي دليل الحل الحقيقي (culpritId وtrueWeapon وtrueMotive).
- حقل unresolvedDoubt يشرح في جملتين الشك الجانبي المتبقي (شريك محتمل أو تفصيل غامض) دون التشكيك في هوية القاتل.
- 4 أسلحة مرشحة (أحدها trueWeapon) و4 دوافع مرشحة (أحدها trueMotive).
- لكل مشتبه به 3 أسئلة مقترحة و3 إجابات مقابلة.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            settingDescription: { type: Type.STRING },
            victimName: { type: Type.STRING },
            victimTitle: { type: Type.STRING },
            timeOfDeath: { type: Type.STRING },
            causeOfDeath: { type: Type.STRING },
            openingSummary: { type: Type.STRING },
            culpritId: { type: Type.STRING },
            trueWeapon: { type: Type.STRING },
            trueMotive: { type: Type.STRING },
            fullSolution: { type: Type.STRING },
            unresolvedDoubt: { type: Type.STRING },
            candidateWeapons: { type: Type.ARRAY, items: { type: Type.STRING } },
            candidateMotives: { type: Type.ARRAY, items: { type: Type.STRING } },
            suspects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  title: { type: Type.STRING },
                  age: { type: Type.INTEGER },
                  relationToVictim: { type: Type.STRING },
                  alibi: { type: Type.STRING },
                  demeanor: { type: Type.STRING },
                  secret: { type: Type.STRING },
                  motive: { type: Type.STRING },
                  isCulprit: { type: Type.BOOLEAN },
                  suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  presetAnswers: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  'id',
                  'name',
                  'title',
                  'age',
                  'relationToVictim',
                  'alibi',
                  'demeanor',
                  'secret',
                  'motive',
                  'isCulprit',
                  'suggestedQuestions',
                  'presetAnswers',
                ],
              },
            },
            clues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  locationHint: { type: Type.STRING },
                  roundAvailable: { type: Type.INTEGER },
                  detail: { type: Type.STRING },
                  summary: { type: Type.STRING },
                },
                required: ['id', 'title', 'category', 'locationHint', 'roundAvailable', 'detail'],
              },
            },
            twists: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  round: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['round', 'title', 'description'],
              },
            },
          },
          required: [
            'title',
            'settingDescription',
            'victimName',
            'victimTitle',
            'timeOfDeath',
            'causeOfDeath',
            'openingSummary',
            'culpritId',
            'trueWeapon',
            'trueMotive',
            'fullSolution',
            'unresolvedDoubt',
            'candidateWeapons',
            'candidateMotives',
            'suspects',
            'clues',
            'twists',
          ],
        },
      },
    })
  );

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('لم يُرجع نموذج الذكاء الاصطناعي بيانات صالحة للقضية.');
  }

  let parsed: Record<string, any>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('أرجع نموذج الذكاء الاصطناعي بيانات غير صالحة للقضية.');
  }
  return normalizeAiCasePayload(parsed, settingKey);
}

const FALLBACK_WEAPONS = [
  'سم بطيء المفعول',
  'سلك معدني رفيع',
  'أداة ثقيلة من طاولة المكتب',
  'حقنة طبية مجهولة',
];

const FALLBACK_MOTIVES = [
  'الابتزاز وكشف فضيحة قديمة',
  'الاستيلاء على ثروة وميراث',
  'تصفية حساب وثأر قديم',
  'إخفاء عملية تزوير خطيرة',
];

/** Short board caption derived from a clue detail when the model omits one. */
function deriveClueSummary(detail: string): string {
  const firstSentence = detail.split(/[.!؟。\n]/)[0]?.trim() || detail.trim();
  const words = firstSentence.split(/\s+/).filter(Boolean);
  const short = words.slice(0, 8).join(' ');
  return short.length > 70 ? `${short.slice(0, 67)}…` : short;
}

export function normalizeAiCasePayload(
  parsed: Record<string, any>,
  settingKey: SettingKey
): CaseSecret {
  const suspects: SuspectSecret[] = (parsed.suspects || []).slice(0, 4).map((s: any, idx: number) => ({
    id: `suspect-${idx + 1}`,
    name: String(s.name || `مشتبه ${idx + 1}`),
    title: String(s.title || 'ضيف'),
    age: Number(s.age) || 35,
    relationToVictim: String(s.relationToVictim || 'معرفة سابقة'),
    alibi: String(s.alibi || 'يدّعي وجوده في غرفته'),
    demeanor: String(s.demeanor || 'حذر'),
    avatarVariant: idx % 5,
    suggestedQuestions:
      Array.isArray(s.suggestedQuestions) && s.suggestedQuestions.length >= 2
        ? s.suggestedQuestions.slice(0, 3).map(String)
        : [
            'أين كنت وقت وقوع الجريمة؟',
            'ما علاقتك الأخيرة بالضحية؟',
            'هل تخفي شيئاً عن فريق التحقيق؟',
          ],
    secret: String(s.secret || 'يخفي خلافاً شخصياً'),
    motive: String(s.motive || 'دافع غامض'),
    isCulprit: Boolean(s.isCulprit),
    presetAnswers:
      Array.isArray(s.presetAnswers) && s.presetAnswers.length >= 2
        ? s.presetAnswers.slice(0, 3).map(String)
        : [
            'كنت في مكاني ولم أتحرك لحظة.',
            'علاقتي بالضحية كانت معقدة لكنني لست قاتلاً.',
            'ابحثوا عن شخص آخر لديه مصلحة أكبر!',
          ],
  }));

  if (suspects.length < 4) {
    throw new Error('عدد المشتبه بهم في القضية المولّدة غير مكتمل.');
  }

  // Ensure exactly 1 culprit
  let culprit = suspects.find((s) => s.id === parsed.culpritId) || suspects.find((s) => s.isCulprit);
  if (!culprit) {
    culprit = suspects[0];
  }
  for (const s of suspects) {
    s.isCulprit = s.id === culprit.id;
  }

  const rawWeapons: string[] = Array.isArray(parsed.candidateWeapons)
    ? parsed.candidateWeapons.map(String).map((w: string) => w.trim()).filter(Boolean)
    : [];
  const trueWeapon = String(parsed.trueWeapon || rawWeapons[0] || FALLBACK_WEAPONS[0]).trim();
  const candidateWeapons = Array.from(
    new Set([trueWeapon, ...rawWeapons, ...FALLBACK_WEAPONS])
  ).slice(0, 4);

  const rawMotives: string[] = Array.isArray(parsed.candidateMotives)
    ? parsed.candidateMotives.map(String).map((m: string) => m.trim()).filter(Boolean)
    : [];
  const trueMotive = String(parsed.trueMotive || rawMotives[0] || FALLBACK_MOTIVES[0]).trim();
  const candidateMotives = Array.from(
    new Set([trueMotive, ...rawMotives, ...FALLBACK_MOTIVES])
  ).slice(0, 4);

  const validCategories = new Set(['scene', 'forensic', 'records']);
  const rawClues: ClueSecret[] = (parsed.clues || []).slice(0, 18).map((c: any, idx: number) => ({
    id: `clue-${idx + 1}`,
    title: String(c.title || `دليل رقم ${idx + 1}`),
    category: (validCategories.has(c.category) ? c.category : ['scene', 'forensic', 'records'][idx % 3]) as
      | 'scene'
      | 'forensic'
      | 'records',
    locationHint: String(c.locationHint || 'مسرح الجريمة'),
    roundAvailable: Math.min(6, Math.max(1, Number(c.roundAvailable) || (Math.floor(idx / 3) + 1))),
    detail: String(c.detail || 'تفاصيل جنائية مهمة.'),
    summary: String(c.summary || '').trim() || deriveClueSummary(String(c.detail || 'تفاصيل جنائية مهمة.')),
  }));

  // Ensure exact 3 clues per round (Rounds 1..6 = 18 clues total) even if model under-generated
  const innocent = suspects.find((s) => !s.isCulprit) || suspects[0];
  const roundBuckets: Record<number, ClueSecret[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const c of rawClues) {
    if (roundBuckets[c.roundAvailable].length < 3) {
      roundBuckets[c.roundAvailable].push(c);
    }
  }
  const clues: ClueSecret[] = [];
  let clueCounter = 1;
  for (let r = 1; r <= 6; r++) {
    while (roundBuckets[r].length < 3) {
      const slot = roundBuckets[r].length;
      const cats: Array<'scene' | 'forensic' | 'records'> = ['scene', 'forensic', 'records'];
      const extraDetail =
        r === 6
          ? `فحص تكميلي متأخر في الجولة ${r} يشير إلى تناقض بين رواية ${culprit.name} وحقائق الموقع مع بقاء أثر ثانٍ غامض.`
          : `خيط إضافي من الجولة ${r} يربط بين تحركات ${innocent.name} و${culprit.name} ويدفع باتجاه (${trueMotive}).`;
      roundBuckets[r].push({
        id: `clue-${clueCounter}`,
        title: `تحديث جنائي مكمل #${clueCounter}`,
        category: cats[(r + slot) % 3],
        locationHint: SETTING_PROMPTS[settingKey],
        roundAvailable: r,
        detail: extraDetail,
        summary: deriveClueSummary(extraDetail),
      });
      clueCounter++;
    }
    for (const item of roundBuckets[r]) {
      clues.push({
        ...item,
        id: `clue-${clues.length + 1}`,
        roundAvailable: r,
      });
    }
  }

  const rawTwists = Array.isArray(parsed.twists) ? parsed.twists : [];
  const defaultTwistCopy: Record<number, { title: string; description: string }> = {
    1: {
      title: 'صدمة البداية: مسرح جريمة معدّل',
      description: 'تظهر مؤشرات أولية على العبث بموقع الجريمة وتغيير توقيت الوفاة الظاهري.',
    },
    2: {
      title: 'انقلاب خطير: حجج غياب متناقضة',
      description: 'تكشف المراجعة الزمنية تلاعباً بساعات المكان يضرب مصداقية أكثر من مشتبه به.',
    },
    3: {
      title: 'زلزال في التحقيق: دوافع خفية للجميع',
      description: 'تظهر وثائق ابتزاز متبادلة تشير إلى أن الضحية كان يهدد عدة أشخاص في الليلة نفسها.',
    },
    4: {
      title: 'تويست عنيف: دليل مزروع لتوريط بريء',
      description: 'يثبت الفحص المجهري أن أحد الأدلة السابقة زُرع عمداً بعد الوفاة لتضليل الفريق.',
    },
    5: {
      title: 'انقلاب جذري: بصمتان في الغرفة المغلقة',
      description: 'تظهر آثار شخصين في مسرح الجريمة في اللحظات الأخيرة، مما يقلب الشكوك رأساً على عقب.',
    },
    6: {
      title: 'الشك القاتل: الحلقة المفقودة حتى النهاية',
      description: 'انقطاع الدقائق الحاسمة واختفاء جزء من الدليل يتركان احتمال شريك خفي دون يقين كامل 100%.',
    },
  };

  const twists: TwistEvent[] = [1, 2, 3, 4, 5, 6].map((roundNum) => {
    const found = rawTwists.find((t: any) => Number(t?.round) === roundNum) || rawTwists[roundNum - 1];
    return {
      round: roundNum,
      title: String(found?.title || defaultTwistCopy[roundNum].title),
      description: String(found?.description || defaultTwistCopy[roundNum].description),
    };
  });

  const fallbackSolution = `ترجّح القرائن أن ${culprit.name} (${culprit.title}) ارتكب الجريمة مستخدماً (${trueWeapon}) بدافع (${trueMotive}) رغم محاولة التضليل.`;

  return repairCaseFairness({
    caseNumber: `CASE-${Math.floor(1000 + Math.random() * 9000)}`,
    title: String(parsed.title || 'جريمة منتصف الليل'),
    settingKey,
    settingDescription: String(parsed.settingDescription || SETTING_PROMPTS[settingKey]),
    victimName: String(parsed.victimName || 'الضحية'),
    victimTitle: String(parsed.victimTitle || 'شخصية مرموقة'),
    timeOfDeath: String(parsed.timeOfDeath || '11:30 مساءً'),
    causeOfDeath: String(parsed.causeOfDeath || 'تسمم غامض'),
    openingSummary: String(parsed.openingSummary || 'انكشفت جريمة غامضة في منتصف الليل.'),
    suspects,
    clues,
    candidateWeapons,
    candidateMotives,
    twists,
    culpritId: culprit.id,
    trueWeapon,
    trueMotive,
    fullSolution: String(parsed.fullSolution || fallbackSolution),
    unresolvedDoubt: String(
      parsed.unresolvedDoubt ||
        'رغم ترجيح الأدلة لهوية الجاني، بقيت الدقائق الأخيرة وبصمة غير مكتملة دون تفسير قاطع، ما يترك الباب مفتوحاً لاحتمال وجود شريك خفي.'
    ),
  });
}

/**
 * Runs an AI suspect reply and falls back to the procedural answer on any
 * failure, so interrogations never dead-end on an AI outage.
 */
export async function suspectReplyWithFallback(
  aiReply: () => Promise<string>,
  proceduralReply: () => string
): Promise<string> {
  try {
    const text = await aiReply();
    return text.trim() || proceduralReply();
  } catch {
    return proceduralReply();
  }
}

export async function generateSuspectReply(params: {
  caseData: CaseSecret;
  suspect: SuspectSecret;
  question: string;
  presetIndex?: number;
  engine?: CaseEngine;
  round?: number;
}): Promise<string> {
  const ai = params.engine === 'fast' ? null : getAiClient();
  if (!ai) {
    return answerProceduralInterrogation(
      params.suspect,
      params.question,
      params.presetIndex
    );
  }

  // If a preset question was picked and has a crisp prepared answer, return it quickly
  if (
    typeof params.presetIndex === 'number' &&
    params.presetIndex >= 0 &&
    params.presetIndex < params.suspect.presetAnswers.length
  ) {
    return params.suspect.presetAnswers[params.presetIndex];
  }

  const currentRound = params.round ?? 6;
  const revealedTwists = params.caseData.twists
    .filter((t) => t.round <= currentRound)
    .map((t) => `- جولة ${t.round}: ${t.title} — ${t.description}`)
    .join('\n');

  const systemInstruction = `أنت تتقمص شخصية مشتبه به في لعبة تحقيق جريمة قتل باللغة العربية.
بيانات شخصيتك:
- الاسم: ${params.suspect.name} (${params.suspect.title})
- الطباع: ${params.suspect.demeanor}
- علاقتك بالضحية (${params.caseData.victimName}): ${params.suspect.relationToVictim}
- حجة غيابك المعلنة: ${params.suspect.alibi}
- سرك الخفي: ${params.suspect.secret}
- هل أنت القاتل الحقيقي؟ ${params.suspect.isCulprit ? 'نعم، أنت القاتل الحقيقي وتنكر تماماً لكن قد تظهر عليك هفوات أو توتر.' : 'لا، أنت بريء من القتل، لكنك تخشى انكشاف سرك الثانوي.'}
${revealedTwists ? `\nالتطورات والانقلابات التي انكشفت حتى الجولة ${currentRound}:\n${revealedTwists}` : ''}

أجب على سؤال المحقق في 2 إلى 3 جمل عربية طبيعية ومشوقة في صلب الشخصية، وتفاعل مع التطورات المنكشفة إذا سألك عنها مع الحفاظ على الغموض، ولا تعترف بالقتل مباشرة أبداً.`;

  return suspectReplyWithFallback(
    async () => {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `سؤال المحقق: ${params.question}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction,
          },
        })
      );
      return response.text?.trim() ?? '';
    },
    () => answerProceduralInterrogation(params.suspect, params.question, params.presetIndex)
  );
}
