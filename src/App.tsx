import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { ConversationPanel } from './components/ConversationPanel';
import { CaseCard } from './components/CaseCard';
import { LetterCard } from './components/LetterCard';
import { WhereToSubmitCard } from './components/WhereToSubmitCard';
import { FeedbackLogView } from './components/FeedbackLogView';
import { SettingsModal } from './components/SettingsModal';
import { ApplicationsDrawer } from './components/ApplicationsDrawer';
import { HeroShowcase, StorySections } from './components/ShowcaseSections';
import {
  AppSettings,
  CaseState,
  ChatMessage,
  DocType,
  HealthStatus,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSelection,
  SavedApplication,
} from './types';
import { usePWAInstall } from './hooks/usePWAInstall';
import { ActiveRecording, startMicRecording } from './utils/audio';
import {
  buildDictionaryContext,
  createWakeWordListener,
  isBrowserSpeechRecognitionSupported,
  playSoftWakeChime,
  requiresGeminiSpeechInput,
  runBrowserSpeechRecognition,
  speakWithGemini,
  stopSpeaking,
} from './utils/speech';
import {
  findFieldSelectionInLetter,
  parseReadyLetterCommand,
} from './utils/voiceCommands';
import {
  buildFollowUpUserPrompt,
  buildOfflineFollowUp,
  formatIndianDate,
  loadApplications,
  saveApplications,
  simulateThirtyDaysElapsed,
  upsertSubmittedApplication,
} from './utils/applications';
import {
  buildTemplateFallbackCase,
  buildTemplateLetter,
  detectDocTypeFromText,
  getRetrySpokenMessage,
} from './utils/templates';
import {
  bcp47ToLanguageCode,
  buildLocalizedPlainSummary,
  buildValidatedCaseTurn,
  detectLanguageFromText,
  extractOfflineFieldsFromUtterance,
  getMissingRequiredFields,
  getOffTopicReply,
  isOffTopicUtterance,
  NormalizedTurnResult,
} from './utils/caseEngine';
import {
  EffortSnapshot,
  buildEffortSavedSpokenSentence,
  buildEffortSnapshot,
  formatEffortHeadline,
} from './utils/effortTracker';
import { OFFICE_ROUTING_TABLE, RequiredFieldSpec } from './data/officeRouting';
import {
  SaralPendingConfirmation,
  buildSaralCaseSnapshot,
  buildSaralConfirmationPrompt,
  buildSaralReadySpeechAndReply,
  buildSaralRepeatYesNoPrompt,
  buildSaralRetryFieldPrompt,
  extractSaralConfirmationItems,
  getSaralFieldQuestion,
  getSaralOffTopicReply,
  getSaralWhatsAppDeclinedReply,
  getSaralWhatsAppOpeningReply,
  loadSaralMode,
  parseYesNoAnswer,
  saveSaralMode,
  simplifySpeechForSaral,
} from './utils/saralMode';
import {
  INITIAL_SUBMISSION_CHECKLIST,
  SubmissionChecklistKey,
  SubmissionChecklistState,
  applyChecklistVoiceAction,
  buildChecklistTickSpokenAck,
  buildSubmissionGuidance,
  buildSubmissionSpokenScript,
  parseChecklistVoiceCommand,
} from './utils/submissionGuide';
import {
  appendFeedbackEntry,
  buildFeedbackPrompt,
  buildFeedbackThankYou,
  createFeedbackEntry,
  isAllGoodFeedback,
  isFeedbackHash,
} from './utils/feedbackLog';

const AI_THINK_TIMEOUT_MS = 25000;
const HANDS_FREE_INACTIVITY_MS = 5 * 60 * 1000;
import {
  DEMO_ARZI_FINAL_REPLY,
  DEMO_ARZI_QUESTION,
  DEMO_CLEAN_TURN_1,
  DEMO_RAW_SEGMENTS,
  DEMO_USER_ANSWER,
  getDemoCasePartial,
  getDemoCaseReady,
} from './data/demoScript';

const SETTINGS_STORAGE_KEY = 'arzi_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  speechEngine: 'auto',
  geminiModel: 'gemini-3.5-flash-lite',
  letterLanguage: 'en',
  speakReplies: true,
};

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings> & {
      speechEngine?: string;
    };
    const normalizedEngine: AppSettings['speechEngine'] =
      parsed.speechEngine === 'gemini' ||
      parsed.speechEngine === 'browser' ||
      parsed.speechEngine === 'auto'
        ? parsed.speechEngine
        : 'auto';
    const rawModel =
      typeof parsed.geminiModel === 'string' ? parsed.geminiModel.trim() : '';
    const migratedModel =
      !rawModel ||
      rawModel === 'gemini-4-hydrogen' ||
      rawModel === 'gemini-3.1-flash-lite' ||
      rawModel === 'gemini-2.5-flash'
        ? DEFAULT_SETTINGS.geminiModel
        : rawModel;
    const merged: AppSettings = {
      speechEngine: normalizedEngine,
      geminiModel: migratedModel,
      letterLanguage:
        parsed.letterLanguage === 'hi' ||
        parsed.letterLanguage === 'speaker' ||
        parsed.letterLanguage === 'en'
          ? parsed.letterLanguage
          : DEFAULT_SETTINGS.letterLanguage,
      speakReplies:
        typeof parsed.speakReplies === 'boolean'
          ? parsed.speakReplies
          : DEFAULT_SETTINGS.speakReplies,
    };
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(next: AppSettings) {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function createId(prefix = 'msg'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

const HEALTH_CACHE_TTL_MS = 30_000;
let cachedHealth: { data: HealthStatus; fetchedAt: number } | null = null;
let healthInFlight: Promise<HealthStatus> | null = null;

export function resetHealthCache() {
  cachedHealth = null;
  healthInFlight = null;
}

function fetchHealthCached(): Promise<HealthStatus> {
  if (cachedHealth && Date.now() - cachedHealth.fetchedAt < HEALTH_CACHE_TTL_MS) {
    return Promise.resolve(cachedHealth.data);
  }
  if (!healthInFlight) {
    healthInFlight = fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthStatus) => {
        const normalized: HealthStatus = {
          gemini: Boolean(data?.gemini),
          model: typeof data?.model === 'string' ? data.model : undefined,
        };
        cachedHealth = { data: normalized, fetchedAt: Date.now() };
        return normalized;
      })
      .catch(() => ({ gemini: false }))
      .finally(() => {
        healthInFlight = null;
      });
  }
  return healthInFlight;
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus>(
    () => cachedHealth?.data || { gemini: false }
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [applications, setApplications] = useState<SavedApplication[]>(() =>
    loadApplications()
  );
  const [applicationsOpen, setApplicationsOpen] = useState(false);
  const [hasDemoSession, setHasDemoSession] = useState(false);
  const { isInstallable, install: installPwa } = usePWAInstall();

  const [selectedLanguages, setSelectedLanguages] = useState<LanguageCode[]>([
    'hi',
  ]);
  const [languageSwitchToast, setLanguageSwitchToast] = useState<string | null>(null);
  const [isTranslatingLetter, setIsTranslatingLetter] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [caseState, setCaseState] = useState<CaseState | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isVoiceEditing, setIsVoiceEditing] = useState(false);
  const [isRefiningEdit, setIsRefiningEdit] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [statusText, setStatusText] = useState('Ready to listen');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [showTemplateFallback, setShowTemplateFallback] = useState(false);
  const [focusTypingSignal, setFocusTypingSignal] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const lastUserStatementRef = useRef<string>('');
  const languageToastTimerRef = useRef<number | null>(null);
  const browserUnsupportedLangsRef = useRef<Set<LanguageCode>>(new Set());

  const isHandsFreeSupported = useMemo(
    () => isBrowserSpeechRecognitionSupported(),
    []
  );
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(false);
  const [handsFreePaused, setHandsFreePaused] = useState(false);
  const [handsFreeListening, setHandsFreeListening] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [externalLetterSelection, setExternalLetterSelection] = useState<{
    selection: LetterSelection;
    seq: number;
  } | null>(null);

  const recordingRef = useRef<ActiveRecording | null>(null);
  const browserRecRef = useRef<{
    stop: () => void;
    resultPromise: Promise<string>;
  } | null>(null);
  const pendingSelectionRef = useRef<LetterSelection | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const letterEditTimerRef = useRef<number | null>(null);
  const lastCommittedLetterRef = useRef<string>('');
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const conversationPanelRef = useRef<HTMLDivElement | null>(null);

  const wakeListenerRef = useRef<{ stop: () => void } | null>(null);
  const wakeTriggerTimerRef = useRef<number | null>(null);
  const handsFreeInactivityTimerRef = useRef<number | null>(null);
  const handsFreeEnabledRef = useRef(handsFreeEnabled);
  const handsFreePausedRef = useRef(handsFreePaused);
  const isTabHiddenRef = useRef(isTabHidden);
  const isRecordingRef = useRef(isRecording);
  const isVoiceEditingRef = useRef(isVoiceEditing);
  const isBusyRef = useRef(isBusy);
  const isSpeakingRef = useRef(isSpeaking);
  const handleToggleMicRef = useRef<() => Promise<void>>(async () => {});
  const handleToggleVoiceEditRef = useRef<
    (selection: LetterSelection | null, bypassBusyCheck?: boolean) => Promise<void>
  >(async () => {});

  const [effortTapCount, setEffortTapCount] = useState(0);
  const [effortVoiceTurns, setEffortVoiceTurns] = useState(0);
  const [readyEffortSnapshot, setReadyEffortSnapshot] =
    useState<EffortSnapshot | null>(null);
  const effortStartedAtRef = useRef<number | null>(null);
  const effortTapCountRef = useRef(0);
  const effortVoiceTurnsRef = useRef(0);
  const effortUsedTypingRef = useRef(false);
  const readyEffortSnapshotRef = useRef<EffortSnapshot | null>(null);
  const ignoreProgrammaticTapRef = useRef(false);

  const [saralMode, setSaralMode] = useState<boolean>(() => loadSaralMode());
  const [saralPendingQueue, setSaralPendingQueue] = useState<
    SaralPendingConfirmation[]
  >([]);
  const [saralAwaitingWhatsApp, setSaralAwaitingWhatsApp] = useState(false);
  const [submissionChecklist, setSubmissionChecklist] =
    useState<SubmissionChecklistState>(INITIAL_SUBMISSION_CHECKLIST);
  const [showFeedbackLog, setShowFeedbackLog] = useState<boolean>(() =>
    isFeedbackHash()
  );
  const saralModeRef = useRef(saralMode);
  const saralPendingQueueRef = useRef(saralPendingQueue);
  const saralDeferredQueueRef = useRef<SaralPendingConfirmation[]>([]);
  const saralAwaitingWhatsAppRef = useRef(saralAwaitingWhatsApp);
  const saralLastAskedFieldRef = useRef<RequiredFieldSpec | undefined>(undefined);
  const submissionChecklistRef = useRef(submissionChecklist);
  const awaitingFeedbackRef = useRef(false);
  const feedbackPromptedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);

  handsFreeEnabledRef.current = handsFreeEnabled;
  handsFreePausedRef.current = handsFreePaused;
  isTabHiddenRef.current = isTabHidden;
  isRecordingRef.current = isRecording;
  isVoiceEditingRef.current = isVoiceEditing;
  isBusyRef.current = isBusy;
  isSpeakingRef.current = isSpeaking;
  saralModeRef.current = saralMode;
  saralPendingQueueRef.current = saralPendingQueue;
  saralAwaitingWhatsAppRef.current = saralAwaitingWhatsApp;
  submissionChecklistRef.current = submissionChecklist;

  const resetSubmissionChecklist = useCallback(() => {
    submissionChecklistRef.current = INITIAL_SUBMISSION_CHECKLIST;
    setSubmissionChecklist(INITIAL_SUBMISSION_CHECKLIST);
  }, []);

  const resetFeedbackFlow = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    awaitingFeedbackRef.current = false;
    feedbackPromptedRef.current = false;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFeedbackHash = () => {
      setShowFeedbackLog(isFeedbackHash());
    };
    window.addEventListener('hashchange', syncFeedbackHash);
    return () => {
      window.removeEventListener('hashchange', syncFeedbackHash);
    };
  }, []);

  const showLanguageToast = useCallback((code: LanguageCode) => {
    const langInfo = LANGUAGE_OPTIONS_BY_CODE.get(code);
    if (!langInfo) return;
    if (languageToastTimerRef.current !== null) {
      window.clearTimeout(languageToastTimerRef.current);
    }
    setLanguageSwitchToast(`Switched to ${langInfo.nativeName}`);
    languageToastTimerRef.current = window.setTimeout(() => {
      languageToastTimerRef.current = null;
      setLanguageSwitchToast(null);
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      if (languageToastTimerRef.current !== null) {
        window.clearTimeout(languageToastTimerRef.current);
        languageToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('saral-mode', saralMode);
    return () => {
      document.documentElement.classList.remove('saral-mode');
    };
  }, [saralMode]);

  const resetSaralTurnFlow = useCallback(() => {
    saralPendingQueueRef.current = [];
    saralDeferredQueueRef.current = [];
    saralAwaitingWhatsAppRef.current = false;
    saralLastAskedFieldRef.current = undefined;
    setSaralPendingQueue([]);
    setSaralAwaitingWhatsApp(false);
  }, []);

  const resetEffortTracking = useCallback(() => {
    effortStartedAtRef.current = null;
    effortTapCountRef.current = 0;
    effortVoiceTurnsRef.current = 0;
    effortUsedTypingRef.current = false;
    readyEffortSnapshotRef.current = null;
    setEffortTapCount(0);
    setEffortVoiceTurns(0);
    setReadyEffortSnapshot(null);
  }, []);

  const startEffortIfNeeded = useCallback(() => {
    if (effortStartedAtRef.current === null) {
      effortStartedAtRef.current = Date.now();
    }
  }, []);

  const incrementEffortTap = useCallback(() => {
    effortTapCountRef.current += 1;
    setEffortTapCount(effortTapCountRef.current);
  }, []);

  const incrementEffortVoiceTurn = useCallback(() => {
    effortVoiceTurnsRef.current += 1;
    setEffortVoiceTurns(effortVoiceTurnsRef.current);
  }, []);

  const finalizeEffortOnReady = useCallback(
    (nextCase: CaseState, activeLang: LanguageCode): string | null => {
      if (!nextCase.ready || !nextCase.letter.trim()) return null;
      if (readyEffortSnapshotRef.current) return null;
      const startedAt = effortStartedAtRef.current ?? Date.now();
      effortStartedAtRef.current = startedAt;
      const snapshot = buildEffortSnapshot({
        durationMs: Math.max(0, Date.now() - startedAt),
        taps: effortTapCountRef.current,
        voiceTurns: effortVoiceTurnsRef.current,
        usedTyping: effortUsedTypingRef.current,
      });
      readyEffortSnapshotRef.current = snapshot;
      setReadyEffortSnapshot(snapshot);
      return buildEffortSavedSpokenSentence(activeLang, snapshot);
    },
    []
  );

  const composeReadySpeech = useCallback(
    (replyText: string, effortSpoken: string | null): string => {
      if (!effortSpoken) return replyText;
      const cleanReply = replyText.trim();
      if (!cleanReply || /^your letter is ready[.!]?$/i.test(cleanReply)) {
        return effortSpoken;
      }
      return `${effortSpoken} ${cleanReply}`;
    },
    []
  );

  const handleWorkspaceClickCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (ignoreProgrammaticTapRef.current) return;
      const targetEl = event.target as HTMLElement | null;
      if (!targetEl) return;

      const clickedBtn = targetEl.closest('button');
      if (effortStartedAtRef.current === null) {
        const startsPetition =
          clickedBtn?.getAttribute('aria-label') === 'Start speaking' ||
          (clickedBtn?.getAttribute('aria-label') === 'Send message' &&
            !clickedBtn.disabled);
        if (!startsPetition) return;
        startEffortIfNeeded();
      }

      incrementEffortTap();
    },
    [incrementEffortTap, startEffortIfNeeded]
  );

  const scrollToWorkspace = () => {
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToConversation = () => {
    conversationPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  useEffect(() => {
    let active = true;
    fetchHealthCached().then((data) => {
      if (!active) return;
      setHealth(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const clearDemoTimers = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  }, []);

  const clearLetterEditTimer = useCallback(() => {
    if (letterEditTimerRef.current !== null) {
      window.clearTimeout(letterEditTimerRef.current);
      letterEditTimerRef.current = null;
    }
  }, []);

  const clearHandsFreeInactivityTimer = useCallback(() => {
    if (handsFreeInactivityTimerRef.current !== null) {
      window.clearTimeout(handsFreeInactivityTimerRef.current);
      handsFreeInactivityTimerRef.current = null;
    }
  }, []);

  const stopWakeListener = useCallback(() => {
    if (wakeTriggerTimerRef.current !== null) {
      window.clearTimeout(wakeTriggerTimerRef.current);
      wakeTriggerTimerRef.current = null;
    }
    if (wakeListenerRef.current) {
      wakeListenerRef.current.stop();
      wakeListenerRef.current = null;
    }
    setHandsFreeListening(false);
  }, []);

  const resetHandsFreeInactivityTimer = useCallback(() => {
    clearHandsFreeInactivityTimer();
    if (!handsFreeEnabledRef.current || handsFreePausedRef.current) return;
    handsFreeInactivityTimerRef.current = window.setTimeout(() => {
      handsFreeInactivityTimerRef.current = null;
      if (!handsFreeEnabledRef.current) return;
      handsFreePausedRef.current = true;
      setHandsFreePaused(true);
      stopWakeListener();
    }, HANDS_FREE_INACTIVITY_MS);
  }, [clearHandsFreeInactivityTimer, stopWakeListener]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      const hidden = document.hidden;
      isTabHiddenRef.current = hidden;
      setIsTabHidden(hidden);
      if (hidden) {
        stopWakeListener();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [stopWakeListener]);

  useEffect(() => {
    return () => {
      clearDemoTimers();
      clearLetterEditTimer();
      clearHandsFreeInactivityTimer();
      stopWakeListener();
      recordingRef.current?.cancel();
      stopSpeaking();
    };
  }, [
    clearDemoTimers,
    clearHandsFreeInactivityTimer,
    clearLetterEditTimer,
    stopWakeListener,
  ]);

  const hasGemini = health.gemini;

  const activeEngineLabel = useMemo(() => {
    if (settings.speechEngine === 'browser') {
      return 'Speech: Browser';
    }
    if (settings.speechEngine === 'gemini') {
      return 'Speech: Gemini';
    }
    return hasGemini ? 'Speech: Gemini' : 'Speech: Browser';
  }, [settings.speechEngine, hasGemini]);

  const dictionaryContext = useMemo(
    () =>
      buildDictionaryContext(
        caseState?.fields || [],
        caseState?.authority || ''
      ),
    [caseState]
  );

  const speakIfEnabled = useCallback(
    (text: string, lang: string, cacheKey?: string) => {
      const isSaral = saralModeRef.current;
      if ((!isSaral && !settings.speakReplies) || !text.trim()) return;
      const langCode = bcp47ToLanguageCode(lang) || selectedLanguages[0] || 'hi';
      const spokenText = isSaral ? simplifySpeechForSaral(text, langCode) : text;
      setIsSpeaking(true);
      speakWithGemini({
        text: spokenText,
        lang,
        cacheKey,
        useGemini: hasGemini,
        slow: isSaral,
        onEnd: () => setIsSpeaking(false),
      });
    },
    [hasGemini, selectedLanguages, settings.speakReplies]
  );

  const speakRetryPrompt = useCallback(() => {
    const retryPrompt = getRetrySpokenMessage(selectedLanguages);
    const isSaral = saralModeRef.current;
    const langCode =
      bcp47ToLanguageCode(retryPrompt.lang) || selectedLanguages[0] || 'hi';
    const spokenText = isSaral
      ? simplifySpeechForSaral(retryPrompt.text, langCode)
      : retryPrompt.text;
    setIsSpeaking(true);
    speakWithGemini({
      text: spokenText,
      lang: retryPrompt.lang,
      cacheKey: `retry:${retryPrompt.lang}`,
      useGemini: hasGemini,
      slow: isSaral,
      onEnd: () => setIsSpeaking(false),
    });
    return { ...retryPrompt, text: spokenText };
  }, [hasGemini, selectedLanguages]);

  const callGeminiTranscribe = useCallback(
    async (audioBase64: string): Promise<string> => {
      const langNames = selectedLanguages.map(
        (code) => LANGUAGE_OPTIONS_BY_CODE.get(code)?.name || code
      );
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'transcribe',
          audio: audioBase64,
          languages: langNames,
          vocabularyHints: dictionaryContext,
          model: settings.geminiModel,
        }),
      });

      let data: Record<string, unknown> = {};
      try {
        data = await res.json();
      } catch {
        throw new Error('transcribe_failed');
      }

      if (!res.ok) {
        throw new Error('transcribe_failed');
      }

      if (!data?.text || !String(data.text).trim()) {
        throw new Error('transcribe_empty');
      }
      return String(data.text).trim();
    },
    [dictionaryContext, selectedLanguages, settings.geminiModel]
  );

  const switchToTypingFallback = useCallback((message: string) => {
    if (saralModeRef.current) {
      setFallbackNotice(
        'Microphone is not available right now. Please allow microphone access, or turn off Saral mode to type.'
      );
      setShowTemplateFallback(false);
      setStatusText('Tap the big red microphone button and speak clearly');
      return;
    }
    setFallbackNotice(message);
    setShowTemplateFallback(false);
    setStatusText('Switched to typing box — type your problem below');
    setFocusTypingSignal((n) => n + 1);
  }, []);

  const respondPoliteOffTopic = useCallback(
    (
      langCode: LanguageCode,
      isSilence: boolean,
      userText?: string,
      existingUserId?: string,
      inputSource: 'voice' | 'text' = 'voice'
    ) => {
      const isSaral = saralModeRef.current;
      const reply = isSaral
        ? getSaralOffTopicReply(langCode, isSilence)
        : getOffTopicReply(langCode, isSilence, inputSource);
      const replyId = createId('arzi-guide');
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setMessages((prev) => {
        const cleaned = existingUserId
          ? prev.filter((m) => m.id !== existingUserId)
          : prev;
        const next: ChatMessage[] = [...cleaned];
        if (userText) {
          next.push({
            id: existingUserId || createId('user'),
            role: 'user',
            text: userText,
            status: 'sent',
            inputSource,
          });
        }
        next.push({
          id: replyId,
          role: 'assistant',
          text: reply.text,
          language: reply.lang,
          status: 'sent',
        });
        return next;
      });
      setStatusText('Ready to listen');
      setIsSpeaking(true);
      speakWithGemini({
        text: reply.text,
        lang: reply.lang,
        cacheKey: `guide:${isSaral ? 'saral:' : ''}${isSilence ? 'silence' : 'offtopic'}:${inputSource}:${reply.lang}`,
        useGemini: hasGemini,
        slow: isSaral,
        onEnd: () => setIsSpeaking(false),
      });
    },
    [hasGemini]
  );

  const applySaralTurnResult = useCallback(
    (
      normalized: NormalizedTurnResult,
      priorCase: CaseState | null,
      activeLanguages: LanguageCode[],
      todayDate: string
    ): { caseState: CaseState; replyText: string; replyLanguage: string } => {
      const primaryLang: LanguageCode =
        bcp47ToLanguageCode(normalized.replyLanguage) ||
        activeLanguages[0] ||
        'hi';
      const baseFields = priorCase?.fields || [];
      const extracted = extractSaralConfirmationItems(
        baseFields,
        normalized.caseState.fields,
        normalized.caseState.doc_type,
        saralLastAskedFieldRef.current
      );

      // Combine newly extracted pending confirmations with any deferred pending items from a prior rejection
      const existingDeferred = saralDeferredQueueRef.current.filter(
        (item) =>
          !extracted.pendingItems.some((p) => p.fieldKey === item.fieldKey)
      );
      saralDeferredQueueRef.current = [];
      const combinedQueue = [...extracted.pendingItems, ...existingDeferred];

      const snapshot = buildSaralCaseSnapshot({
        docType: normalized.caseState.doc_type,
        existingFields: baseFields,
        fieldsToCommit: extracted.immediateFields,
        selectedLanguages: [primaryLang],
        todayDate,
        aiAuthority: normalized.caseState.authority,
      });

      if (combinedQueue.length > 0) {
        saralPendingQueueRef.current = combinedQueue;
        setSaralPendingQueue(combinedQueue);
        saralAwaitingWhatsAppRef.current = false;
        setSaralAwaitingWhatsApp(false);
        saralLastAskedFieldRef.current = undefined;

        const first = combinedQueue[0];
        const confirmPrompt = buildSaralConfirmationPrompt({
          fieldKey: first.fieldKey,
          label: first.label,
          value: first.displayValue,
          lang: primaryLang,
        });
        return {
          caseState: snapshot.caseState,
          replyText: simplifySpeechForSaral(confirmPrompt, primaryLang),
          replyLanguage: snapshot.caseState.reply_language,
        };
      }

      saralPendingQueueRef.current = [];
      setSaralPendingQueue([]);

      if (snapshot.caseState.ready) {
        saralLastAskedFieldRef.current = undefined;
        saralAwaitingWhatsAppRef.current = true;
        setSaralAwaitingWhatsApp(true);
        return {
          caseState: snapshot.caseState,
          replyText: buildSaralReadySpeechAndReply(snapshot.caseState, primaryLang),
          replyLanguage: snapshot.caseState.reply_language,
        };
      }

      saralAwaitingWhatsAppRef.current = false;
      setSaralAwaitingWhatsApp(false);
      saralLastAskedFieldRef.current = snapshot.nextMissingSpec;
      const singleQuestion = snapshot.nextMissingSpec
        ? getSaralFieldQuestion(snapshot.nextMissingSpec, primaryLang)
        : simplifySpeechForSaral(normalized.replyText, primaryLang);

      return {
        caseState: snapshot.caseState,
        replyText: singleQuestion,
        replyLanguage: snapshot.caseState.reply_language,
      };
    },
    []
  );

  const transcribeRecordedAudio = useCallback(
    async (audioBase64: string): Promise<string> => {
      setStatusText('Transcribing speech with Gemini…');
      try {
        return await callGeminiTranscribe(audioBase64);
      } catch (err) {
        // Silence / empty audio should trigger polite redirection immediately without retrying
        if (err instanceof Error && err.message === 'transcribe_empty') {
          return '';
        }
        const retryPrompt = speakRetryPrompt();
        setStatusText(retryPrompt.text);
        await waitMs(300);
        try {
          return await callGeminiTranscribe(audioBase64);
        } catch (retryErr) {
          if (retryErr instanceof Error && retryErr.message === 'transcribe_empty') {
            return '';
          }
          throw retryErr;
        }
      }
    },
    [callGeminiTranscribe, speakRetryPrompt]
  );

  const runGeminiThink = useCallback(
    async (
      userMessage: ChatMessage,
      priorMessages: ChatMessage[],
      currentCaseState: CaseState | null,
      pendingAssistantId: string,
      preserveAuthority = false,
      activeLanguages: LanguageCode[] = selectedLanguages
    ) => {
      setStatusText('Writing your letter…');
      const todayDate = formatIndianDate(new Date());

      const conversationPayload = [
        ...priorMessages.filter((m) => !m.isOptimistic && m.status !== 'error'),
        userMessage,
      ].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        AI_THINK_TIMEOUT_MS
      );

      const stateLetterCode: LanguageCode =
        activeLanguages[0] === 'en' ? 'hi' : activeLanguages[0] || 'hi';
      const targetLetterLanguageName =
        LANGUAGE_OPTIONS_BY_CODE.get(stateLetterCode)?.name || 'Hindi';

      let res: Response;
      try {
        res = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            mode: 'think',
            model: settings.geminiModel,
            letterLanguage: settings.letterLanguage,
            targetLetterLanguageName,
            selectedLanguages: activeLanguages,
            saralMode: saralModeRef.current,
            todayDate,
            currentCase: currentCaseState,
            messages: conversationPayload,
          }),
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('think_timeout');
        }
        throw err;
      } finally {
        window.clearTimeout(timeoutId);
      }

      let data: Record<string, unknown>;
      try {
        data = await res.json();
      } catch {
        throw new Error('think_unreadable');
      }

      if (!res.ok) {
        throw new Error('think_failed');
      }

      if (typeof data?.reply_to_user !== 'string' || !data.reply_to_user.trim()) {
        throw new Error('think_incomplete');
      }

      const detectedFromUser = detectLanguageFromText(userMessage.text);
      const aiLangCode = bcp47ToLanguageCode(
        typeof data.reply_language === 'string' ? data.reply_language : null
      );
      const resolvedLangCode = detectedFromUser || aiLangCode;
      const effectiveLanguages: LanguageCode[] = resolvedLangCode
        ? [resolvedLangCode]
        : activeLanguages;
      if (resolvedLangCode && resolvedLangCode !== activeLanguages[0]) {
        setSelectedLanguages([resolvedLangCode]);
        showLanguageToast(resolvedLangCode);
      }

      const aiLetter = typeof data.letter === 'string' ? data.letter.trim() : '';
      const aiFields = Array.isArray(data.fields)
        ? (data.fields as CaseState['fields'])
        : [];

      // If Gemini politely redirected an off-topic message (no active case, no fields, no letter), keep its reply without creating a bogus case
      if (!currentCaseState && !aiLetter && aiFields.length === 0) {
        const replyLang =
          typeof data.reply_language === 'string' && data.reply_language.trim()
            ? data.reply_language.trim()
            : LANGUAGE_OPTIONS_BY_CODE.get(effectiveLanguages[0])?.bcp47 || 'hi-IN';
        const assistantMsg: ChatMessage = {
          id: createId('arzi-guide'),
          role: 'assistant',
          text: data.reply_to_user.trim(),
          language: replyLang,
          status: 'sent',
        };
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id === userMessage.id) {
              return { ...m, isOptimistic: false, status: 'sent' };
            }
            if (m.id === pendingAssistantId) {
              return assistantMsg;
            }
            return m;
          })
        );
        setFallbackNotice(null);
        setShowTemplateFallback(false);
        setStatusText('Ready to listen');
        speakIfEnabled(assistantMsg.text, replyLang, assistantMsg.id);
        return;
      }

      const normalized = buildValidatedCaseTurn({
        latestUserUtterance: userMessage.text,
        priorCase: currentCaseState,
        selectedLanguages: effectiveLanguages,
        todayDate,
        preserveAuthority,
        aiResult: {
          doc_type: data.doc_type as DocType | undefined,
          authority:
            typeof data.authority === 'string' ? data.authority : undefined,
          fields: aiFields,
          letter: aiLetter,
          reply_to_user: data.reply_to_user,
          reply_language:
            typeof data.reply_language === 'string'
              ? data.reply_language
              : undefined,
          summary_spoken:
            typeof data.summary_spoken === 'string'
              ? data.summary_spoken
              : undefined,
        },
      });

      const saralApplied = saralModeRef.current
        ? applySaralTurnResult(
            normalized,
            currentCaseState,
            effectiveLanguages,
            todayDate
          )
        : null;

      const updatedCase = saralApplied ? saralApplied.caseState : normalized.caseState;
      const replyText = saralApplied ? saralApplied.replyText : normalized.replyText;
      const replyLang = saralApplied ? saralApplied.replyLanguage : normalized.replyLanguage;
      const activeLangForEffort =
        bcp47ToLanguageCode(replyLang) || effectiveLanguages[0] || 'hi';
      const effortSpoken = !currentCaseState?.ready
        ? finalizeEffortOnReady(updatedCase, activeLangForEffort)
        : null;

      clearLetterEditTimer();
      lastCommittedLetterRef.current = updatedCase.letter;
      setCaseState(updatedCase);

      const assistantMsg: ChatMessage = {
        id: createId('arzi'),
        role: 'assistant',
        text: replyText,
        language: replyLang,
        status: 'sent',
      };

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === userMessage.id) {
            return { ...m, isOptimistic: false, status: 'sent' };
          }
          if (m.id === pendingAssistantId) {
            return assistantMsg;
          }
          return m;
        })
      );
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setStatusText('Ready to listen');
      speakIfEnabled(
        saralModeRef.current
          ? replyText
          : composeReadySpeech(replyText, effortSpoken),
        replyLang,
        assistantMsg.id
      );
    },
    [
      applySaralTurnResult,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      selectedLanguages,
      settings.geminiModel,
      settings.letterLanguage,
      showLanguageToast,
      speakIfEnabled,
    ]
  );

  const handleUserUtterance = useCallback(
    async (
      spokenText: string,
      existingOptimisticUserId?: string,
      inputSource: 'voice' | 'text' = 'text'
    ) => {
      const cleanText = spokenText.trim();
      if (!cleanText) {
        respondPoliteOffTopic(
          selectedLanguages[0] || 'hi',
          true,
          undefined,
          existingOptimisticUserId,
          inputSource
        );
        return;
      }

      // Handle Saral mode yes/no confirmations BEFORE language switching and off-topic checks
      // so answers like "aamaam", "haan", "ha", "ho", "nahi", "illa" work in any active language.
      const triggerClickWithoutTap = (el: HTMLElement | null) => {
        if (!el) return;
        ignoreProgrammaticTapRef.current = true;
        try {
          el.click();
        } finally {
          ignoreProgrammaticTapRef.current = false;
        }
      };

      if (saralModeRef.current && saralAwaitingWhatsAppRef.current && caseState?.ready) {
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        const replyLangBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';
        const yn = parseYesNoAnswer(cleanText);
        if (yn) {
          startEffortIfNeeded();
          if (inputSource === 'voice') {
            incrementEffortVoiceTurn();
          } else {
            effortUsedTypingRef.current = true;
          }
          saralAwaitingWhatsAppRef.current = false;
          setSaralAwaitingWhatsApp(false);
          const userMsgId = existingOptimisticUserId || createId('user-saral-wa');
          const replyMsgId = createId('arzi-saral-wa');

          if (yn.answer === 'yes') {
            setMessages((prev) => {
              const withoutOld = prev.filter((m) => m.id !== userMsgId);
              return [
                ...withoutOld,
                {
                  id: userMsgId,
                  role: 'user',
                  text: cleanText,
                  status: 'sent',
                  inputSource,
                },
              ];
            });
            const btn = document.querySelector(
              '[data-testid="whatsapp-letter-btn"]'
            ) as HTMLElement | null;
            triggerClickWithoutTap(btn);
            if (!btn) {
              const fallbackWaReply = getSaralWhatsAppOpeningReply(currentLang);
              setMessages((prev) => [
                ...prev,
                {
                  id: replyMsgId,
                  role: 'assistant',
                  text: fallbackWaReply,
                  language: replyLangBcp47,
                  status: 'sent',
                },
              ]);
              speakIfEnabled(fallbackWaReply, replyLangBcp47, replyMsgId);
            }
            return;
          }

          const replyText = getSaralWhatsAppDeclinedReply(currentLang);
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: replyText,
                language: replyLangBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(replyText, replyLangBcp47, replyMsgId);
          return;
        }
      }

      if (saralModeRef.current && saralPendingQueueRef.current.length > 0) {
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        const replyLangBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';
        const [currentPending, ...restQueue] = saralPendingQueueRef.current;
        const yn = parseYesNoAnswer(cleanText);

        startEffortIfNeeded();
        if (inputSource === 'voice') {
          incrementEffortVoiceTurn();
        } else {
          effortUsedTypingRef.current = true;
        }

        const userMsgId = existingOptimisticUserId || createId('user-saral-yn');
        const replyMsgId = createId('arzi-saral-yn');
        const todayDate = formatIndianDate(new Date());
        const docType: DocType = caseState?.doc_type || 'public_grievance';

        if (!yn) {
          const repeatPrompt = buildSaralRepeatYesNoPrompt(
            currentPending,
            currentLang
          );
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: repeatPrompt,
                language: replyLangBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Waiting for yes or no');
          speakIfEnabled(repeatPrompt, replyLangBcp47, replyMsgId);
          return;
        }

        if (yn.answer === 'yes') {
          const committed = buildSaralCaseSnapshot({
            docType,
            existingFields: caseState?.fields || [],
            fieldsToCommit: currentPending.candidateFields,
            selectedLanguages: [currentLang],
            todayDate,
            aiAuthority: caseState?.authority,
          });
          clearLetterEditTimer();
          lastCommittedLetterRef.current = committed.caseState.letter;
          setCaseState(committed.caseState);

          let replyText = '';
          if (restQueue.length > 0) {
            saralPendingQueueRef.current = restQueue;
            setSaralPendingQueue(restQueue);
            const nextPending = restQueue[0];
            replyText = buildSaralConfirmationPrompt({
              fieldKey: nextPending.fieldKey,
              label: nextPending.label,
              value: nextPending.displayValue,
              lang: currentLang,
            });
          } else {
            saralPendingQueueRef.current = [];
            setSaralPendingQueue([]);
            if (committed.caseState.ready) {
              finalizeEffortOnReady(committed.caseState, currentLang);
              saralLastAskedFieldRef.current = undefined;
              saralAwaitingWhatsAppRef.current = true;
              setSaralAwaitingWhatsApp(true);
              replyText = buildSaralReadySpeechAndReply(
                committed.caseState,
                currentLang
              );
            } else {
              saralLastAskedFieldRef.current = committed.nextMissingSpec;
              replyText = committed.nextMissingSpec
                ? getSaralFieldQuestion(committed.nextMissingSpec, currentLang)
                : '';
            }
          }

          const finalReply = simplifySpeechForSaral(replyText, currentLang);
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: finalReply,
                language: committed.caseState.reply_language,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(finalReply, committed.caseState.reply_language, replyMsgId);
          return;
        }

        // yn.answer === 'no'
        const rule =
          OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
        const matchedSpec = rule.requiredFields.find(
          (r) => r.key === currentPending.fieldKey
        );

        let replyText = '';
        if (yn.remainder) {
          const replacementExtracted = extractOfflineFieldsFromUtterance(
            yn.remainder,
            docType,
            caseState?.fields || [],
            matchedSpec
          );
          const candidateFields =
            replacementExtracted.length > 0
              ? replacementExtracted
              : currentPending.candidateFields.length === 1
                ? [
                    {
                      label: currentPending.candidateFields[0].label,
                      value: yn.remainder,
                    },
                  ]
                : [
                    {
                      label: currentPending.label,
                      value: yn.remainder,
                    },
                  ];
          const replacementItem: SaralPendingConfirmation = {
            fieldKey: currentPending.fieldKey,
            label:
              candidateFields.length === 1
                ? candidateFields[0].label
                : currentPending.label,
            displayValue: candidateFields.map((f) => f.value).join(', '),
            candidateFields,
          };
          const nextQueue = [replacementItem, ...restQueue];
          saralPendingQueueRef.current = nextQueue;
          setSaralPendingQueue(nextQueue);
          replyText = buildSaralConfirmationPrompt({
            fieldKey: replacementItem.fieldKey,
            label: replacementItem.label,
            value: replacementItem.displayValue,
            lang: currentLang,
          });
        } else {
          // Clear queue while re-asking the rejected field, and stash remaining items
          saralDeferredQueueRef.current = restQueue.filter(
            (item) => item.fieldKey !== currentPending.fieldKey
          );
          saralPendingQueueRef.current = [];
          setSaralPendingQueue([]);
          saralLastAskedFieldRef.current = matchedSpec;
          replyText = buildSaralRetryFieldPrompt(matchedSpec, currentLang);
        }

        const finalReply = simplifySpeechForSaral(replyText, currentLang);
        setMessages((prev) => {
          const withoutOld = prev.filter((m) => m.id !== userMsgId);
          return [
            ...withoutOld,
            {
              id: userMsgId,
              role: 'user',
              text: cleanText,
              status: 'sent',
              inputSource,
            },
            {
              id: replyMsgId,
              role: 'assistant',
              text: finalReply,
              language: replyLangBcp47,
              status: 'sent',
            },
          ];
        });
        setStatusText('Ready to listen');
        speakIfEnabled(finalReply, replyLangBcp47, replyMsgId);
        return;
      }

      // Detect spoken/typed language and switch the selected language button automatically if different
      const detectedLang = detectLanguageFromText(cleanText);
      const activeLanguages: LanguageCode[] =
        detectedLang && detectedLang !== selectedLanguages[0]
          ? [detectedLang]
          : selectedLanguages;
      if (detectedLang && detectedLang !== selectedLanguages[0]) {
        setSelectedLanguages([detectedLang]);
        showLanguageToast(detectedLang);
      }

      // Voice commands when the letter is ready (English & Hindi, whether hands-free is on or off)
      if (caseState?.ready && caseState.letter.trim()) {
        const readyCmd = parseReadyLetterCommand(cleanText);
        if (readyCmd) {
          const removeOptimisticUser = () => {
            if (!existingOptimisticUserId) return;
            setMessages((prev) =>
              prev.filter((m) => m.id !== existingOptimisticUserId)
            );
          };

          if (readyCmd.type === 'read') {
            removeOptimisticUser();
            const btn = document.querySelector(
              '[data-testid="read-letter-btn"]'
            ) as HTMLButtonElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'download') {
            removeOptimisticUser();
            const btn = document.querySelector(
              '[data-testid="pdf-letter-btn"]'
            ) as HTMLButtonElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'whatsapp') {
            saralAwaitingWhatsAppRef.current = false;
            setSaralAwaitingWhatsApp(false);
            removeOptimisticUser();
            const btn = document.querySelector(
              '[data-testid="whatsapp-letter-btn"]'
            ) as HTMLElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'start_again') {
            const btn = document.querySelector(
              '[data-testid="start-new-petition-btn"]'
            ) as HTMLButtonElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'change_field') {
            const matchedSel = findFieldSelectionInLetter(
              caseState.letter,
              caseState.fields,
              readyCmd.fieldQuery
            );
            if (matchedSel) {
              removeOptimisticUser();
              setExternalLetterSelection({
                selection: matchedSel,
                seq: Date.now(),
              });
              window.setTimeout(() => {
                void handleToggleVoiceEditRef.current(matchedSel, true);
              }, 50);
              return;
            }
          }
        }

        const checklistAction = parseChecklistVoiceCommand(cleanText);
        if (checklistAction) {
          if (existingOptimisticUserId) {
            setMessages((prev) =>
              prev.filter((m) => m.id !== existingOptimisticUserId)
            );
          }
          const { nextState, tickedItem, nextPendingItem } =
            applyChecklistVoiceAction(
              submissionChecklistRef.current,
              checklistAction
            );
          submissionChecklistRef.current = nextState;
          setSubmissionChecklist(nextState);

          const activeLang =
            bcp47ToLanguageCode(caseState.reply_language) ||
            activeLanguages[0] ||
            'hi';
          const replyBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(activeLang)?.bcp47 ||
            caseState.reply_language ||
            'hi-IN';
          const ackText = buildChecklistTickSpokenAck(
            activeLang,
            tickedItem,
            nextPendingItem
          );
          setStatusText(ackText);
          speakIfEnabled(ackText, replyBcp47, `checklist:${Date.now()}`);
          return;
        }

        if (awaitingFeedbackRef.current) {
          awaitingFeedbackRef.current = false;
          const fbLang: LanguageCode =
            activeLanguages[0] ||
            bcp47ToLanguageCode(caseState.reply_language) ||
            'hi';
          const fbBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(fbLang)?.bcp47 ||
            caseState.reply_language ||
            'hi-IN';
          const timeTakenSeconds = readyEffortSnapshotRef.current
            ? Math.round(readyEffortSnapshotRef.current.durationMs / 1000)
            : effortStartedAtRef.current !== null
              ? Math.round(
                  Math.max(0, Date.now() - effortStartedAtRef.current) / 1000
                )
              : 0;
          const voiceTurns = readyEffortSnapshotRef.current
            ? readyEffortSnapshotRef.current.voiceTurns
            : effortVoiceTurnsRef.current;

          const entry = createFeedbackEntry({
            rawFeedback: cleanText,
            caseState,
            language: fbLang,
            timeTakenSeconds,
            voiceTurns,
            saralMode: saralModeRef.current,
          });
          if (entry) {
            appendFeedbackEntry(entry);
          }

          const thankYouRaw = buildFeedbackThankYou(
            fbLang,
            isAllGoodFeedback(cleanText)
          );
          const thankYou = saralModeRef.current
            ? simplifySpeechForSaral(thankYouRaw, fbLang)
            : thankYouRaw;
          const userMsgId = existingOptimisticUserId || createId('user-fb');
          const replyMsgId = createId('arzi-fb-thanks');

          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: thankYou,
                language: fbBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Feedback saved — thank you!');
          speakIfEnabled(thankYou, fbBcp47, replyMsgId);
          return;
        }
      }

      // Politely redirect non-civic requests (e.g. "tell me a joke") or silence aloud
      if (isOffTopicUtterance(cleanText, Boolean(caseState))) {
        respondPoliteOffTopic(
          activeLanguages[0] || 'hi',
          false,
          cleanText,
          existingOptimisticUserId,
          inputSource
        );
        return;
      }

      lastUserStatementRef.current = cleanText;
      startEffortIfNeeded();
      if (inputSource === 'voice') {
        incrementEffortVoiceTurn();
      } else {
        effortUsedTypingRef.current = true;
      }
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      const userId = existingOptimisticUserId || createId('user');
      const pendingAssistantId = createId('arzi-pending');
      const todayDate = formatIndianDate(new Date());

      const userMsg: ChatMessage = {
        id: userId,
        role: 'user',
        text: cleanText,
        status: 'sending',
        inputSource,
      };
      const optimisticAssistantMsg: ChatMessage = {
        id: pendingAssistantId,
        role: 'assistant',
        text: 'Writing your letter…',
        isOptimistic: true,
        status: 'sending',
      };

      // Snapshot clean prior history before optimistic append
      const priorMessages = messages.filter(
        (m) => m.id !== userId && !m.isOptimistic && m.status !== 'error'
      );

      // Offline deterministic mode when Gemini is not available
      if (!hasGemini) {
        const offlineTurn = buildValidatedCaseTurn({
          latestUserUtterance: cleanText,
          priorCase: caseState,
          selectedLanguages: activeLanguages,
          todayDate,
          aiResult: null,
          forceTemplate: true,
        });
        const saralApplied = saralModeRef.current
          ? applySaralTurnResult(
              offlineTurn,
              caseState,
              activeLanguages,
              todayDate
            )
          : null;
        const nextCase = saralApplied ? saralApplied.caseState : offlineTurn.caseState;
        const nextReply = saralApplied ? saralApplied.replyText : offlineTurn.replyText;
        const nextLang = saralApplied
          ? saralApplied.replyLanguage
          : offlineTurn.replyLanguage;
        const effortLang =
          bcp47ToLanguageCode(nextLang) ||
          activeLanguages[0] ||
          'hi';
        const effortSpoken = !caseState?.ready
          ? finalizeEffortOnReady(nextCase, effortLang)
          : null;
        clearLetterEditTimer();
        lastCommittedLetterRef.current = nextCase.letter;
        setCaseState(nextCase);

        const assistantId = createId('arzi-offline');
        setMessages((prev) => {
          const withoutOld = prev.filter(
            (m) => m.id !== userId && m.status !== 'error'
          );
          return [
            ...withoutOld,
            { ...userMsg, status: 'sent' as const },
            {
              id: assistantId,
              role: 'assistant',
              text: nextReply,
              language: nextLang,
              status: 'sent' as const,
            },
          ];
        });
        setFallbackNotice(null);
        setShowTemplateFallback(false);
        setStatusText('Built from offline template');
        speakIfEnabled(
          saralModeRef.current
            ? nextReply
            : composeReadySpeech(nextReply, effortSpoken),
          nextLang,
          assistantId
        );
        return;
      }

      // Optimistically render user turn + drafting indicator immediately
      setMessages((prev) => {
        const withoutOld = prev.filter(
          (m) => m.id !== userId && m.status !== 'error'
        );
        return [...withoutOld, userMsg, optimisticAssistantMsg];
      });
      setIsBusy(true);

      const tryThink = () =>
        runGeminiThink(
          userMsg,
          priorMessages,
          caseState,
          pendingAssistantId,
          false,
          activeLanguages
        );

      try {
        try {
          await tryThink();
        } catch {
          // Retry once automatically on failure (including timeout) before falling back to template
          setStatusText('Retrying… Writing your letter…');
          await waitMs(400);
          await tryThink();
        }
      } catch {
        // Build letter automatically from 12-type offline template + collected fields
        const offlineTurn = buildValidatedCaseTurn({
          latestUserUtterance: cleanText,
          priorCase: caseState,
          selectedLanguages: activeLanguages,
          todayDate,
          aiResult: null,
          forceTemplate: true,
        });
        const saralApplied = saralModeRef.current
          ? applySaralTurnResult(
              offlineTurn,
              caseState,
              activeLanguages,
              todayDate
            )
          : null;
        const nextCase = saralApplied ? saralApplied.caseState : offlineTurn.caseState;
        const nextReply = saralApplied ? saralApplied.replyText : offlineTurn.replyText;
        const nextLang = saralApplied
          ? saralApplied.replyLanguage
          : offlineTurn.replyLanguage;
        const effortLang =
          bcp47ToLanguageCode(nextLang) ||
          activeLanguages[0] ||
          'hi';
        const effortSpoken = !caseState?.ready
          ? finalizeEffortOnReady(nextCase, effortLang)
          : null;

        clearLetterEditTimer();
        lastCommittedLetterRef.current = nextCase.letter;
        setCaseState(nextCase);

        const retryPrompt = getRetrySpokenMessage(activeLanguages, inputSource);
        const fallbackReplyId = createId('arzi-offline');
        // Keep user turn retryable + show friendly alert, while delivering the working offline template letter & next question
        setMessages((prev) =>
          prev
            .map((m) => {
              if (m.id === userId) {
                return { ...m, isOptimistic: false, status: 'error' as const };
              }
              if (m.id === pendingAssistantId) {
                return {
                  id: fallbackReplyId,
                  role: 'assistant' as const,
                  text: nextReply,
                  language: nextLang,
                  status: 'sent' as const,
                };
              }
              return m;
            })
        );
        setFallbackNotice(retryPrompt.text);
        setShowTemplateFallback(true);
        setStatusText('Built from offline template');
        speakIfEnabled(
          saralModeRef.current
            ? nextReply
            : composeReadySpeech(nextReply, effortSpoken),
          nextLang,
          fallbackReplyId
        );
      } finally {
        setIsBusy(false);
      }
    },
    [
      applySaralTurnResult,
      caseState,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      hasGemini,
      incrementEffortVoiceTurn,
      messages,
      respondPoliteOffTopic,
      runGeminiThink,
      selectedLanguages,
      showLanguageToast,
      speakIfEnabled,
      speakRetryPrompt,
      startEffortIfNeeded,
    ]
  );

  const handleUseTemplateFallback = useCallback(
    (explicitDocType?: DocType) => {
      startEffortIfNeeded();
      const statement = lastUserStatementRef.current;
      const chosenType =
        explicitDocType ||
        caseState?.doc_type ||
        detectDocTypeFromText(statement);
      const todayDate = formatIndianDate(new Date());
      const { caseState: templateCase, assistantReply } =
        buildTemplateFallbackCase(
          chosenType,
          statement,
          selectedLanguages,
          todayDate,
          caseState?.fields || []
        );
      const effortLang =
        bcp47ToLanguageCode(templateCase.reply_language) ||
        selectedLanguages[0] ||
        'hi';
      const effortSpoken = !caseState?.ready
        ? finalizeEffortOnReady(templateCase, effortLang)
        : null;

      clearLetterEditTimer();
      lastCommittedLetterRef.current = templateCase.letter;
      setCaseState(templateCase);
      setFallbackNotice(null);
      setShowTemplateFallback(false);

      const replyId = createId('arzi-template');
      setMessages((prev) => [
        ...prev.map((m) =>
          m.status === 'error' ? { ...m, status: 'sent' as const } : m
        ),
        {
          id: replyId,
          role: 'assistant',
          text: assistantReply,
          language: templateCase.reply_language,
          status: 'sent',
        },
      ]);
      setStatusText('Built from offline template');
      speakIfEnabled(
        composeReadySpeech(assistantReply, effortSpoken),
        templateCase.reply_language,
        replyId
      );
    },
    [
      caseState?.doc_type,
      caseState?.fields,
      caseState?.ready,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      selectedLanguages,
      speakIfEnabled,
      startEffortIfNeeded,
    ]
  );

  const handleRetryMessage = useCallback(
    (msg: ChatMessage) => {
      if (isBusy) return;
      void handleUserUtterance(msg.text, msg.id, msg.inputSource || 'text');
    },
    [handleUserUtterance, isBusy]
  );

  const handleToggleMic = async () => {
    if (isBusy) return;
    if (!isRecording) {
      startEffortIfNeeded();
    }
    stopSpeaking();
    setIsSpeaking(false);
    setFallbackNotice(null);
    setShowTemplateFallback(false);

    if (isRecording) {
      setIsRecording(false);
      setIsBusy(true);
      setStatusText('Processing your voice…');

      // Optimistic user bubble while speech is being transcribed
      const pendingVoiceId = createId('user-voice');
      setMessages((prev) => [
        ...prev,
        {
          id: pendingVoiceId,
          role: 'user',
          text: 'Transcribing your voice…',
          isOptimistic: true,
          status: 'sending',
        },
      ]);

      try {
        let transcript = '';
        if (browserRecRef.current) {
          const rec = browserRecRef.current;
          browserRecRef.current = null;
          rec.stop();
          transcript = await rec.resultPromise;
        } else if (recordingRef.current) {
          const rec = recordingRef.current;
          recordingRef.current = null;
          const wavBase64 = await rec.stop();
          transcript = await transcribeRecordedAudio(wavBase64);
        }

        if (transcript && transcript.trim()) {
          await handleUserUtterance(transcript, pendingVoiceId, 'voice');
        } else {
          respondPoliteOffTopic(
            selectedLanguages[0] || 'hi',
            true,
            undefined,
            pendingVoiceId,
            'voice'
          );
        }
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== pendingVoiceId));
        const errCode =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        const msg = err instanceof Error ? err.message : '';
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        if (/language-not-supported|not-supported/i.test(errCode || msg)) {
          // Silently switch this language to Gemini recording / typing without surfacing an error
          browserUnsupportedLangsRef.current.add(currentLang);
          setFallbackNotice(null);
          setShowTemplateFallback(false);
          if (hasGemini) {
            setStatusText('Ready to listen');
          } else {
            setStatusText('Type your problem below');
            setFocusTypingSignal((n) => n + 1);
          }
        } else if (/not-allowed|service-not-allowed|denied|permission/i.test(msg)) {
          switchToTypingFallback(
            'Microphone permission was denied. Switched to the typing box below — you can type your problem instead.'
          );
        } else if (/audio-capture|notfound|unavailable|getusermedia|secure context/i.test(msg)) {
          switchToTypingFallback(
            'Microphone is unavailable on this device. Switched to the typing box below — you can type your problem instead.'
          );
        } else if (/no speech|no-speech|transcribe_empty/i.test(msg)) {
          respondPoliteOffTopic(selectedLanguages[0] || 'hi', true);
        } else {
          const retryPrompt = getRetrySpokenMessage(selectedLanguages);
          setFallbackNotice(retryPrompt.text);
          setShowTemplateFallback(true);
          setStatusText(retryPrompt.text);
        }
      } finally {
        setIsBusy(false);
      }
      return;
    }

    const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
    const forceGeminiForLang =
      requiresGeminiSpeechInput(primaryLang) ||
      browserUnsupportedLangsRef.current.has(primaryLang);
    const useBrowserEngine =
      !forceGeminiForLang &&
      (settings.speechEngine === 'browser' ||
        (settings.speechEngine === 'auto' && !hasGemini)) &&
      isBrowserSpeechRecognitionSupported();

    if (!useBrowserEngine && !hasGemini) {
      // Never show an error when a language needs Gemini or SpeechRecognition is missing offline
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setStatusText('Type your problem below');
      setFocusTypingSignal((n) => n + 1);
      return;
    }

    try {
      if (useBrowserEngine) {
        browserRecRef.current = runBrowserSpeechRecognition(selectedLanguages);
      } else {
        recordingRef.current = await startMicRecording();
      }
      setIsRecording(true);
      setStatusText('Listening… speak naturally in your language');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/denied|notallowed|permission/i.test(msg)) {
        switchToTypingFallback(
          'Microphone permission was denied. Switched to the typing box below — you can type your problem instead.'
        );
      } else {
        switchToTypingFallback(
          'Microphone is unavailable on this device. Switched to the typing box below — you can type your problem instead.'
        );
      }
    }
  };

  const applyVoiceEdit = useCallback(
    async (spokenFix: string, sel: LetterSelection) => {
      if (!caseState) return;
      startEffortIfNeeded();
      incrementEffortVoiceTurn();
      const baseLetter = caseState.letter;
      const initialReplacement = spokenFix.trim();
      const noteId = createId('edit');
      const historyEditId = createId('user-edit');

      const buildLetterWith = (value: string) =>
        baseLetter.slice(0, sel.start) + value + baseLetter.slice(sel.end);

      // Optimistically splice spoken fix into the letter and chat log immediately
      clearLetterEditTimer();
      const initialLetter = buildLetterWith(initialReplacement);
      lastCommittedLetterRef.current = initialLetter;
      setCaseState((prev) =>
        prev ? { ...prev, letter: initialLetter } : prev
      );
      setMessages((prev) => [
        ...prev,
        {
          id: noteId,
          role: 'assistant',
          text: `✏️ ${sel.selectedText} → ${initialReplacement}`,
          isEditNote: true,
          isOptimistic: hasGemini,
        },
        {
          id: historyEditId,
          role: 'user',
          text: `Updated "${sel.selectedText}" in the letter to "${initialReplacement}".`,
          isOptimistic: hasGemini,
          status: hasGemini ? 'sending' : 'sent',
        },
      ]);

      if (!hasGemini) {
        setStatusText('Letter updated by voice');
        return;
      }

      let finalReplacement = initialReplacement;
      setIsRefiningEdit(true);
      setStatusText('Polishing correction in letter tone…');

      try {
        const res = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'voice_edit',
            model: settings.geminiModel,
            spokenFix,
            beforeText: sel.beforeText,
            selectedText: sel.selectedText,
            afterText: sel.afterText,
            letterLanguage: settings.letterLanguage,
            docType: caseState.doc_type,
            authority: caseState.authority,
          }),
        });

        const data = await res.json();
        if (
          res.ok &&
          typeof data?.replacement_text === 'string' &&
          data.replacement_text.trim()
        ) {
          finalReplacement = data.replacement_text.trim();
        }
      } catch {
        // Keep the optimistic spokenFix if voice_edit refinement fails
      } finally {
        setIsRefiningEdit(false);
      }

      if (finalReplacement !== initialReplacement) {
        const refinedLetter = buildLetterWith(finalReplacement);
        lastCommittedLetterRef.current = refinedLetter;
        setCaseState((prev) =>
          prev ? { ...prev, letter: refinedLetter } : prev
        );
      }

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === noteId) {
            return {
              ...m,
              text: `✏️ ${sel.selectedText} → ${finalReplacement}`,
              isOptimistic: false,
            };
          }
          if (m.id === historyEditId) {
            return {
              ...m,
              text: `Updated "${sel.selectedText}" in the letter to "${finalReplacement}".`,
              isOptimistic: false,
              status: 'sent',
            };
          }
          return m;
        })
      );
      setStatusText('Letter updated by voice');
    },
    [
      caseState,
      clearLetterEditTimer,
      hasGemini,
      incrementEffortVoiceTurn,
      settings.geminiModel,
      settings.letterLanguage,
      startEffortIfNeeded,
    ]
  );

  const handleManualLetterChange = useCallback(
    (nextLetter: string) => {
      setCaseState((prev) => (prev ? { ...prev, letter: nextLetter } : prev));
      clearLetterEditTimer();

      letterEditTimerRef.current = window.setTimeout(() => {
        letterEditTimerRef.current = null;
        if (nextLetter === lastCommittedLetterRef.current) return;
        lastCommittedLetterRef.current = nextLetter;
        setMessages((prev) => [
          ...prev,
          {
            id: createId('edit-letter'),
            role: 'assistant',
            text: '✏️ Letter updated',
            isEditNote: true,
          },
          {
            id: createId('user-letter-sync'),
            role: 'user',
            text: `I updated the letter text directly. Keep these changes in all future turns:\n\n${nextLetter}`,
            hiddenInChat: true,
            status: 'sent',
          },
        ]);
        setStatusText('Letter updated');
      }, 1500);
    },
    [clearLetterEditTimer]
  );

  const handleToggleVoiceEdit = async (
    selection: LetterSelection | null,
    bypassBusyCheck = false
  ) => {
    if (isBusy && !bypassBusyCheck) return;
    stopSpeaking();
    setIsSpeaking(false);
    setFallbackNotice(null);
    setShowTemplateFallback(false);

    if (isVoiceEditing) {
      setIsVoiceEditing(false);
      setIsBusy(true);
      setStatusText('Applying spoken correction…');
      const activeSel = pendingSelectionRef.current;
      pendingSelectionRef.current = null;

      try {
        let spokenFix = '';
        if (browserRecRef.current) {
          const rec = browserRecRef.current;
          browserRecRef.current = null;
          rec.stop();
          spokenFix = await rec.resultPromise;
        } else if (recordingRef.current) {
          const rec = recordingRef.current;
          recordingRef.current = null;
          const wavBase64 = await rec.stop();
          spokenFix = await transcribeRecordedAudio(wavBase64);
        }

        if (spokenFix && activeSel) {
          await applyVoiceEdit(spokenFix, activeSel);
        }
      } catch (err) {
        const errCode =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        const msg = err instanceof Error ? err.message : '';
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        if (/language-not-supported|not-supported/i.test(errCode || msg)) {
          browserUnsupportedLangsRef.current.add(currentLang);
          setFallbackNotice(null);
          setShowTemplateFallback(false);
          setStatusText('Ready to listen');
        } else {
          const retryPrompt = getRetrySpokenMessage(selectedLanguages);
          setFallbackNotice(retryPrompt.text);
          setShowTemplateFallback(false);
          setStatusText(retryPrompt.text);
        }
      } finally {
        setIsBusy(false);
      }
      return;
    }

    if (!selection) return;
    const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
    const forceGeminiForLang =
      requiresGeminiSpeechInput(primaryLang) ||
      browserUnsupportedLangsRef.current.has(primaryLang);
    const useBrowserEngine =
      !forceGeminiForLang &&
      (settings.speechEngine === 'browser' ||
        (settings.speechEngine === 'auto' && !hasGemini)) &&
      isBrowserSpeechRecognitionSupported();

    if (!useBrowserEngine && !hasGemini) {
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setStatusText('You can edit the letter text directly');
      return;
    }

    pendingSelectionRef.current = selection;
    try {
      if (useBrowserEngine) {
        browserRecRef.current = runBrowserSpeechRecognition(selectedLanguages);
      } else {
        recordingRef.current = await startMicRecording();
      }
      setIsVoiceEditing(true);
      setStatusText(`Speak replacement for "${selection.selectedText}"…`);
    } catch (err) {
      pendingSelectionRef.current = null;
      const msg = err instanceof Error ? err.message : '';
      if (/denied|notallowed|permission/i.test(msg)) {
        switchToTypingFallback(
          'Microphone permission was denied. You can edit the letter directly or type below.'
        );
      } else {
        switchToTypingFallback(
          'Microphone is unavailable on this device. You can edit the letter directly or type below.'
        );
      }
    }
  };

  handleToggleMicRef.current = handleToggleMic;
  handleToggleVoiceEditRef.current = handleToggleVoiceEdit;

  useEffect(() => {
    const canListen =
      isHandsFreeSupported &&
      handsFreeEnabled &&
      !handsFreePaused &&
      !isTabHidden &&
      !isRecording &&
      !isVoiceEditing &&
      !isBusy &&
      !isSpeaking;

    if (!canListen) {
      stopWakeListener();
      return;
    }

    stopWakeListener();
    resetHandsFreeInactivityTimer();
    setHandsFreeListening(true);
    wakeListenerRef.current = createWakeWordListener({
      selectedLanguages,
      shouldKeepListening: () =>
        isHandsFreeSupported &&
        handsFreeEnabledRef.current &&
        !handsFreePausedRef.current &&
        !isTabHiddenRef.current &&
        !isRecordingRef.current &&
        !isVoiceEditingRef.current &&
        !isBusyRef.current &&
        !isSpeakingRef.current,
      onPermissionDenied: () => {
        handsFreeEnabledRef.current = false;
        handsFreePausedRef.current = false;
        clearHandsFreeInactivityTimer();
        stopWakeListener();
        setHandsFreeEnabled(false);
        setHandsFreePaused(false);
      },
      onWake: () => {
        stopWakeListener();
        resetHandsFreeInactivityTimer();
        playSoftWakeChime();
        wakeTriggerTimerRef.current = window.setTimeout(() => {
          wakeTriggerTimerRef.current = null;
          if (
            !isRecordingRef.current &&
            !isBusyRef.current &&
            !isVoiceEditingRef.current
          ) {
            void handleToggleMicRef.current();
          }
        }, 160);
      },
    });

    return () => {
      stopWakeListener();
    };
  }, [
    clearHandsFreeInactivityTimer,
    handsFreeEnabled,
    handsFreePaused,
    isBusy,
    isHandsFreeSupported,
    isRecording,
    isSpeaking,
    isTabHidden,
    isVoiceEditing,
    resetHandsFreeInactivityTimer,
    selectedLanguages,
    stopWakeListener,
  ]);

  const handleToggleHandsFree = useCallback(async () => {
    if (!isHandsFreeSupported) return;

    if (handsFreeEnabledRef.current) {
      handsFreeEnabledRef.current = false;
      handsFreePausedRef.current = false;
      clearHandsFreeInactivityTimer();
      stopWakeListener();
      setHandsFreeEnabled(false);
      setHandsFreePaused(false);
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch {
        // Never show an error if mic permission is denied for optional hands-free
        return;
      }
    }

    handsFreeEnabledRef.current = true;
    handsFreePausedRef.current = false;
    setHandsFreeEnabled(true);
    setHandsFreePaused(false);
    resetHandsFreeInactivityTimer();
  }, [
    clearHandsFreeInactivityTimer,
    isHandsFreeSupported,
    resetHandsFreeInactivityTimer,
    stopWakeListener,
  ]);

  const handleResumeHandsFree = useCallback(() => {
    if (!isHandsFreeSupported || !handsFreeEnabledRef.current) return;
    handsFreePausedRef.current = false;
    setHandsFreePaused(false);
    resetHandsFreeInactivityTimer();
  }, [isHandsFreeSupported, resetHandsFreeInactivityTimer]);

  const handleToggleLanguage = (code: LanguageCode) => {
    if (languageToastTimerRef.current !== null) {
      window.clearTimeout(languageToastTimerRef.current);
      languageToastTimerRef.current = null;
    }
    setLanguageSwitchToast(null);
    setSelectedLanguages([code]);
  };

  const handleToggleSaralMode = useCallback(() => {
    const next = !saralModeRef.current;
    saralModeRef.current = next;
    setSaralMode(next);
    saveSaralMode(next);
    if (!next) {
      resetSaralTurnFlow();
    }
  }, [resetSaralTurnFlow]);

  const handleNewArzi = () => {
    clearDemoTimers();
    clearLetterEditTimer();
    resetEffortTracking();
    resetSaralTurnFlow();
    resetSubmissionChecklist();
    resetFeedbackFlow();
    lastCommittedLetterRef.current = '';
    lastUserStatementRef.current = '';
    recordingRef.current?.cancel();
    recordingRef.current = null;
    browserRecRef.current?.stop();
    browserRecRef.current = null;
    stopSpeaking();

    setIsRecording(false);
    setIsVoiceEditing(false);
    setIsRefiningEdit(false);
    setIsBusy(false);
    setIsSpeaking(false);
    setIsDemoRunning(false);
    setHasDemoSession(false);
    setMessages([]);
    setCaseState(null);
    setExternalLetterSelection(null);
    setFallbackNotice(null);
    setShowTemplateFallback(false);
    setResetSignal((n) => n + 1);
    setStatusText('Ready to listen');
  };

  const handleRunDemo = () => {
    clearDemoTimers();
    clearLetterEditTimer();
    resetEffortTracking();
    resetSaralTurnFlow();
    resetSubmissionChecklist();
    resetFeedbackFlow();
    startEffortIfNeeded();
    stopSpeaking();
    setFallbackNotice(null);
    setShowTemplateFallback(false);
    setIsRecording(false);
    setIsVoiceEditing(false);
    setIsBusy(false);
    setIsDemoRunning(true);
    setHasDemoSession(true);
    setSelectedLanguages(['hi']);
    scrollToConversation();

    const todayDate = formatIndianDate(new Date());
    const demoPartial = getDemoCasePartial(todayDate);
    const demoReady = getDemoCaseReady(todayDate);

    const turn1Id = createId('demo-u1');
    incrementEffortVoiceTurn();
    setMessages([
      {
        id: turn1Id,
        role: 'user',
        text: DEMO_CLEAN_TURN_1,
        demoSegments: DEMO_RAW_SEGMENTS,
        fadeFillers: false,
      },
    ]);
    lastCommittedLetterRef.current = demoPartial.letter;
    setCaseState(demoPartial);
    setStatusText('Demo: Cleaning spoken fillers and identifying office…');

    const t1 = window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) => (m.id === turn1Id ? { ...m, fadeFillers: true } : m))
      );
    }, 1100);

    const t1Remove = window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === turn1Id
            ? { ...m, demoSegments: undefined, fadeFillers: undefined }
            : m
        )
      );
    }, 1850);

    const t2 = window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: createId('demo-a1'),
          role: 'assistant',
          text: DEMO_ARZI_QUESTION,
          language: 'hi-IN',
        },
      ]);
      setStatusText('Demo: Arzi asks only for missing Pension ID & month…');
      speakIfEnabled(DEMO_ARZI_QUESTION, 'hi-IN', 'demo-question');
    }, 2400);

    const t3 = window.setTimeout(() => {
      incrementEffortVoiceTurn();
      setMessages((prev) => [
        ...prev,
        {
          id: createId('demo-u2'),
          role: 'user',
          text: DEMO_USER_ANSWER,
        },
      ]);
      setStatusText('Demo: Adding Pension ID BH-GPL-48213 & July 2026…');
    }, 5200);

    const t4 = window.setTimeout(() => {
      clearLetterEditTimer();
      const effortSpoken = finalizeEffortOnReady(demoReady, 'hi');
      lastCommittedLetterRef.current = demoReady.letter;
      setCaseState(demoReady);
      setMessages((prev) => [
        ...prev,
        {
          id: createId('demo-a2'),
          role: 'assistant',
          text: DEMO_ARZI_FINAL_REPLY,
          language: 'hi-IN',
        },
      ]);
      setStatusText('Demo complete — Letter is READY TO SIGN');
      setIsDemoRunning(false);
      if (saralModeRef.current) {
        saralAwaitingWhatsAppRef.current = true;
        setSaralAwaitingWhatsApp(true);
        speakIfEnabled(
          buildSaralReadySpeechAndReply(demoReady, 'hi'),
          'hi-IN',
          'demo-final-saral'
        );
      } else {
        speakIfEnabled(
          composeReadySpeech(DEMO_ARZI_FINAL_REPLY, effortSpoken),
          'hi-IN',
          'demo-final'
        );
      }
    }, 7000);

    demoTimersRef.current = [t1, t1Remove, t2, t3, t4];
  };

  const handleReadLetterAloud = () => {
    if (!caseState) return;
    const spokenLang: LanguageCode =
      selectedLanguages[0] ||
      bcp47ToLanguageCode(caseState.reply_language) ||
      'hi';
    const spokenBcp47 =
      LANGUAGE_OPTIONS_BY_CODE.get(spokenLang)?.bcp47 || 'hi-IN';

    if (saralModeRef.current) {
      const textToSpeak = buildSaralReadySpeechAndReply(caseState, spokenLang);
      saralAwaitingWhatsAppRef.current = true;
      setSaralAwaitingWhatsApp(true);
      setIsSpeaking(true);
      speakWithGemini({
        text: textToSpeak,
        lang: spokenBcp47,
        cacheKey: `saral-letter:${caseState.doc_type}:${spokenLang}:${textToSpeak.length}:${textToSpeak.slice(0, 80)}`,
        useGemini: hasGemini,
        slow: true,
        onEnd: () => setIsSpeaking(false),
      });
      return;
    }

    const summaryLang = bcp47ToLanguageCode(caseState.reply_language);
    const textToSpeak =
      caseState.summary_spoken?.trim() && summaryLang === spokenLang
        ? caseState.summary_spoken.trim()
        : buildLocalizedPlainSummary(caseState, spokenLang);
    setIsSpeaking(true);
    speakWithGemini({
      text: textToSpeak,
      lang: spokenBcp47,
      cacheKey: `letter:${caseState.doc_type}:${spokenLang}:${textToSpeak.length}:${textToSpeak.slice(0, 80)}`,
      useGemini: hasGemini,
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleToggleLetterLanguage = useCallback(
    async (useEnglish: boolean) => {
      const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
      const stateLangCode: LanguageCode =
        primaryLang === 'en' ? 'hi' : primaryLang;
      const nextSetting: AppSettings['letterLanguage'] = useEnglish
        ? 'en'
        : stateLangCode === 'hi'
          ? 'hi'
          : 'speaker';

      const nextSettings: AppSettings = {
        ...settings,
        letterLanguage: nextSetting,
      };
      setSettings(nextSettings);
      saveSettings(nextSettings);

      if (!caseState?.letter?.trim()) return;

      if (useEnglish && caseState.letterSource === 'template') {
        const rebuilt = buildTemplateLetter(
          caseState.doc_type,
          caseState.authority,
          caseState.fields,
          formatIndianDate(new Date())
        );
        lastCommittedLetterRef.current = rebuilt;
        setCaseState((prev) => (prev ? { ...prev, letter: rebuilt } : prev));
        return;
      }

      if (!hasGemini) return;

      const targetName = useEnglish
        ? 'English'
        : LANGUAGE_OPTIONS_BY_CODE.get(stateLangCode)?.name || 'Hindi';
      setIsTranslatingLetter(true);
      try {
        const res = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'translate_letter',
            model: settings.geminiModel,
            letter: caseState.letter,
            targetLanguage: targetName,
          }),
        });
        const data = await res.json();
        if (
          res.ok &&
          typeof data?.letter === 'string' &&
          data.letter.trim().length > 20
        ) {
          const translated = data.letter.trim();
          lastCommittedLetterRef.current = translated;
          setCaseState((prev) =>
            prev ? { ...prev, letter: translated } : prev
          );
        }
      } catch {
        // Preserve existing letter silently on transient network error
      } finally {
        setIsTranslatingLetter(false);
      }
    },
    [caseState, hasGemini, selectedLanguages, settings]
  );

  const handleToggleChecklistItem = useCallback((key: SubmissionChecklistKey) => {
    setSubmissionChecklist((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      submissionChecklistRef.current = next;
      return next;
    });
  }, []);

  const handleReadSubmissionGuideAloud = useCallback(() => {
    if (!caseState) return;
    const langCode: LanguageCode =
      selectedLanguages[0] ||
      bcp47ToLanguageCode(caseState.reply_language) ||
      'hi';
    const bcp47 =
      LANGUAGE_OPTIONS_BY_CODE.get(langCode)?.bcp47 ||
      caseState.reply_language ||
      'hi-IN';
    const guidance = buildSubmissionGuidance(caseState);
    const rawScript = buildSubmissionSpokenScript(
      guidance,
      langCode,
      submissionChecklistRef.current
    );
    const speechText = saralModeRef.current
      ? simplifySpeechForSaral(rawScript, langCode)
      : rawScript;
    setIsSpeaking(true);
    speakWithGemini({
      text: speechText,
      lang: bcp47,
      cacheKey: `submit-guide:${caseState.doc_type}:${langCode}:${saralModeRef.current ? 'saral' : 'std'}:${speechText.length}:${speechText.slice(0, 80)}`,
      useGemini: hasGemini,
      slow: saralModeRef.current,
      onEnd: () => setIsSpeaking(false),
    });
  }, [caseState, hasGemini, selectedLanguages]);

  const handleRecordSubmitted = useCallback(
    (channel: 'pdf' | 'whatsapp' = 'whatsapp') => {
      if (!caseState || !caseState.letter.trim()) return;
      saralAwaitingWhatsAppRef.current = false;
      setSaralAwaitingWhatsApp(false);
      setApplications((prev) => {
        const { list } = upsertSubmittedApplication(
          prev,
          caseState,
          hasDemoSession
        );
        saveApplications(list);
        return list;
      });

      if (!feedbackPromptedRef.current) {
        feedbackPromptedRef.current = true;
        awaitingFeedbackRef.current = true;
        const langCode: LanguageCode =
          selectedLanguages[0] ||
          bcp47ToLanguageCode(caseState.reply_language) ||
          'hi';
        const bcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(langCode)?.bcp47 ||
          caseState.reply_language ||
          'hi-IN';
        const rawPrompt = buildFeedbackPrompt(langCode);
        const promptText = saralModeRef.current
          ? simplifySpeechForSaral(rawPrompt, langCode)
          : rawPrompt;
        const replyId = createId('arzi-feedback-ask');

        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: 'assistant',
            text: promptText,
            language: bcp47,
            status: 'sent',
          },
        ]);
        setStatusText("Saved — tap the mic to share feedback or say 'all good'");

        const speakQuestion = () => {
          setIsSpeaking(true);
          speakWithGemini({
            text: promptText,
            lang: bcp47,
            cacheKey: `fb-ask:${langCode}:${saralModeRef.current ? 'saral' : 'std'}`,
            useGemini: hasGemini,
            slow: saralModeRef.current,
            onEnd: () => setIsSpeaking(false),
          });
        };

        if (channel === 'pdf') {
          if (feedbackTimerRef.current !== null) {
            window.clearTimeout(feedbackTimerRef.current);
          }
          feedbackTimerRef.current = window.setTimeout(() => {
            feedbackTimerRef.current = null;
            speakQuestion();
          }, 150);
        } else {
          speakQuestion();
        }
        return;
      }

      setStatusText('Saved to My applications (Submitted)');
    },
    [caseState, hasDemoSession, hasGemini, selectedLanguages]
  );

  const handleOpenApplication = useCallback(
    (app: SavedApplication) => {
      clearDemoTimers();
      clearLetterEditTimer();
      resetEffortTracking();
      resetSaralTurnFlow();
      resetSubmissionChecklist();
      resetFeedbackFlow();
      stopSpeaking();
      setIsSpeaking(false);
      setIsDemoRunning(false);
      setApplicationsOpen(false);

      const loadedCase: CaseState = {
        doc_type: app.doc_type,
        authority: app.authority,
        fields: app.fields,
        missing: [],
        ready: true,
        letter: app.letter,
        summary_spoken: app.summary_spoken,
        reply_language: app.reply_language || 'hi-IN',
      };
      lastCommittedLetterRef.current = loadedCase.letter;
      setCaseState(loadedCase);
      setMessages([
        {
          id: createId('arzi-load'),
          role: 'assistant',
          text: `Opened your saved application to ${app.authority} (${app.dateLabel}). You can listen to it, edit it by voice, or download it again.`,
          language: loadedCase.reply_language,
          status: 'sent',
        },
      ]);
      setStatusText('Loaded saved application');
      scrollToWorkspace();
    },
    [clearDemoTimers, clearLetterEditTimer, resetEffortTracking]
  );

  const handleDeleteApplication = useCallback((id: string) => {
    setApplications((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveApplications(next);
      return next;
    });
  }, []);

  const handleSimulateThirtyDays = useCallback(() => {
    setApplications((prev) => {
      const next = simulateThirtyDaysElapsed(prev);
      saveApplications(next);
      return next;
    });
  }, []);

  const handleStartFollowUp = useCallback(
    async (app: SavedApplication) => {
      clearDemoTimers();
      clearLetterEditTimer();
      resetEffortTracking();
      resetSaralTurnFlow();
      resetSubmissionChecklist();
      resetFeedbackFlow();
      startEffortIfNeeded();
      stopSpeaking();
      setIsSpeaking(false);
      setIsDemoRunning(false);
      setApplicationsOpen(false);
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      scrollToWorkspace();

      const todayDate = formatIndianDate(new Date());
      setApplications((prev) => {
        const next = prev.map((item) =>
          item.id === app.id
            ? {
                ...item,
                status: 'Follow-up drafted' as const,
                followUpStage: (item.followUpStage || 0) + 1,
              }
            : item
        );
        saveApplications(next);
        return next;
      });

      if (!hasGemini) {
        const offline = buildOfflineFollowUp(app, todayDate);
        const effortLang =
          bcp47ToLanguageCode(offline.caseState.reply_language) ||
          selectedLanguages[0] ||
          'hi';
        const effortSpoken = finalizeEffortOnReady(offline.caseState, effortLang);
        lastCommittedLetterRef.current = offline.caseState.letter;
        setCaseState(offline.caseState);
        const replyId = createId('arzi-followup');
        setMessages([
          {
            id: createId('user-followup'),
            role: 'user',
            text: offline.userText,
            status: 'sent',
          },
          {
            id: replyId,
            role: 'assistant',
            text: offline.assistantReply,
            language: offline.caseState.reply_language,
            status: 'sent',
          },
        ]);
        setStatusText('Follow-up letter ready to sign');
        speakIfEnabled(
          composeReadySpeech(offline.assistantReply, effortSpoken),
          offline.caseState.reply_language,
          replyId
        );
        return;
      }

      const seedCase: CaseState = {
        doc_type: app.doc_type,
        authority: app.authority,
        fields: app.fields,
        missing: [],
        ready: false,
        letter: app.letter,
        summary_spoken: app.summary_spoken,
        reply_language: app.reply_language || 'hi-IN',
      };
      const userId = createId('user-followup');
      const pendingAssistantId = createId('arzi-followup-pending');
      const userPrompt = buildFollowUpUserPrompt(app, todayDate);
      const userMsg: ChatMessage = {
        id: userId,
        role: 'user',
        text: userPrompt,
        status: 'sending',
      };
      const optimisticAssistant: ChatMessage = {
        id: pendingAssistantId,
        role: 'assistant',
        text:
          app.doc_type === 'rti_application'
            ? 'Drafting your RTI First Appeal under Section 19(1)…'
            : 'Drafting your reminder letter to the next higher officer…',
        isOptimistic: true,
        status: 'sending',
      };

      setCaseState(seedCase);
      setMessages([userMsg, optimisticAssistant]);
      setIsBusy(true);

      try {
        await runGeminiThink(userMsg, [], seedCase, pendingAssistantId, true);
      } catch {
        // Fall back seamlessly to local template if live Gemini call fails
        const offline = buildOfflineFollowUp(app, todayDate);
        const effortLang =
          bcp47ToLanguageCode(offline.caseState.reply_language) ||
          selectedLanguages[0] ||
          'hi';
        const effortSpoken = finalizeEffortOnReady(offline.caseState, effortLang);
        lastCommittedLetterRef.current = offline.caseState.letter;
        setCaseState(offline.caseState);
        const replyId = createId('arzi-followup-fallback');
        setMessages([
          { ...userMsg, isOptimistic: false, status: 'sent' },
          {
            id: replyId,
            role: 'assistant',
            text: offline.assistantReply,
            language: offline.caseState.reply_language,
            status: 'sent',
          },
        ]);
        setStatusText('Follow-up letter ready to sign');
        speakIfEnabled(
          composeReadySpeech(offline.assistantReply, effortSpoken),
          offline.caseState.reply_language,
          replyId
        );
      } finally {
        setIsBusy(false);
      }
    },
    [
      clearDemoTimers,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      hasGemini,
      resetEffortTracking,
      runGeminiThink,
      selectedLanguages,
      speakIfEnabled,
      startEffortIfNeeded,
    ]
  );

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const underHoodEffortLine = readyEffortSnapshot
    ? readyEffortSnapshot.headline
    : effortStartedAtRef.current !== null
      ? formatEffortHeadline(
          Math.max(0, Date.now() - effortStartedAtRef.current),
          effortTapCount,
          effortVoiceTurns
        )
      : null;

  const handleCloseFeedbackLog = useCallback(() => {
    if (typeof window !== 'undefined') {
      if (window.history?.replaceState) {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );
      } else {
        window.location.hash = '';
      }
    }
    setShowFeedbackLog(false);
  }, []);

  if (showFeedbackLog) {
    return <FeedbackLogView onBack={handleCloseFeedbackLog} />;
  }

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Header
        activeEngineLabel={activeEngineLabel}
        isDemoRunning={isDemoRunning}
        applicationsCount={applications.length}
        canInstallPwa={isInstallable}
        onRunDemo={handleRunDemo}
        onNewArzi={handleNewArzi}
        onOpenApplications={() => setApplicationsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onInstallPwa={() => {
          void installPwa();
        }}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <HeroShowcase
          onStartSpeaking={scrollToWorkspace}
          onRunDemo={handleRunDemo}
        />

        <div
          ref={workspaceRef}
          onClickCapture={handleWorkspaceClickCapture}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          <div
            ref={conversationPanelRef}
            className="min-w-0 scroll-mt-24 lg:col-span-5"
          >
            <ConversationPanel
              selectedLanguages={selectedLanguages}
              onToggleLanguage={handleToggleLanguage}
              languageSwitchToast={languageSwitchToast}
              messages={messages}
              isRecording={isRecording}
              isBusy={isBusy}
              isSpeaking={isSpeaking}
              statusText={statusText}
              fallbackNotice={fallbackNotice}
              showTemplateFallback={showTemplateFallback}
              onToggleMic={handleToggleMic}
              onSendText={(text) => {
                void handleUserUtterance(text, undefined, 'text');
              }}
              onRetryMessage={handleRetryMessage}
              onUseTemplateFallback={handleUseTemplateFallback}
              onStopSpeaking={() => {
                stopSpeaking();
                setIsSpeaking(false);
              }}
              focusTypingSignal={focusTypingSignal}
              resetSignal={resetSignal}
              isHandsFreeSupported={isHandsFreeSupported}
              handsFreeEnabled={handsFreeEnabled}
              handsFreePaused={handsFreePaused}
              handsFreeListening={handsFreeListening}
              onToggleHandsFree={() => {
                void handleToggleHandsFree();
              }}
              onResumeHandsFree={handleResumeHandsFree}
              saralMode={saralMode}
              onToggleSaralMode={handleToggleSaralMode}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
            <CaseCard
              caseState={caseState}
              dictionaryContext={dictionaryContext}
              effortLine={underHoodEffortLine}
              saralMode={saralMode}
            />
            <LetterCard
              letter={caseState?.letter || ''}
              summarySpoken={caseState?.summary_spoken || ''}
              replyLanguage={caseState?.reply_language || 'hi-IN'}
              selectedLanguage={selectedLanguages[0] || 'hi'}
              letterLanguageSetting={settings.letterLanguage}
              isTranslatingLetter={isTranslatingLetter}
              letterSource={caseState?.letterSource}
              isReady={Boolean(caseState?.ready)}
              isVoiceEditing={isVoiceEditing}
              isRefiningEdit={isRefiningEdit}
              isBusy={isBusy}
              externalSelection={externalLetterSelection}
              effortSnapshot={readyEffortSnapshot}
              saralMode={saralMode}
              onChangeLetter={handleManualLetterChange}
              onToggleLetterLanguage={(useEnglish) => {
                void handleToggleLetterLanguage(useEnglish);
              }}
              onReadAloud={handleReadLetterAloud}
              onToggleVoiceEdit={handleToggleVoiceEdit}
              onRecordSubmitted={handleRecordSubmitted}
            />
            {caseState?.ready && caseState.letter.trim() && (
              <WhereToSubmitCard
                caseState={caseState}
                selectedLanguage={selectedLanguages[0] || 'hi'}
                checklist={submissionChecklist}
                onToggleChecklistItem={handleToggleChecklistItem}
                onReadAloud={handleReadSubmissionGuideAloud}
              />
            )}
          </div>
        </div>

        <StorySections
          onStartSpeaking={scrollToWorkspace}
          onRunDemo={handleRunDemo}
        />
      </main>

      <ApplicationsDrawer
        open={applicationsOpen}
        applications={applications}
        isDemoMode={hasDemoSession}
        isBusy={isBusy}
        onClose={() => setApplicationsOpen(false)}
        onOpenApplication={handleOpenApplication}
        onStartFollowUp={(app) => {
          void handleStartFollowUp(app);
        }}
        onDeleteApplication={handleDeleteApplication}
        onSimulateThirtyDays={handleSimulateThirtyDays}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSave={handleSaveSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
