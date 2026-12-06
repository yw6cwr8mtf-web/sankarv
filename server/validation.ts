import type { CaseEngine, CaseTheme, ClientEvent, GameDifficulty } from '../src/shared/types';
import { normalizeRoomCode, sanitizePlayerName } from '../src/game/rules';

/**
 * Runtime schema validation for every client WebSocket event. Malformed
 * messages produce Arabic error replies and never reach game logic, so a
 * single bad payload cannot crash the server or corrupt a room.
 */

export type ValidationResult =
  | { ok: true; event: ClientEvent }
  | { ok: false; error: string };

const THEMES: CaseTheme[] = ['random', 'manor', 'train', 'yacht', 'museum', 'hotel', 'observatory'];
const ENGINES: CaseEngine[] = ['ai', 'fast'];
const DIFFICULTIES: GameDifficulty[] = ['relaxed', 'classic', 'hard'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function reqString(
  obj: Record<string, unknown>,
  field: string,
  maxLength: number,
  label: string
): string | null {
  const value = obj[field];
  if (typeof value !== 'string') return null;
  if (value.length > maxLength) return null;
  if (value.trim().length === 0) return null;
  void label;
  return value;
}

export function validateClientEvent(raw: unknown): ValidationResult {
  if (!isRecord(raw)) {
    return { ok: false, error: 'رسالة غير صالحة: يجب أن تكون الرسالة كائنًا نصيًا منظمًا.' };
  }
  const type = raw.type;
  if (typeof type !== 'string') {
    return { ok: false, error: 'رسالة غير صالحة: نوع الرسالة مفقود.' };
  }

  switch (type) {
    case 'room:create': {
      const playerName = reqString(raw, 'playerName', 64, 'الاسم');
      if (playerName === null || sanitizePlayerName(playerName).length < 2) {
        return { ok: false, error: 'يرجى إدخال اسم محقق صالح (حرفان على الأقل).' };
      }
      let theme: CaseTheme | undefined;
      if (raw.theme !== undefined) {
        if (typeof raw.theme !== 'string' || !THEMES.includes(raw.theme as CaseTheme)) {
          return { ok: false, error: 'موضوع القضية المحدد غير صالح.' };
        }
        theme = raw.theme as CaseTheme;
      }
      return { ok: true, event: { type, playerName, theme } };
    }
    case 'room:join': {
      const playerName = reqString(raw, 'playerName', 64, 'الاسم');
      const roomCodeRaw = reqString(raw, 'roomCode', 16, 'رمز الغرفة');
      if (playerName === null || sanitizePlayerName(playerName).length < 2) {
        return { ok: false, error: 'يرجى إدخال اسم محقق صالح (حرفان على الأقل).' };
      }
      if (roomCodeRaw === null) {
        return { ok: false, error: 'يرجى إدخال رمز الغرفة.' };
      }
      const roomCode = normalizeRoomCode(roomCodeRaw);
      if (roomCode.length !== 6) {
        return { ok: false, error: 'رمز الغرفة غير صالح. تأكد من الرمز وحاول مجدداً.' };
      }
      return { ok: true, event: { type, roomCode, playerName } };
    }
    case 'room:reconnect': {
      const roomCodeRaw = reqString(raw, 'roomCode', 16, 'رمز الغرفة');
      const playerId = reqString(raw, 'playerId', 64, 'المعرف');
      const reconnectToken = reqString(raw, 'reconnectToken', 128, 'رمز إعادة الاتصال');
      if (roomCodeRaw === null || playerId === null || reconnectToken === null) {
        return { ok: false, error: 'تعذر استعادة جلستك السابقة. انضم إلى الغرفة من جديد.' };
      }
      const roomCode = normalizeRoomCode(roomCodeRaw);
      if (roomCode.length !== 6) {
        return { ok: false, error: 'تعذر استعادة جلستك السابقة. انضم إلى الغرفة من جديد.' };
      }
      return { ok: true, event: { type, roomCode, playerId, reconnectToken } };
    }
    case 'room:set_theme': {
      if (typeof raw.theme !== 'string' || !THEMES.includes(raw.theme as CaseTheme)) {
        return { ok: false, error: 'موضوع القضية المحدد غير صالح.' };
      }
      return { ok: true, event: { type, theme: raw.theme as CaseTheme } };
    }
    case 'room:set_engine': {
      if (typeof raw.engine !== 'string' || !ENGINES.includes(raw.engine as CaseEngine)) {
        return { ok: false, error: 'محرك القضايا المحدد غير صالح.' };
      }
      return { ok: true, event: { type, engine: raw.engine as CaseEngine } };
    }
    case 'room:set_difficulty': {
      if (typeof raw.difficulty !== 'string' || !DIFFICULTIES.includes(raw.difficulty as GameDifficulty)) {
        return { ok: false, error: 'مستوى الصعوبة المحدد غير صالح.' };
      }
      return { ok: true, event: { type, difficulty: raw.difficulty as GameDifficulty } };
    }
    case 'room:set_bots': {
      if (typeof raw.enabled !== 'boolean') {
        return { ok: false, error: 'إعداد المحققين الآليين غير صالح.' };
      }
      return { ok: true, event: { type, enabled: raw.enabled } };
    }
    case 'clue:inspect':
    case 'clue:share': {
      const clueId = reqString(raw, 'clueId', 32, 'الدليل');
      if (clueId === null) return { ok: false, error: 'الدليل المحدد غير صالح.' };
      return { ok: true, event: { type, clueId } };
    }
    case 'suspect:interrogate': {
      const suspectId = reqString(raw, 'suspectId', 32, 'المشتبه به');
      const question = reqString(raw, 'question', 300, 'السؤال');
      if (suspectId === null) return { ok: false, error: 'المشتبه به المحدد غير صالح.' };
      if (question === null) return { ok: false, error: 'يرجى كتابة سؤال صالح للاستجواب.' };
      let presetIndex: number | undefined;
      if (raw.presetIndex !== undefined) {
        if (
          typeof raw.presetIndex !== 'number' ||
          !Number.isInteger(raw.presetIndex) ||
          raw.presetIndex < 0 ||
          raw.presetIndex > 10
        ) {
          return { ok: false, error: 'السؤال الجاهز المحدد غير صالح.' };
        }
        presetIndex = raw.presetIndex;
      }
      return { ok: true, event: { type, suspectId, question, presetIndex } };
    }
    case 'interrogation:share': {
      const entryId = reqString(raw, 'entryId', 64, 'الاستجواب');
      if (entryId === null) return { ok: false, error: 'الاستجواب المحدد غير صالح.' };
      return { ok: true, event: { type, entryId } };
    }
    case 'chat:send': {
      const text = reqString(raw, 'text', 1000, 'الرسالة');
      if (text === null) return { ok: false, error: 'يرجى كتابة رسالة صالحة.' };
      return { ok: true, event: { type, text } };
    }
    case 'game:accuse': {
      const culpritId = reqString(raw, 'culpritId', 32, 'القاتل');
      const weapon = reqString(raw, 'weapon', 120, 'الأداة');
      const motive = reqString(raw, 'motive', 120, 'الدافع');
      if (culpritId === null || weapon === null || motive === null) {
        return { ok: false, error: 'يرجى استكمال الاتهام: القاتل والأداة والدافع.' };
      }
      return { ok: true, event: { type, culpritId, weapon, motive } };
    }
    case 'game:start':
    case 'game:ready_investigate':
    case 'round:ready_advance':
    case 'game:force_advance':
    case 'game:extend_time':
    case 'game:play_again':
    case 'game:retry_ai_generation':
    case 'game:approve_fast_search':
      return { ok: true, event: { type } };
    default:
      return { ok: false, error: 'رسالة غير معروفة. حدّث الصفحة وحاول مجدداً.' };
  }
}
