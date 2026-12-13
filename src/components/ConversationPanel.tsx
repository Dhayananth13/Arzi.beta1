import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Send,
  Volume2,
  RotateCcw,
  FileText,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  ChatMessage,
  DocType,
  LANGUAGE_OPTIONS,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  PRIMARY_LANGUAGE_CODES,
  isRtlText,
  isUrduLanguage,
} from '../types';
import { TEMPLATE_FALLBACK_OPTIONS } from '../utils/templates';

const EMPTY_CHAT_GREETINGS: Record<LanguageCode, string> = {
  hi: 'नमस्ते! अपनी समस्या बोलकर बताएं',
  en: 'Hello! Tell me your problem in your own words',
  ta: 'வணக்கம்! உங்கள் பிரச்சனையைச் சொல்லுங்கள்',
  bn: 'নমস্কার! আপনার সমস্যার কথা বলুন',
  te: 'నమస్కారం! మీ సమస్యను చెప్పండి',
  mr: 'नमस्कार! तुमची अडचण बोलून सांगा',
  kn: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಹೇಳಿ',
  ml: 'നമസ്കാരം! നിങ്ങളുടെ പ്രശ്നം പറയൂ',
  gu: 'નમસ્તે! તમારી સમસ્યા બોલીને જણાવો',
  pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਆਪਣੀ ਸਮੱਸਿਆ ਬੋਲ ਕੇ ਦੱਸੋ',
  or: 'ନମସ୍କାର! ଆପଣଙ୍କ ଅସୁବିଧା କୁହନ୍ତୁ',
  as: 'নমস্কাৰ! আপোনাৰ সমস্যাৰ কথা কওক',
  ur: 'آداب! اپنا مسئلہ بتائیے',
};

interface ConversationPanelProps {
  selectedLanguages: LanguageCode[];
  onToggleLanguage: (code: LanguageCode) => void;
  languageSwitchToast?: string | null;
  messages: ChatMessage[];
  isRecording: boolean;
  isBusy: boolean;
  isSpeaking: boolean;
  statusText: string;
  fallbackNotice: string | null;
  showTemplateFallback?: boolean;
  onToggleMic: () => void;
  onSendText: (text: string) => void;
  onRetryMessage?: (msg: ChatMessage) => void;
  onUseTemplateFallback?: (docType?: DocType) => void;
  onStopSpeaking: () => void;
  focusTypingSignal?: number;
  resetSignal?: number;
  isHandsFreeSupported?: boolean;
  handsFreeEnabled?: boolean;
  handsFreePaused?: boolean;
  handsFreeListening?: boolean;
  onToggleHandsFree?: () => void;
  onResumeHandsFree?: () => void;
  saralMode?: boolean;
  onToggleSaralMode?: () => void;
}

export function ConversationPanel({
  selectedLanguages,
  onToggleLanguage,
  languageSwitchToast = null,
  messages,
  isRecording,
  isBusy,
  isSpeaking,
  statusText,
  fallbackNotice,
  showTemplateFallback = false,
  onToggleMic,
  onSendText,
  onRetryMessage,
  onUseTemplateFallback,
  onStopSpeaking,
  focusTypingSignal = 0,
  resetSignal = 0,
  isHandsFreeSupported = false,
  handsFreeEnabled = false,
  handsFreePaused = false,
  handsFreeListening = false,
  onToggleHandsFree,
  onResumeHandsFree,
  saralMode = false,
  onToggleSaralMode,
}: ConversationPanelProps) {
  const [typedInput, setTypedInput] = useState('');
  const [highlightTypingBox, setHighlightTypingBox] = useState(false);
  const [moreLanguagesOpen, setMoreLanguagesOpen] = useState(false);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastFocusedReplyIdRef = useRef<string | null>(null);
  const primaryLangCode: LanguageCode = selectedLanguages[0] || 'hi';
  const primaryLangOption = LANGUAGE_OPTIONS_BY_CODE.get(primaryLangCode);

  const visibleChipLanguages = useMemo(() => {
    const primaryList = PRIMARY_LANGUAGE_CODES.map((code) =>
      LANGUAGE_OPTIONS_BY_CODE.get(code)
    ).filter((opt): opt is NonNullable<typeof opt> => Boolean(opt));
    if (
      primaryLangOption &&
      !PRIMARY_LANGUAGE_CODES.includes(primaryLangCode)
    ) {
      return [...primaryList, primaryLangOption];
    }
    return primaryList;
  }, [primaryLangCode, primaryLangOption]);

  const visibleMessages = useMemo(
    () => messages.filter((m) => !m.hiddenInChat),
    [messages]
  );

  useEffect(() => {
    const el = threadRef.current;
    if (!el || visibleMessages.length === 0) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [visibleMessages, isBusy]);

  // Auto-grow Flow-ready textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 84), 200)}px`;
  }, [typedInput]);

  // Auto-focus Flow-ready textarea after each completed Arzi reply
  useEffect(() => {
    if (isRecording || isBusy) return;
    const latestAssistant = [...visibleMessages]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.isEditNote && !m.isOptimistic);

    if (
      latestAssistant &&
      latestAssistant.id !== lastFocusedReplyIdRef.current
    ) {
      lastFocusedReplyIdRef.current = latestAssistant.id;
      if (typeof document !== 'undefined' && !document.querySelector('[role="dialog"]')) {
        textareaRef.current?.focus({ preventScroll: true });
      }
    }
  }, [visibleMessages, isRecording, isBusy]);

  // Automatically switch focus to typing box when microphone is denied or unavailable
  useEffect(() => {
    if (focusTypingSignal === 0) return;
    setHighlightTypingBox(true);
    const el = textareaRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
    const timer = window.setTimeout(() => setHighlightTypingBox(false), 2500);
    return () => window.clearTimeout(timer);
  }, [focusTypingSignal]);

  // Clear unsent typed input when user clicks "Start new petition"
  useEffect(() => {
    if (resetSignal === 0) return;
    setTypedInput('');
    setHighlightTypingBox(false);
  }, [resetSignal]);

  const submitMessage = () => {
    const trimmed = typedInput.trim();
    if (!trimmed || isBusy || isRecording) return;
    setTypedInput('');
    onSendText(trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitMessage();
    }
  };

  return (
    <section
      aria-label="Voice conversation"
      className="no-print flex flex-col rounded-2xl border-2 border-[#1d2a4d]/15 bg-[#fffdf8] shadow-sm"
    >
      {/* Language Chips */}
      <div className="border-b border-[#1d2a4d]/10 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[#1d2a4d]/75">
            Speak in / भाषा चुनें
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {onToggleSaralMode && (
              <button
                type="button"
                role="switch"
                aria-checked={saralMode}
                data-testid="saral-mode-toggle"
                onClick={onToggleSaralMode}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  saralMode
                    ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                    : 'border-[#1d2a4d]/20 bg-[#f6f1e7] text-[#1d2a4d] hover:border-[#1d2a4d]/50'
                }`}
              >
                <span>Saral mode / सरल मोड</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    saralMode ? 'bg-[#b3261e]' : 'bg-[#1d2a4d]/25'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      saralMode ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            )}
            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1d2a4d]/10 px-3 py-1 text-xs font-semibold text-[#1d2a4d] hover:bg-[#1d2a4d]/20"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stop voice</span>
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {visibleChipLanguages.map((lang) => {
            const active = primaryLangCode === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                data-testid={`lang-chip-${lang.code}`}
                onClick={() => {
                  onToggleLanguage(lang.code);
                  setMoreLanguagesOpen(false);
                }}
                aria-pressed={active}
                className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                    : 'border-[#1d2a4d]/20 bg-[#f6f1e7] text-[#1d2a4d] hover:border-[#1d2a4d]/50'
                }`}
              >
                <span dir={lang.rtl ? 'rtl' : undefined}>{lang.nativeName}</span>
                {lang.nativeName !== lang.name && (
                  <span className={`ml-1.5 text-xs ${active ? 'text-white/80' : 'text-[#1d2a4d]/65'}`}>
                    {lang.name}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            data-testid="more-languages-btn"
            aria-expanded={moreLanguagesOpen}
            onClick={() => setMoreLanguagesOpen((prev) => !prev)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
              moreLanguagesOpen
                ? 'border-[#1d2a4d] bg-[#1d2a4d]/10 text-[#1d2a4d]'
                : 'border-[#1d2a4d]/20 bg-white text-[#1d2a4d] hover:border-[#1d2a4d]/50'
            }`}
          >
            <span>More languages / और भाषाएँ</span>
            {moreLanguagesOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {moreLanguagesOpen && (
          <div
            data-testid="all-languages-grid"
            className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7]/75 p-2.5 sm:grid-cols-3"
          >
            {LANGUAGE_OPTIONS.map((lang) => {
              const active = primaryLangCode === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  data-testid={`lang-grid-${lang.code}`}
                  onClick={() => {
                    onToggleLanguage(lang.code);
                    setMoreLanguagesOpen(false);
                  }}
                  aria-pressed={active}
                  className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                      : 'border-[#1d2a4d]/15 bg-white text-[#1d2a4d] hover:border-[#1d2a4d]/45'
                  }`}
                >
                  <span dir={lang.rtl ? 'rtl' : undefined} className="truncate">
                    {lang.nativeName}
                  </span>
                  {lang.nativeName !== lang.name && (
                    <span
                      className={`shrink-0 text-xs ${
                        active ? 'text-white/80' : 'text-[#1d2a4d]/60'
                      }`}
                    >
                      {lang.name}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {languageSwitchToast && (
          <div
            role="status"
            aria-live="polite"
            data-testid="language-switch-toast"
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[#1d2a4d]/20 bg-[#f6f1e7] px-3 py-1 text-xs font-semibold text-[#1d2a4d]"
          >
            <span>{languageSwitchToast}</span>
          </div>
        )}
      </div>

      {/* Chat Thread */}
      <div
        ref={threadRef}
        className="flex min-h-[160px] max-h-[260px] flex-1 flex-col gap-3.5 overflow-y-auto p-4 sm:min-h-[240px] sm:max-h-[420px] sm:p-5"
      >
        {visibleMessages.length === 0 ? (
          <div className="my-auto rounded-2xl border-2 border-dashed border-[#1d2a4d]/15 bg-[#f6f1e7]/60 p-5 text-center sm:p-6">
            <p
              data-testid="empty-chat-greeting"
              dir={primaryLangOption?.rtl ? 'rtl' : undefined}
              className="text-lg font-bold text-[#1d2a4d]"
            >
              {EMPTY_CHAT_GREETINGS[primaryLangCode] || EMPTY_CHAT_GREETINGS.hi}
            </p>
            <p className="mt-1.5 text-base text-[#1d2a4d]/80">
              {saralMode
                ? 'Tap the big red button below and tell us your problem in your own words. No typing needed.'
                : 'Tap the big red button below and explain your problem in your own words. No typing needed.'}
            </p>
            {!saralMode && (
              <p className="mt-3 text-sm text-[#1d2a4d]/65">
                Or tap <strong className="text-[#b3261e]">▶ Demo</strong> above to watch a sample pension petition.
              </p>
            )}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            if (msg.isEditNote) {
              return (
                <div
                  key={msg.id}
                  className={`max-w-full self-center break-words rounded-xl border border-[#1d2a4d]/20 bg-[#f6f1e7] px-4 py-2 text-center text-sm font-medium text-[#1d2a4d] transition-opacity ${
                    msg.isOptimistic ? 'opacity-75' : ''
                  }`}
                >
                  {msg.text}
                  {msg.isOptimistic && (
                    <span className="ml-2 text-xs text-[#1d2a4d]/60">
                      (refining…)
                    </span>
                  )}
                </div>
              );
            }

            const isUser = msg.role === 'user';
            const isFailed = msg.status === 'error';
            const isPending = Boolean(msg.isOptimistic || msg.status === 'sending');
            return (
              <div
                key={msg.id}
                className={`max-w-[90%] break-words rounded-2xl px-4 py-3 text-base leading-relaxed shadow-xs transition-opacity ${
                  isUser
                    ? isFailed
                      ? 'self-end rounded-br-sm border-2 border-[#b3261e] bg-[#1d2a4d]/90 text-white'
                      : 'self-end rounded-br-sm bg-[#1d2a4d] text-white'
                    : 'self-start rounded-bl-sm border border-[#1d2a4d]/20 bg-[#f6f1e7] text-[#1d2a4d]'
                } ${isPending ? 'opacity-80' : ''}`}
              >
                <div className="mb-1 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-wider opacity-70">
                  <span>{isUser ? 'Citizen / आप' : 'Arzi / अर्ज़ी'}</span>
                  {isPending && !isFailed && (
                    <span className="inline-flex items-center gap-1 font-medium normal-case tracking-normal">
                      {!isUser && (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      )}
                      <span>{isUser ? 'Sending…' : 'Writing…'}</span>
                    </span>
                  )}
                </div>

                {msg.demoSegments ? (
                  <p className="text-base leading-relaxed">
                    {msg.demoSegments.map((seg, idx) =>
                      seg.isFiller ? (
                        <span
                          key={idx}
                          className={`filler-strike mx-0.5 rounded bg-red-100 px-1 text-sm font-semibold ${
                            msg.fadeFillers ? 'filler-faded' : ''
                          }`}
                        >
                          {seg.text}
                        </span>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      )
                    )}
                  </p>
                ) : (
                  <p
                    dir={isRtlText(msg.text, msg.language) ? 'rtl' : undefined}
                    className="whitespace-pre-wrap text-base leading-relaxed"
                  >
                    {msg.text}
                  </p>
                )}

                {isFailed && onRetryMessage && (
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onRetryMessage(msg)}
                      disabled={isBusy}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white px-3 py-1 text-xs font-bold text-[#b3261e] hover:bg-red-50 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Big Red Mic Button & Status */}
      <div className="border-t border-[#1d2a4d]/10 bg-[#f6f1e7]/55 px-4 py-5">
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex items-center justify-center">
            {isRecording && (
              <span
                aria-hidden="true"
                className={`animate-ping rounded-full bg-[#b3261e]/25 absolute ${
                  saralMode ? 'h-36 w-36' : 'h-28 w-28'
                }`}
              />
            )}
            <button
              type="button"
              data-testid="mic-button"
              onClick={onToggleMic}
              disabled={isBusy}
              aria-label={isRecording ? 'Stop recording' : 'Start speaking'}
              className={`relative flex items-center justify-center rounded-full border-4 border-white text-white shadow-lg transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${
                saralMode ? 'h-32 w-32' : 'h-24 w-24'
              } ${
                isRecording
                  ? 'bg-[#1d2a4d] ring-4 ring-[#b3261e]'
                  : 'bg-[#b3261e] hover:bg-[#961f18]'
              }`}
            >
              {isRecording ? (
                <Square
                  className={saralMode ? 'h-11 w-11 fill-current' : 'h-9 w-9 fill-current'}
                  aria-hidden="true"
                />
              ) : (
                <Mic
                  className={saralMode ? 'h-14 w-14' : 'h-11 w-11'}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <div className="text-center">
            <p className="text-base font-bold text-[#1d2a4d]">
              {isRecording
                ? 'सुन रहे हैं… रोकने के लिए दबाएं · Tap to stop'
                : 'बोलने के लिए दबाएं · Tap to speak'}
            </p>
            <p
              aria-live="polite"
              data-testid="conversation-status"
              className="mt-1 inline-flex min-h-[20px] items-center justify-center gap-1.5 text-sm font-medium text-[#1d2a4d]/75"
            >
              {isBusy && (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[#b3261e]"
                  aria-hidden="true"
                />
              )}
              <span>{statusText}</span>
            </p>
          </div>

          {isHandsFreeSupported && onToggleHandsFree && (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                role="switch"
                aria-checked={handsFreeEnabled}
                data-testid="hands-free-toggle"
                onClick={onToggleHandsFree}
                className={`inline-flex min-h-[38px] items-center gap-2.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  handsFreeEnabled
                    ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                    : 'border-[#1d2a4d]/20 bg-[#fffdf8] text-[#1d2a4d] hover:border-[#1d2a4d]/45'
                }`}
              >
                <span>Hands-free: say &apos;Arzi&apos;</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    handsFreeEnabled ? 'bg-[#b3261e]' : 'bg-[#1d2a4d]/25'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      handsFreeEnabled ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>

              {handsFreeEnabled && handsFreePaused && (
                <button
                  type="button"
                  data-testid="hands-free-paused"
                  onClick={onResumeHandsFree}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#1d2a4d]/20 bg-[#fffdf8] px-3 py-1 text-xs font-semibold text-[#b3261e] hover:border-[#b3261e]/50"
                >
                  <span>Hands-free paused, tap to resume</span>
                </button>
              )}

              {handsFreeEnabled && !handsFreePaused && handsFreeListening && (
                <div
                  data-testid="hands-free-listening"
                  aria-live="polite"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1d2a4d]/75"
                >
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#b3261e] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#b3261e]" />
                  </span>
                  <span>Listening for &apos;Arzi&apos;…</span>
                </div>
              )}
            </div>
          )}

          {fallbackNotice && (
            <div
              role="alert"
              className="w-full rounded-xl border border-[#1d2a4d]/20 bg-[#fffdf8] px-3.5 py-3 text-center text-sm text-[#1d2a4d] shadow-xs"
            >
              <p className="font-semibold">{fallbackNotice}</p>
              {showTemplateFallback && onUseTemplateFallback && (
                <div className="mt-2.5 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    data-testid="use-template-fallback-btn"
                    onClick={() => onUseTemplateFallback()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1d2a4d] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#141e38]"
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    <span>Use a ready letter template</span>
                  </button>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {TEMPLATE_FALLBACK_OPTIONS.map((opt) => (
                      <button
                        key={opt.docType}
                        type="button"
                        onClick={() => onUseTemplateFallback(opt.docType)}
                        className="min-h-[36px] rounded-lg border border-[#1d2a4d]/20 bg-[#f6f1e7] px-2.5 py-1 text-xs font-semibold text-[#1d2a4d] hover:border-[#1d2a4d]/50"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Flow-ready dictation & typing box (hidden in Saral mode) */}
          {!saralMode && (
            <form
              onSubmit={handleSubmit}
              data-testid="wispr-flow-box"
              className="mt-2 w-full"
            >
              <label
                htmlFor="flow-input"
                className="mb-1.5 block text-left text-xs font-bold uppercase tracking-wider text-[#1d2a4d]"
              >
                Speak with Wispr Flow, or type
              </label>
              <div className="flex items-end gap-2">
                <textarea
                  ref={textareaRef}
                  id="flow-input"
                  data-testid="flow-input"
                  rows={3}
                  dir={
                    isUrduLanguage(primaryLangCode) || isRtlText(typedInput)
                      ? 'rtl'
                      : undefined
                  }
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  disabled={isBusy || isRecording}
                  placeholder="Hold your Wispr Flow shortcut and speak, or type here…"
                  className={`min-h-[84px] min-w-0 max-h-[200px] flex-1 resize-none overflow-y-auto rounded-xl border-2 bg-white px-3.5 py-2.5 text-base leading-relaxed text-[#1d2a4d] placeholder:text-[#1d2a4d]/45 focus:border-[#1d2a4d] focus:outline-none transition-shadow ${
                    highlightTypingBox
                      ? 'border-[#b3261e] ring-4 ring-[#b3261e]/25'
                      : 'border-[#1d2a4d]/25'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!typedInput.trim() || isBusy || isRecording}
                  aria-label="Send message"
                  className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl bg-[#1d2a4d] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#141e38] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-left text-xs text-[#1d2a4d]/70">
                Have Wispr Flow installed? Hold your Flow shortcut and speak — it writes clean text here.
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
