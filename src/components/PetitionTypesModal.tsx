import { useEffect } from 'react';
import { X } from 'lucide-react';
import { getAllPetitionTypeRows } from '../utils/submissionGuide';

interface PetitionTypesModalProps {
  open: boolean;
  onClose: () => void;
}

export function PetitionTypesModal({ open, onClose }: PetitionTypesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const rows = getAllPetitionTypeRows();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="petition-types-modal-title"
      data-testid="petition-types-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1d2a4d]/50 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#1d2a4d]/15 bg-[#f6f1e7] px-5 py-4">
          <div>
            <h2
              id="petition-types-modal-title"
              className="font-heading text-lg font-bold text-[#1d2a4d] sm:text-xl"
            >
              All 12 Supported Petition Types
            </h2>
            <p className="text-xs font-medium text-[#1d2a4d]/75">
              Read-only reference from Arzi&apos;s office routing table
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close petition types table"
            data-testid="close-petition-types-modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#1d2a4d]/20 bg-white text-[#1d2a4d] hover:bg-[#f6f1e7]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-auto p-4 sm:p-5">
          <div className="overflow-x-auto rounded-xl border border-[#1d2a4d]/15 bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs text-[#1d2a4d] sm:text-sm">
              <thead>
                <tr className="border-b border-[#1d2a4d]/15 bg-[#f6f1e7] text-xs font-bold uppercase tracking-wider text-[#1d2a4d]/80">
                  <th className="px-3.5 py-2.5">Petition type</th>
                  <th className="px-3.5 py-2.5">Office</th>
                  <th className="px-3.5 py-2.5">Reason</th>
                  <th className="px-3.5 py-2.5">Required fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1d2a4d]/10">
                {rows.map((row) => (
                  <tr key={row.docType} className="align-top odd:bg-[#fffdf8]">
                    <td className="px-3.5 py-2.5 font-bold text-[#1d2a4d]">
                      {row.label}
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-[#b3261e]">
                      {row.officeTitle}
                    </td>
                    <td className="px-3.5 py-2.5 text-[#1d2a4d]/85">
                      {row.officeReason}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-[#1d2a4d]/80">
                      {row.requiredFields.map((f) => f.label).join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
