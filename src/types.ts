export type DocType =
  | 'rti_application'
  | 'public_grievance'
  | 'pension_complaint'
  | 'ration_card_request'
  | 'land_record_correction'
  | 'police_complaint'
  | 'consumer_complaint'
  | 'bank_complaint'
  | 'scholarship_appeal'
  | 'wage_complaint'
  | 'health_service_complaint'
  | 'other_application';

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  rti_application: 'RTI Application',
  public_grievance: 'Public Grievance',
  pension_complaint: 'Pension Complaint',
  ration_card_request: 'Ration Card Request',
  land_record_correction: 'Land Record Correction',
  police_complaint: 'Police Complaint',
  consumer_complaint: 'Consumer Complaint',
  bank_complaint: 'Bank Complaint',
  scholarship_appeal: 'Scholarship Appeal',
  wage_complaint: 'Wage Complaint',
  health_service_complaint: 'Health Service Complaint',
  other_application: 'Civic Application',
};

export type LanguageCode =
  | 'hi'
  | 'en'
  | 'ta'
  | 'bn'
  | 'te'
  | 'mr'
  | 'kn'
  | 'ml'
  | 'gu'
  | 'pa'
  | 'or'
  | 'as'
  | 'ur';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  rtl?: boolean;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', bcp47: 'gu-IN' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', bcp47: 'or-IN' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', bcp47: 'as-IN' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-IN', rtl: true },
];

export const PRIMARY_LANGUAGE_CODES: LanguageCode[] = [
  'hi',
  'en',
  'ta',
  'kn',
  'te',
  'bn',
];

export const GEMINI_ONLY_SPEECH_LANGUAGES: ReadonlySet<LanguageCode> = new Set([
  'or',
  'as',
  'ur',
]);

export const LANGUAGE_OPTIONS_BY_CODE: ReadonlyMap<LanguageCode, LanguageOption> =
  new Map(LANGUAGE_OPTIONS.map((option) => [option.code, option]));

const ARABIC_URDU_SCRIPT_REGEX =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function isUrduLanguage(codeOrTag?: string | null): boolean {
  if (!codeOrTag) return false;
  return codeOrTag.trim().toLowerCase().split(/[-_]/)[0] === 'ur';
}

export function isRtlText(text?: string | null, langHint?: string | null): boolean {
  if (text && ARABIC_URDU_SCRIPT_REGEX.test(text)) return true;
  if ((!text || !text.trim()) && isUrduLanguage(langHint)) return true;
  if (text && isUrduLanguage(langHint) && !/[\u0900-\u0DFF]/.test(text) && !/[A-Za-z]/.test(text)) {
    return true;
  }
  return false;
}

export interface CaseField {
  label: string;
  value: string;
}

export type LetterSource = 'ai' | 'template';

export interface CaseState {
  doc_type: DocType;
  authority: string;
  fields: CaseField[];
  missing: string[];
  ready: boolean;
  letter: string;
  summary_spoken: string;
  reply_language: string;
  letterSource?: LetterSource;
  officeReason?: string;
}

export interface DemoSegment {
  text: string;
  isFiller?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language?: string;
  isEditNote?: boolean;
  hiddenInChat?: boolean;
  isOptimistic?: boolean;
  status?: 'sending' | 'sent' | 'error';
  demoSegments?: DemoSegment[];
  fadeFillers?: boolean;
  inputSource?: 'voice' | 'text';
}

export type SpeechEnginePreference = 'auto' | 'gemini' | 'browser';
export type LetterLanguageSetting = 'en' | 'hi' | 'speaker';

export interface AppSettings {
  speechEngine: SpeechEnginePreference;
  geminiModel: string;
  letterLanguage: LetterLanguageSetting;
  speakReplies: boolean;
}

export interface HealthStatus {
  gemini: boolean;
  model?: string;
}

export interface LetterSelection {
  start: number;
  end: number;
  selectedText: string;
  beforeText: string;
  afterText: string;
}

export type ApplicationStatus = 'Submitted' | 'Follow-up drafted';

export interface SavedApplication {
  id: string;
  doc_type: DocType;
  authority: string;
  submittedAt: string;
  dateLabel: string;
  status: ApplicationStatus;
  letter: string;
  summary_spoken: string;
  reply_language: string;
  fields: CaseField[];
  isDemo?: boolean;
  followUpStage?: number;
}
