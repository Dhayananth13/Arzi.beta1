import {
  CaseState,
  DOC_TYPE_LABELS,
  DocType,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSource,
} from '../types';
import { formatDurationMmSs } from './effortTracker';

export const FEEDBACK_STORAGE_KEY = 'arzi_feedback_log_v1';

export interface FeedbackEntry {
  id: string;
  createdAt: string;
  feedback: string;
  petitionType: DocType;
  language: LanguageCode;
  timeTakenSeconds: number;
  voiceTurns: number;
  saralMode: boolean;
  letterSource: LetterSource;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isSensitivePiiFieldLabel(label: string): boolean {
  return /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम)$|id|number|card|ref|ppo|khata|khasra|survey|patta|mobile|phone|account|aadhaar/i.test(
    label.trim()
  );
}

/**
 * Normalizes feedback to a single line and strips any accidental names, ID numbers,
 * phone/account numbers, or letter excerpts so PII never enters the feedback log.
 */
export function sanitizeFeedbackSentence(
  rawText: string,
  caseState?: Pick<CaseState, 'fields' | 'letter'> | null
): string {
  let cleaned = rawText.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!cleaned) return '';

  // 1. Strip any sensitive Name or ID/reference field values from the active case
  if (caseState?.fields) {
    for (const field of caseState.fields) {
      if (!isSensitivePiiFieldLabel(field.label)) continue;
      const val = field.value?.trim();
      if (!val || val.length < 3 || /^\[.*\]$/.test(val)) continue;
      const re = new RegExp(`\\b${escapeRegExp(val)}\\b`, 'gi');
      cleaned = cleaned.replace(re, '[redacted]');
    }
  }

  // 2. Strip Aadhaar-like 12-digit numbers, long numeric IDs (6+ digits), and structured gov IDs
  cleaned = cleaned
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[redacted-id]')
    .replace(/\b[A-Z]{2,5}[-/][A-Z0-9]{2,6}(?:[-/][A-Z0-9]{2,8})?\b/g, '[redacted-id]')
    .replace(/\b\d{6,16}\b/g, '[redacted-id]');

  // 3. Ensure full letter excerpts are never saved into feedback
  if (
    caseState?.letter &&
    caseState.letter.trim().length > 40 &&
    cleaned.includes(caseState.letter.trim().slice(0, 40))
  ) {
    cleaned = cleaned
      .replace(caseState.letter.trim(), '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  // Clamp to a concise single-line comment
  return cleaned.slice(0, 280).trim();
}

export function isAllGoodFeedback(text: string): boolean {
  const clean = text
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[.!?।,]+$/g, '');
  if (!clean) return false;
  return /^(?:all\s+good|all\s+is\s+good|it\s+was\s+easy|very\s+easy|easy|no\s+problem|nothing\s+hard|सब\s+ठीक(?:\s+है)?|सब\s+बढ़िया|आसान\s+था|sab\s+(?:theek|thik|badiya|badhiya)|aasan\s+tha|எல்லாம்\s+சரி|সব\s+ঠিক|అంతా\s+బాగుంది|सगळे\s+ठीक|ಎಲ್ಲಾ\s+ಸರಿ|ಎಲ್ಲ\s+ಸರಿ|എല്ലാം\s+ശരിയാണ്|બધું\s+બરાબર|ਸਭ\s+ਠੀਕ|ସବୁ\s+ଠିକ୍|সকলো\s+ভালে|سب\s+ٹھیک)$/i.test(
    clean
  );
}

export function buildFeedbackPrompt(lang: LanguageCode): string {
  const byLang: Record<LanguageCode, string> = {
    en: "Was this easy? Tell me in one line what was hard, or say 'all good'.",
    hi: "क्या यह आसान था? एक लाइन में बताइए क्या मुश्किल लगा, या 'सब ठीक' बोलिए।",
    ta: "இது எளிதாக இருந்ததா? எது கடினமாக இருந்தது என்று ஒரு வரியில் சொல்லுங்கள், அல்லது 'எல்லாம் சரி' என்று சொல்லுங்கள்.",
    bn: "এটা কি সহজ ছিল? কী কঠিন মনে হয়েছে এক লাইনে বলুন, অথবা 'সব ঠিক' বলুন।",
    te: "ఇది సులభంగా ఉందా? ఏది కష్టంగా అనిపించిందో ఒక్క మాటలో చెప్పండి, లేదా 'అంతా బాగుంది' అని చెప్పండి.",
    mr: "हे सोपे होते का? काय कठीण वाटले ते एका ओळीत सांगा, किंवा 'सगळे ठीक' म्हणा.",
    kn: "ಇದು ಸುಲಭವಾಗಿತ್ತೇ? ಏನು ಕಷ್ಟವಾಯಿತು ಎಂದು ಒಂದು ಸಾಲಿನಲ್ಲಿ ಹೇಳಿ, ಅಥವಾ 'ಎಲ್ಲಾ ಸರಿ' ಎಂದು ಹೇಳಿ.",
    ml: "ഇത് എളുപ്പമായിരുന്നോ? എന്താണ് ബുദ്ധിമുട്ടായി തോന്നിയത് എന്ന് ഒറ്റ വരിയിൽ പറയൂ, അല്ലെങ്കിൽ 'എല്ലാം ശരിയാണ്' എന്ന് പറയൂ.",
    gu: "શું આ સરળ હતું? શું મુશ્કેલ લાગ્યું તે એક લીટીમાં કહો, અથવા 'બધું બરાબર' કહો.",
    pa: "ਕੀ ਇਹ ਆਸਾਨ ਸੀ? ਇੱਕ ਲਾਈਨ ਵਿੱਚ ਦੱਸੋ ਕਿ ਕੀ ਔਖਾ ਲੱਗਿਆ, ਜਾਂ 'ਸਭ ਠੀਕ' ਕਹੋ।",
    or: "ଏହା ସହଜ ଥିଲା କି? କ’ଣ କଷ୍ଟ ଲାଗିଲା ଗୋଟିଏ ଧାଡ଼ିରେ କୁହନ୍ତୁ, କିମ୍ବା 'ସବୁ ଠିକ୍' କୁହନ୍ତୁ।",
    as: "এইটো সহজ আছিলনে? কি কঠিন লাগিল এটা শাৰীত কওক, নতুবা 'সকলো ভালে' কওক।",
    ur: "کیا یہ آسان تھا؟ ایک جملے میں بتائیں کیا مشکل لگا، یا 'سب ٹھیک' کہیں۔",
  };
  return byLang[lang] || byLang.en;
}

export function buildFeedbackThankYou(
  lang: LanguageCode,
  allGood: boolean
): string {
  if (allGood) {
    const byLang: Record<LanguageCode, string> = {
      en: 'Glad it was easy! Your feedback has been saved.',
      hi: 'यह सुनकर अच्छा लगा! आपकी बात दर्ज कर ली गई है।',
      ta: 'நல்லது! உங்கள் கருத்து பதிவு செய்யப்பட்டது.',
      bn: 'শুনে ভালো লাগল! আপনার মতামত সংরক্ষণ করা হয়েছে।',
      te: 'సంతోషం! మీ అభిప్రాయం సేవ్ చేయబడింది.',
      mr: 'हे ऐकून आनंद झाला! तुमचा अभिप्राय जतन केला आहे.',
      kn: 'ಇದು ಸುಲಭವಾಗಿತ್ತು ಎಂದು ಕೇಳಿ ಸಂತೋಷವಾಯಿತು! ನಿಮ್ಮ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಉಳಿಸಲಾಗಿದೆ.',
      ml: 'സന്തോഷം! നിങ്ങളുടെ അഭിപ്രായം രേഖപ്പെടുത്തിയിട്ടുണ്ട്.',
      gu: 'સાંભળીને આનંદ થયો! તમારો પ્રતિભાવ સાચવી લેવામાં આવ્યો છે.',
      pa: 'ਸੁਣ ਕੇ ਚੰਗਾ ਲੱਗਿਆ! ਤੁਹਾਡੀ ਰਾਏ ਦਰਜ ਕਰ ਲਈ ਗਈ ਹੈ।',
      or: 'ଶୁଣି ଖୁସି ଲାଗିଲା! ଆପଣଙ୍କ ମତାମତ ସଂରକ୍ଷିତ ହୋଇଛି।',
      as: 'শুনি ভাল লাগিল! আপোনাৰ মতামত সংৰক্ষণ কৰা হৈছে।',
      ur: 'یہ جان کر خوشی ہوئی! آپ کی رائے محفوظ کر لی گئی ہے۔',
    };
    return byLang[lang] || byLang.en;
  }

  const byLang: Record<LanguageCode, string> = {
    en: 'Thank you for telling us — we saved your feedback to improve Arzi.',
    hi: 'बताने के लिए धन्यवाद — हमने इसे बेहतर बनाने के लिए दर्ज कर लिया है।',
    ta: 'சொன்னதற்கு நன்றி — இதை மேம்படுத்த உங்கள் கருத்து பதிவு செய்யப்பட்டது.',
    bn: 'জানানোর জন্য ধন্যবাদ — আমরা আপনার মতামত সংরক্ষণ করেছি।',
    te: 'చెప్పినందుకు ధన్యవాదాలు — మీ అభిప్రాయాన్ని సేవ్ చేశాము.',
    mr: 'सांगितल्याबद्दल धन्यवाद — आम्ही तुमचा अभिप्राय नोंदवला आहे.',
    kn: 'ತಿಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು — ಅರ್ಜಿಯನ್ನು ಸುಧಾರಿಸಲು ನಿಮ್ಮ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಉಳಿಸಿದ್ದೇವೆ.',
    ml: 'അറിയിച്ചതിന് നന്ദി — മെച്ചപ്പെടുത്താനായി നിങ്ങളുടെ അഭിപ്രായം ഞങ്ങൾ രേഖപ്പെടുത്തിയിട്ടുണ്ട്.',
    gu: 'જણાવવા બદલ આભાર — અરજીને વધુ સારી બનાવવા અમે તમારો પ્રતિભાવ સાચવ્યો છે.',
    pa: 'ਦੱਸਣ ਲਈ ਧੰਨਵਾਦ — ਅਸੀਂ ਇਸ ਨੂੰ ਬਿਹਤਰ ਬਣਾਉਣ ਲਈ ਤੁਹਾਡੀ ਰਾਏ ਦਰਜ ਕਰ ਲਈ ਹੈ।',
    or: 'ଜଣାଇଥିବାରୁ ଧন্যବାଦ — ଉନ୍ନତି ପାଇଁ ଆମେ ଆପଣଙ୍କ ମତାମତ ସଂରକ୍ଷଣ କରିଛୁ।',
    as: 'জনোৱাৰ বাবে ধন্যবাদ — আমি আপোনাৰ মতামত সংৰক্ষণ কৰিছোঁ।',
    ur: 'بتانے کا شکریہ — بہتری کے لیے ہم نے آپ کی رائے محفوظ کر لی ہے۔',
  };
  return byLang[lang] || byLang.en;
}

function normalizeStoredEntry(raw: unknown): FeedbackEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.feedback !== 'string' || !obj.feedback.trim()) return null;

  const langCandidate =
    typeof obj.language === 'string' &&
    LANGUAGE_OPTIONS_BY_CODE.has(obj.language as LanguageCode)
      ? (obj.language as LanguageCode)
      : 'hi';

  const petitionCandidate =
    typeof obj.petitionType === 'string' && obj.petitionType in DOC_TYPE_LABELS
      ? (obj.petitionType as DocType)
      : 'public_grievance';

  const createdAt =
    typeof obj.createdAt === 'string' && !Number.isNaN(Date.parse(obj.createdAt))
      ? obj.createdAt
      : new Date().toISOString();

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id
        : `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt,
    feedback: obj.feedback.trim(),
    petitionType: petitionCandidate,
    language: langCandidate,
    timeTakenSeconds:
      typeof obj.timeTakenSeconds === 'number' &&
      Number.isFinite(obj.timeTakenSeconds) &&
      obj.timeTakenSeconds >= 0
        ? Math.round(obj.timeTakenSeconds)
        : 0,
    voiceTurns:
      typeof obj.voiceTurns === 'number' &&
      Number.isFinite(obj.voiceTurns) &&
      obj.voiceTurns >= 0
        ? Math.round(obj.voiceTurns)
        : 0,
    saralMode: Boolean(obj.saralMode),
    letterSource: obj.letterSource === 'ai' ? 'ai' : 'template',
  };
}

export function loadFeedbackEntries(): FeedbackEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeStoredEntry)
      .filter((item): item is FeedbackEntry => Boolean(item))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  } catch {
    return [];
  }
}

export function saveFeedbackEntries(entries: FeedbackEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or restricted browser contexts
  }
}

export function createFeedbackEntry(params: {
  rawFeedback: string;
  caseState: CaseState;
  language: LanguageCode;
  timeTakenSeconds: number;
  voiceTurns: number;
  saralMode: boolean;
}): FeedbackEntry | null {
  const sanitized = sanitizeFeedbackSentence(
    params.rawFeedback,
    params.caseState
  );
  if (!sanitized) return null;

  return {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    feedback: sanitized,
    petitionType: params.caseState.doc_type,
    language: params.language,
    timeTakenSeconds: Math.max(0, Math.round(params.timeTakenSeconds)),
    voiceTurns: Math.max(0, Math.round(params.voiceTurns)),
    saralMode: Boolean(params.saralMode),
    letterSource: params.caseState.letterSource === 'ai' ? 'ai' : 'template',
  };
}

export function appendFeedbackEntry(entry: FeedbackEntry): FeedbackEntry[] {
  const existing = loadFeedbackEntries();
  const next = [entry, ...existing].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  saveFeedbackEntries(next);
  return next;
}

function escapeCsvCell(rawValue: string | number | boolean): string {
  let str = String(rawValue);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatFeedbackCsv(entries: FeedbackEntry[]): string {
  const header = [
    'Timestamp',
    'Feedback',
    'Petition Type',
    'Language',
    'Time Taken (s)',
    'Time Taken',
    'Voice Turns',
    'Saral Mode',
    'Letter Source',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = entries.map((entry) =>
    [
      entry.createdAt,
      entry.feedback,
      entry.petitionType,
      entry.language,
      entry.timeTakenSeconds,
      formatDurationMmSs(entry.timeTakenSeconds * 1000),
      entry.voiceTurns,
      entry.saralMode ? 'on' : 'off',
      entry.letterSource,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function isFeedbackHash(hash?: string): boolean {
  const value =
    typeof hash === 'string'
      ? hash
      : typeof window !== 'undefined'
        ? window.location.hash
        : '';
  return value.trim().toLowerCase().startsWith('#feedback');
}
