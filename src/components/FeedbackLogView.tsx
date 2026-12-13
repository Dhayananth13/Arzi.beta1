import { useState } from 'react';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { DOC_TYPE_LABELS, LANGUAGE_OPTIONS_BY_CODE } from '../types';
import { formatDurationMmSs } from '../utils/effortTracker';
import {
  FeedbackEntry,
  formatFeedbackCsv,
  loadFeedbackEntries,
} from '../utils/feedbackLog';

interface FeedbackLogViewProps {
  onBack: () => void;
}

export function FeedbackLogView({ onBack }: FeedbackLogViewProps) {
  const [entries] = useState<FeedbackEntry[]>(() => loadFeedbackEntries());
  const [copied, setCopied] = useState(false);

  const handleCopyCsv = async () => {
    const csv = formatFeedbackCsv(entries);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = csv;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      data-testid="feedback-log-view"
      className="min-h-screen bg-[#f6f1e7] px-4 py-6 text-[#1d2a4d] sm:px-6"
    >
      <div className="mx-auto max-w-6xl rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] p-5 shadow-md sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1d2a4d]/10 pb-4">
          <div>
            <h1 className="font-heading text-xl font-bold text-[#1d2a4d] sm:text-2xl">
              Feedback log
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#1d2a4d]/70">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'} ·
              newest first · no names, ID numbers, or letter text stored
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="copy-feedback-csv-btn"
              onClick={handleCopyCsv}
              disabled={entries.length === 0}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1d2a4d] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#141e38] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                  <span>Copied CSV</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy as CSV</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="feedback-back-btn"
              onClick={onBack}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1d2a4d]/25 bg-[#f6f1e7] px-4 py-2 text-sm font-semibold text-[#1d2a4d] transition-colors hover:bg-[#ede5d5]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Arzi</span>
            </button>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-[#1d2a4d]/20 bg-white/70 p-8 text-center">
            <p className="font-heading text-base font-bold text-[#1d2a4d]">
              No feedback logged yet
            </p>
            <p className="mt-1 text-sm text-[#1d2a4d]/70">
              After sharing or downloading a letter, spoken feedback replies are saved here.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-[#1d2a4d]/15 bg-white">
            <table
              data-testid="feedback-log-table"
              className="w-full min-w-[720px] border-collapse text-left text-xs text-[#1d2a4d] sm:text-sm"
            >
              <thead>
                <tr className="border-b border-[#1d2a4d]/15 bg-[#f6f1e7] text-xs font-bold uppercase tracking-wider text-[#1d2a4d]/80">
                  <th className="px-3.5 py-2.5">When</th>
                  <th className="px-3.5 py-2.5">Feedback</th>
                  <th className="px-3.5 py-2.5">Petition type</th>
                  <th className="px-3.5 py-2.5">Language</th>
                  <th className="px-3.5 py-2.5">Time</th>
                  <th className="px-3.5 py-2.5">Voice turns</th>
                  <th className="px-3.5 py-2.5">Saral mode</th>
                  <th className="px-3.5 py-2.5">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1d2a4d]/10">
                {entries.map((entry) => {
                  const langName =
                    LANGUAGE_OPTIONS_BY_CODE.get(entry.language)?.name ||
                    entry.language;
                  const docLabel =
                    DOC_TYPE_LABELS[entry.petitionType] || entry.petitionType;
                  const whenLabel = new Date(entry.createdAt).toLocaleString();
                  return (
                    <tr key={entry.id} className="align-top odd:bg-[#fffdf8]">
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-[#1d2a4d]/75">
                        {whenLabel}
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-[#1d2a4d]">
                        {entry.feedback}
                      </td>
                      <td className="px-3.5 py-2.5">{docLabel}</td>
                      <td className="px-3.5 py-2.5">{langName}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-xs">
                        {formatDurationMmSs(entry.timeTakenSeconds * 1000)}
                      </td>
                      <td className="px-3.5 py-2.5">{entry.voiceTurns}</td>
                      <td className="px-3.5 py-2.5">
                        {entry.saralMode ? 'On' : 'Off'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {entry.letterSource === 'ai' ? 'AI' : 'Template'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
