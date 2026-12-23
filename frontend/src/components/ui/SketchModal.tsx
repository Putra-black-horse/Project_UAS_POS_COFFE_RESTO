import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { IconX } from '@tabler/icons-react';

interface SketchModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  printable?: boolean;
  bodyScrollable?: boolean;
  children: React.ReactNode;
}

export const SketchModal: React.FC<SketchModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  printable = false,
  bodyScrollable = true,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !printable) return;
    document.body.classList.add('printing-receipt');
    return () => {
      document.body.classList.remove('printing-receipt');
    };
  }, [open, printable]);

  if (!open) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-[#292524]/55 p-0 sm:items-center sm:p-5 ${
        printable
          ? 'print:static print:block print:bg-white print:p-0'
          : 'no-print'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sketch-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`sketch-card w-full ${maxWidthClass} max-h-[92dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden bg-[#FAF7F2] rounded-b-none sm:rounded-b-[6px_18px] ${
          printable
            ? 'print:max-h-none print:max-w-none print:overflow-visible print:border-0 print:bg-white print:shadow-none'
            : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#292524] bg-[#F3EDE2] px-4 py-3 sm:px-5 no-print">
          <div>
            <h2 id="sketch-modal-title" className="text-2xl leading-tight text-[#292524]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-[#57534E]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="sketch-btn flex h-11 w-11 shrink-0 items-center justify-center bg-white text-[#292524]"
          >
            <IconX size={20} stroke={1.85} />
          </button>
        </div>
        <div
          className={`${
            bodyScrollable
              ? 'overflow-y-auto'
              : 'flex flex-1 min-h-0 flex-col overflow-hidden'
          } p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 ${
            printable ? 'print:overflow-visible print:p-0' : ''
          }`}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};
