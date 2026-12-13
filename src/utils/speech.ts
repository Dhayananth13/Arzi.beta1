import {
  CaseField,
  GEMINI_ONLY_SPEECH_LANGUAGES,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
} from '../types';
import { containsWakeWord } from './voiceCommands';

export function requiresGeminiSpeechInput(lang: LanguageCode): boolean {
  return GEMINI_ONLY_SPEECH_LANGUAGES.has(lang);
}

export const CORE_DICTIONARY_TERMS = [
  'RTI',
  'PIO',
  'BDO',
  'SDM',
  'Tehsildar',
  'Collector',
  'Gram Panchayat',
  'Aadhaar',
  'MGNREGA',
  'PM-KISAN',
  'CPGRAMS',
];

const DATE_OR_TIME_REGEX =
  /(\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{4}|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec|months?|years?|days?|since)\b|^\d+$)/i;

const EXCLUDED_FIELD_LABEL_REGEX =
  /date|since|last|period|month|problem|issue|summary/i;

export function buildDictionaryContext(
  fields: CaseField[],
  authority: string
): string[] {
  const terms = new Set<string>(CORE_DICTIONARY_TERMS);

  const addCandidate = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    // Skip sentences (more than 4 words or > 38 chars) and dates
    const words = clean.split(/\s+/);
    if (words.length > 4 || clean.length > 38) return;
    if (DATE_OR_TIME_REGEX.test(clean)) return;
    if (/^\[.*\]$/.test(clean)) return;
    terms.add(clean);
  };

  for (const field of fields) {
    if (EXCLUDED_FIELD_LABEL_REGEX.test(field.label)) {
      continue;
    }

    // Split multi-part names/locations by comma if helpful
    const parts = field.value.split(/[,/]+/);
    for (const part of parts) {
      addCandidate(part);
    }
  }

  if (authority) {
    authority.split(/[,]+/).forEach((part) => addCandidate(part));
  }

  return Array.from(terms);
}

export function extractUserName(fields: CaseField[]): {
  firstName?: string;
  lastName?: string;
} {
  const nameField = fields.find((f) => {
    const label = f.label.trim().toLowerCase();
    if (
      /father|mother|husband|wife|spouse|village|block|district|state|office|bank|scheme|department|authority/i.test(
        label
      )
    ) {
      return false;
    }
    return /\b(name|applicant|citizen|petitioner|नाम)\b/i.test(label);
  });
  if (!nameField || !nameField.value.trim()) return {};

  const parts = nameField.value.trim().split(/\s+/);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { firstName: parts[0] };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

interface VoiceIndex {
  exact: Map<string, SpeechSynthesisVoice>;
  byPrefix: Map<string, SpeechSynthesisVoice>;
}

let cachedVoiceIndex: VoiceIndex | null = null;
let voicesListenerAttached = false;

function getVoiceIndex(): VoiceIndex {
  if (cachedVoiceIndex && cachedVoiceIndex.exact.size > 0) {
    return cachedVoiceIndex;
  }

  const exact = new Map<string, SpeechSynthesisVoice>();
  const byPrefix = new Map<string, SpeechSynthesisVoice>();

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (!voicesListenerAttached) {
      voicesListenerAttached = true;
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        cachedVoiceIndex = null;
      });
    }
    const voices = window.speechSynthesis.getVoices();
    for (const voice of voices) {
      const fullTag = voice.lang.toLowerCase();
      if (!exact.has(fullTag)) exact.set(fullTag, voice);
      const prefix = fullTag.split('-')[0];
      if (prefix && !byPrefix.has(prefix)) byPrefix.set(prefix, voice);
    }
  }

  cachedVoiceIndex = { exact, byPrefix };
  return cachedVoiceIndex;
}

export function speakText(
  text: string,
  lang = 'hi-IN',
  onEnd?: () => void,
  rate = 0.95
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;

    const voiceIndex = getVoiceIndex();
    const lowerLang = lang.toLowerCase();
    const langPrefix = lowerLang.split('-')[0];
    const matchedVoice =
      voiceIndex.exact.get(lowerLang) || voiceIndex.byPrefix.get(langPrefix);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

const MAX_TTS_CACHE_ENTRIES = 40;
const ttsAudioCache = new Map<string, string>();
const ttsInFlight = new Map<string, Promise<string | null>>();

let activePlaybackId = 0;
let activeAudioEl: HTMLAudioElement | null = null;
let activeTtsAbort: AbortController | null = null;

function setCachedTtsUrl(key: string, objectUrl: string) {
  if (ttsAudioCache.has(key)) {
    const prev = ttsAudioCache.get(key);
    ttsAudioCache.delete(key);
    if (prev && prev !== objectUrl) {
      try {
        URL.revokeObjectURL(prev);
      } catch {
        // Ignore revoke errors
      }
    }
  } else if (ttsAudioCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = ttsAudioCache.get(oldestKey);
      ttsAudioCache.delete(oldestKey);
      if (oldestUrl) {
        try {
          URL.revokeObjectURL(oldestUrl);
        } catch {
          // Ignore revoke errors
        }
      }
    }
  }
  ttsAudioCache.set(key, objectUrl);
}

export function stopSpeaking() {
  activePlaybackId += 1;

  if (activeTtsAbort) {
    try {
      activeTtsAbort.abort();
    } catch {
      // Ignore abort errors
    }
    activeTtsAbort = null;
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore audio pause errors
    }
    activeAudioEl = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

export interface SpeakWithGeminiOptions {
  text: string;
  lang?: string;
  cacheKey?: string;
  useGemini: boolean;
  slow?: boolean;
  rate?: number;
  headers?: Record<string, string>;
  onEnd?: () => void;
}

async function fetchGeminiTtsAudioUrl(
  cacheKey: string,
  text: string,
  lang: string,
  slow: boolean,
  headers: Record<string, string>,
  signal: AbortSignal
): Promise<string | null> {
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = ttsInFlight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const requestPromise = (async (): Promise<string | null> => {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({ text, language: lang, slow }),
        signal,
      });

      if (!res.ok) return null;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('audio/')) return null;

      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;

      const objectUrl = URL.createObjectURL(blob);
      setCachedTtsUrl(cacheKey, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      ttsInFlight.delete(cacheKey);
    }
  })();

  ttsInFlight.set(cacheKey, requestPromise);
  return requestPromise;
}

export function speakWithGemini({
  text,
  lang = 'hi-IN',
  cacheKey,
  useGemini,
  slow = false,
  rate,
  headers = {},
  onEnd,
}: SpeakWithGeminiOptions): void {
  const cleanText = text.trim();
  stopSpeaking();

  if (!cleanText || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  const effectiveRate = rate ?? (slow ? 0.78 : 0.95);
  const playbackId = activePlaybackId;

  const finishIfCurrent = () => {
    if (playbackId === activePlaybackId) {
      onEnd?.();
    }
  };

  const fallbackToBrowser = () => {
    if (playbackId !== activePlaybackId) return;
    speakText(cleanText, lang, finishIfCurrent, effectiveRate);
  };

  if (!useGemini || typeof Audio === 'undefined') {
    fallbackToBrowser();
    return;
  }

  const resolvedKey = `${slow ? 'slow::' : ''}${cacheKey ? `${cacheKey}::` : ''}${lang.toLowerCase()}::${cleanText}`;
  const controller = new AbortController();
  activeTtsAbort = controller;

  void fetchGeminiTtsAudioUrl(
    resolvedKey,
    cleanText,
    lang,
    slow,
    headers,
    controller.signal
  ).then((audioUrl) => {
    if (playbackId !== activePlaybackId) return;
    if (activeTtsAbort === controller) {
      activeTtsAbort = null;
    }

    if (!audioUrl) {
      fallbackToBrowser();
      return;
    }

    try {
      const audio = new Audio(audioUrl);
      if (slow) {
        audio.playbackRate = 0.85;
      }
      activeAudioEl = audio;

      audio.onended = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        finishIfCurrent();
      };
      audio.onerror = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        fallbackToBrowser();
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (activeAudioEl === audio) activeAudioEl = null;
          fallbackToBrowser();
        });
      }
    } catch {
      fallbackToBrowser();
    }
  });
}

interface BrowserRecognitionResultItem {
  transcript: string;
}

interface BrowserRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<ArrayLike<BrowserRecognitionResultItem> & { length?: number; isFinal?: boolean }>;
}

interface BrowserRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export function isBrowserSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognitionInstance;
    webkitSpeechRecognition?: new () => BrowserRecognitionInstance;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function runBrowserSpeechRecognition(
  selectedLanguages: LanguageCode[]
): { stop: () => void; resultPromise: Promise<string> } {
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognitionInstance;
    webkitSpeechRecognition?: new () => BrowserRecognitionInstance;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!Ctor) {
    return {
      stop: () => undefined,
      resultPromise: Promise.reject(new Error('Browser speech recognition not supported')),
    };
  }

  const recognition = new Ctor();
  const primaryLang =
    LANGUAGE_OPTIONS_BY_CODE.get(selectedLanguages[0])?.bcp47 || 'hi-IN';

  recognition.lang = primaryLang;
  recognition.interimResults = false;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = '';
  let settled = false;

  const resultPromise = new Promise<string>((resolve, reject) => {
    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const item = event.results[i]?.[0]?.transcript;
        if (item) parts.push(item);
      }
      finalTranscript = parts.join(' ').trim();
    };

    recognition.onerror = (event) => {
      if (!settled) {
        settled = true;
        const code = (event.error || '').trim();
        const err = new Error(code || 'Speech recognition failed') as Error & {
          code?: string;
        };
        if (code) err.code = code;
        reject(err);
      }
    };

    recognition.onend = () => {
      if (!settled) {
        settled = true;
        if (finalTranscript) {
          resolve(finalTranscript);
        } else {
          reject(new Error('No speech detected'));
        }
      }
    };

    try {
      recognition.start();
    } catch (err) {
      settled = true;
      reject(err instanceof Error ? err : new Error('Unable to start speech recognition'));
    }
  });

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
    },
    resultPromise,
  };
}

/**
 * Plays a brief, gentle two-tone chime when a wake word is detected.
 * Fails silently if Web Audio API is unavailable or blocked.
 */
export function playSoftWakeChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.06, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(523.25, 0, 0.09);
    playTone(659.25, 0.075, 0.11);

    window.setTimeout(() => {
      try {
        void ctx.close();
      } catch {
        // Ignore close errors
      }
    }, 350);
  } catch {
    // Never surface audio errors
  }
}

export interface WakeWordListenerOptions {
  selectedLanguages: LanguageCode[];
  shouldKeepListening: () => boolean;
  onWake: () => void;
  onPermissionDenied?: () => void;
}

/**
 * Continuously listens via browser SpeechRecognition (continuous + interimResults)
 * for wake words ("Arzi", "अर्ज़ी", "Bolo", "बोलो") and restarts on onend
 * only while shouldKeepListening() remains true. Never throws or surfaces UI errors.
 */
export function createWakeWordListener(
  options: WakeWordListenerOptions
): { stop: () => void } {
  const win =
    typeof window !== 'undefined'
      ? (window as unknown as {
          SpeechRecognition?: new () => BrowserRecognitionInstance;
          webkitSpeechRecognition?: new () => BrowserRecognitionInstance;
        })
      : null;
  const Ctor = win?.SpeechRecognition || win?.webkitSpeechRecognition;

  if (!Ctor) {
    return { stop: () => undefined };
  }

  let stopped = false;
  let activeRec: BrowserRecognitionInstance | null = null;
  let restartTimer: number | null = null;

  const clearRestart = () => {
    if (restartTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const stopCurrentInstance = () => {
    const rec = activeRec;
    activeRec = null;
    if (!rec) return;
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      if (typeof rec.abort === 'function') {
        rec.abort();
      } else {
        rec.stop();
      }
    } catch {
      // Ignore stop errors
    }
  };

  const startSession = () => {
    if (stopped || !options.shouldKeepListening()) return;
    stopCurrentInstance();

    try {
      const rec = new Ctor();
      activeRec = rec;
      const selectedCode = options.selectedLanguages[0] || 'hi';
      const primaryLang = GEMINI_ONLY_SPEECH_LANGUAGES.has(selectedCode)
        ? 'hi-IN'
        : LANGUAGE_OPTIONS_BY_CODE.get(selectedCode)?.bcp47 || 'hi-IN';

      rec.lang = primaryLang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onresult = (event) => {
        if (stopped || activeRec !== rec) return;
        const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
        for (let i = startIdx; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (!res) continue;
          const altCount = typeof res.length === 'number' ? res.length : 1;
          for (let a = 0; a < altCount; a += 1) {
            const transcript = res[a]?.transcript || '';
            if (transcript && containsWakeWord(transcript)) {
              stopped = true;
              clearRestart();
              stopCurrentInstance();
              options.onWake();
              return;
            }
          }
        }
      };

      rec.onerror = (event) => {
        if (stopped || activeRec !== rec) return;
        const code = (event?.error || '').toLowerCase();
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          stopped = true;
          clearRestart();
          stopCurrentInstance();
          options.onPermissionDenied?.();
        } else if (code === 'language-not-supported' || code === 'not-supported') {
          // Silently fall back to Hindi wake listening if regional BCP-47 isn't supported
          stopCurrentInstance();
        }
      };

      rec.onend = () => {
        if (activeRec === rec) {
          activeRec = null;
        }
        if (stopped || !options.shouldKeepListening()) return;
        clearRestart();
        restartTimer = window.setTimeout(() => {
          restartTimer = null;
          startSession();
        }, 250);
      };

      rec.start();
    } catch {
      if (!stopped && options.shouldKeepListening()) {
        clearRestart();
        restartTimer = window.setTimeout(() => {
          restartTimer = null;
          startSession();
        }, 500);
      }
    }
  };

  startSession();

  return {
    stop: () => {
      stopped = true;
      clearRestart();
      stopCurrentInstance();
    },
  };
}

