import {
  Building2,
  Check,
  ExternalLink,
  FileCheck2,
  Globe,
  MapPin,
  Volume2,
} from 'lucide-react';
import { CaseState, LanguageCode, isUrduLanguage } from '../types';
import {
  SUBMISSION_CHECKLIST_ITEMS,
  SubmissionChecklistKey,
  SubmissionChecklistState,
  buildSubmissionGuidance,
} from '../utils/submissionGuide';

interface WhereToSubmitCardProps {
  caseState: CaseState;
  selectedLanguage?: LanguageCode;
  checklist: SubmissionChecklistState;
  onToggleChecklistItem: (key: SubmissionChecklistKey) => void;
  onReadAloud: () => void;
}

export function WhereToSubmitCard({
  caseState,
  selectedLanguage = 'hi',
  checklist,
  onToggleChecklistItem,
  onReadAloud,
}: WhereToSubmitCardProps) {
  const guidance = buildSubmissionGuidance(caseState);
  const completedCount = SUBMISSION_CHECKLIST_ITEMS.filter(
    (item) => checklist[item.key]
  ).length;

  return (
    <section
      data-testid="where-to-submit-card"
      aria-label="Where to submit"
      className="no-print min-w-0 rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] p-4 shadow-md sm:p-6"
    >
      {/* Header + Read this to me button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1d2a4d]/10 pb-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-lg font-bold text-[#1d2a4d]">
            Where to submit / कहाँ जमा करें
          </h3>
          <p className="text-xs font-medium text-[#1d2a4d]/70">
            {guidance.docLabel} · Next steps after your letter is ready
          </p>
        </div>

        <button
          type="button"
          data-testid="read-submission-guide-btn"
          onClick={onReadAloud}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#1d2a4d] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#141e38]"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>Read this to me</span>
        </button>
      </div>

      {/* Office + Place + What to carry + Online filing */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[#f6f1e7]/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1d2a4d]/65">
            <Building2 className="h-3.5 w-3.5 text-[#1d2a4d]" aria-hidden="true" />
            <span>Office to submit to</span>
          </div>
          <p
            data-testid="submission-office-title"
            className="mt-1 text-sm font-bold text-[#1d2a4d]"
          >
            {guidance.officeTitle}
          </p>
          {!guidance.isUnknownOffice &&
            guidance.fullAddressedOffice !== guidance.officeTitle && (
              <p className="mt-0.5 text-xs text-[#1d2a4d]/75">
                Addressed as: {guidance.fullAddressedOffice}
              </p>
            )}
        </div>

        <div className="rounded-xl bg-[#f6f1e7]/80 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1d2a4d]/65">
            <MapPin className="h-3.5 w-3.5 text-[#b3261e]" aria-hidden="true" />
            <span>Where to find it</span>
          </div>
          <p
            data-testid="submission-typical-place"
            className="mt-1 text-sm font-semibold text-[#1d2a4d]"
          >
            {guidance.typicalPlace}
          </p>
        </div>

        <div className="rounded-xl border border-[#1d2a4d]/12 bg-white p-3.5 sm:col-span-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1d2a4d]/65">
            <FileCheck2 className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
            <span>What to carry</span>
          </div>
          <ul
            data-testid="submission-carry-list"
            className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#1d2a4d]"
          >
            {guidance.whatToCarry.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[#1d2a4d]/12 bg-white p-3.5 sm:col-span-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#1d2a4d]/65">
            <Globe className="h-3.5 w-3.5 text-[#1d2a4d]" aria-hidden="true" />
            <span>File online?</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            {guidance.onlinePortal && (
              <a
                data-testid="submission-online-link"
                href={guidance.onlinePortal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#1d2a4d]/25 bg-[#f6f1e7] px-3 py-1.5 text-xs font-bold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#ede5d5]"
              >
                <span>{guidance.onlinePortal.name}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <p className="text-sm text-[#1d2a4d]/85">{guidance.onlineNote}</p>
          </div>
        </div>
      </div>

      {/* Submission Checklist (tap or tick by voice: "done", "हो गया") */}
      <div
        data-testid="submission-checklist"
        className="mt-4 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7] p-3.5"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#1d2a4d]">
            Submission Checklist ({completedCount}/{SUBMISSION_CHECKLIST_ITEMS.length})
          </div>
          <p className="text-xs font-medium text-[#1d2a4d]/70">
            Say &ldquo;done&rdquo; or &ldquo;हो गया&rdquo; to tick the next step by voice
          </p>
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SUBMISSION_CHECKLIST_ITEMS.map((item) => {
            const checked = checklist[item.key];
            return (
              <label
                key={item.key}
                data-testid={`checklist-item-${item.key}`}
                className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                  checked
                    ? 'border-[#166534]/40 bg-emerald-50 text-[#166534]'
                    : 'border-[#1d2a4d]/15 bg-white text-[#1d2a4d] hover:border-[#1d2a4d]/35'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleChecklistItem(item.key)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                    checked
                      ? 'border-[#166534] bg-[#166534] text-white'
                      : 'border-[#1d2a4d]/35 bg-white'
                  }`}
                >
                  {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className={checked ? 'line-through' : ''}>
                  {item.label}
                </span>
                {selectedLanguage !== 'en' && (
                  <span
                    dir={isUrduLanguage(selectedLanguage) ? 'rtl' : undefined}
                    className="ml-auto text-xs font-normal opacity-75"
                  >
                    {item.localizedLabel[selectedLanguage] || item.hiLabel}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </div>
    </section>
  );
}
