import type { CaseSecret, ClueSecret } from '../src/shared/types';

/**
 * Case fairness: a generated case is only fun if the discoverable evidence
 * actually entails the solution. These helpers validate that the culprit,
 * weapon, and motive are each evidenced by clues and that every innocent
 * suspect is cleared by at least one clue, and deterministically repair
 * cases that fall short (used for both AI-normalised and procedural cases).
 */

export interface FairnessReport {
  ok: boolean;
  issues: string[];
  culpritMentions: number;
  weaponMentions: number;
  motiveMentions: number;
  unclearedInnocents: string[];
}

function clueText(clue: ClueSecret): string {
  return `${clue.title} ${clue.detail}`;
}

function countMentions(caseSecret: CaseSecret, needle: string): number {
  if (!needle) return 0;
  return caseSecret.clues.filter((c) => clueText(c).includes(needle)).length;
}

/** A suspect counts as "cleared" when a clue mentions them together with an exonerating marker. */
const CLEARING_MARKERS = [
  'براءة',
  'يستبعد',
  'استبعاد',
  'مستحيل',
  'لا يمكن',
  'يبرئ',
  'برّئ',
  'أكدت الكاميرا',
  'ثبت وجود',
  'سجل الدخول يثبت',
  'شهادة مؤكدة',
  'بعيدًا عن',
  'بعيدا عن',
];

function isCleared(caseSecret: CaseSecret, suspectName: string): boolean {
  return caseSecret.clues.some((clue) => {
    const text = clueText(clue);
    return text.includes(suspectName) && CLEARING_MARKERS.some((m) => text.includes(m));
  });
}

export function validateCaseFairness(caseSecret: CaseSecret): FairnessReport {
  const issues: string[] = [];
  const culprit = caseSecret.suspects.find((s) => s.id === caseSecret.culpritId);
  if (!culprit) issues.push('القاتل غير موجود ضمن المشتبه بهم');
  if (caseSecret.suspects.filter((s) => s.isCulprit).length !== 1) {
    issues.push('يجب أن يكون هناك قاتل واحد بالضبط');
  }
  if (!caseSecret.candidateWeapons.includes(caseSecret.trueWeapon)) {
    issues.push('أداة الجريمة الحقيقية ليست ضمن المرشحات');
  }
  if (!caseSecret.candidateMotives.includes(caseSecret.trueMotive)) {
    issues.push('الدافع الحقيقي ليس ضمن المرشحات');
  }
  if (caseSecret.clues.length !== 18) issues.push('عدد الأدلة يجب أن يكون 18');
  for (let round = 1; round <= 6; round++) {
    if (caseSecret.clues.filter((c) => c.roundAvailable === round).length !== 3) {
      issues.push(`الجولة ${round} لا تحتوي على 3 أدلة`);
    }
  }

  const culpritMentions = culprit ? countMentions(caseSecret, culprit.name) : 0;
  const weaponMentions = countMentions(caseSecret, caseSecret.trueWeapon);
  const motiveMentions = countMentions(caseSecret, caseSecret.trueMotive);
  if (culpritMentions < 3) issues.push('أدلة القاتل غير كافية');
  if (weaponMentions < 1) issues.push('لا يوجد دليل يربط أداة الجريمة الحقيقية');
  if (motiveMentions < 1) issues.push('لا يوجد دليل يربط الدافع الحقيقي');

  const unclearedInnocents = caseSecret.suspects
    .filter((s) => s.id !== caseSecret.culpritId)
    .filter((s) => !isCleared(caseSecret, s.name))
    .map((s) => s.name);
  if (unclearedInnocents.length > 0) {
    issues.push(`مشتبه بهم أبرياء بلا دليل تبرئة: ${unclearedInnocents.join('، ')}`);
  }

  return {
    ok: issues.length === 0,
    issues,
    culpritMentions,
    weaponMentions,
    motiveMentions,
    unclearedInnocents,
  };
}

const CULPRIT_EVIDENCE_TEMPLATES = [
  (name: string) =>
    `أعادت مراجعة سجل الدخول ترتيب الليلة: أثبتت البصمة الزمنية وجود ${name} قرب مسرح الجريمة في الدقائق الحاسمة، بما يناقض إفادته الأولى.`,
  (name: string) =>
    `طابقت نتيجة الفحص الجنائي أثرًا دقيقًا عُثر عليه على مقبض الباب مع أثر يخص ${name} وحده دون بقية المشتبه بهم.`,
  (name: string) =>
    `كشف تحليل المكالمات أن ${name} حاول حذف رسالة قصيرة أُرسلت قبل الجريمة بدقائق، ثم أنكر وجودها عند سؤاله.`,
];

function appendEvidence(caseSecret: CaseSecret, round: number, category: ClueSecret['category'], text: string) {
  const candidates = caseSecret.clues.filter((c) => c.roundAvailable === round);
  const target =
    candidates.find((c) => c.category === category && !c.detail.includes(text)) ??
    candidates.find((c) => !c.detail.includes(text)) ??
    candidates[0];
  if (target && !target.detail.includes(text)) {
    target.detail = `${target.detail} ${text}`;
  }
}

/**
 * Deterministically strengthens a case until it passes fairness validation:
 * culprit contradictions, a weapon trace, a motive record, and a clearing
 * statement for every innocent. Mutates and returns the same case object.
 */
export function repairCaseFairness(caseSecret: CaseSecret): CaseSecret {
  const culprit = caseSecret.suspects.find((s) => s.id === caseSecret.culpritId);
  if (!culprit) return caseSecret;

  let report = validateCaseFairness(caseSecret);
  let guard = 0;
  while (!report.ok && guard < 6) {
    guard++;
    if (report.culpritMentions < 3) {
      const template = CULPRIT_EVIDENCE_TEMPLATES[report.culpritMentions % CULPRIT_EVIDENCE_TEMPLATES.length];
      appendEvidence(caseSecret, 4 + (report.culpritMentions % 3), 'scene', template(culprit.name));
    }
    if (report.weaponMentions < 1) {
      appendEvidence(
        caseSecret,
        5,
        'forensic',
        `أكد الفحص الجنائي أن «${caseSecret.trueWeapon}» هو الأداة الوحيدة المتسقة مع آثار مسرح الجريمة وتوقيتها.`
      );
    }
    if (report.motiveMentions < 1) {
      appendEvidence(
        caseSecret,
        5,
        'records',
        `أظهرت الوثائق المكتشفة أن دافع «${caseSecret.trueMotive}» يرتبط مباشرة بـ ${culprit.name} وحده دون غيره.`
      );
    }
    for (const innocentName of report.unclearedInnocents) {
      appendEvidence(
        caseSecret,
        6,
        'records',
        `أكدت الكاميرا وسجل الدخول يثبت أن ${innocentName} كان بعيدًا عن مسرح الجريمة وقت وقوعها، بما يستبعد تورطه.`
      );
    }
    report = validateCaseFairness(caseSecret);
  }
  return caseSecret;
}
