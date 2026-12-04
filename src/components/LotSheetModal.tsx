import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { LockedLotSnapshot } from '../types/jiaobei';

interface LotSheetModalProps {
  entry: LockedLotSnapshot | null;
  onClose: () => void;
}

export function LotSheetModal({ entry, onClose }: LotSheetModalProps) {
  useEffect(() => {
    if (!entry) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [entry, onClose]);

  if (!entry) return null;

  const sourceText = entry.entrySource || entry.librarySource;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090604]/72 p-6 backdrop-blur-[2px]"
      onClick={onClose}
      role="presentation"
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="lot-sheet-number"
        className="relative max-h-[82svh] w-full max-w-[22.5rem] overflow-y-auto rounded-[2px] bg-[#efe2cc] px-7 pt-7 pb-8 text-[#2b1d12] shadow-[0_18px_46px_rgba(0,0,0,0.58)] sm:px-9 sm:pt-8 sm:pb-9"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭签文"
          className="absolute top-3 right-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm text-[#6b533e] transition-colors hover:text-[#23160d]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <header className="pr-8">
          <p
            id="lot-sheet-number"
            className="font-shrine-serif m-0 text-[0.98rem] tracking-[0.2em] text-[#7a2c1e]"
          >
            第 {entry.number} 签
            {entry.ganzhi ? (
              <span className="ml-2.5 text-[0.9rem] tracking-[0.14em] text-[#5e3b26]">
                {entry.ganzhi}
              </span>
            ) : null}
          </p>
          {entry.title && (
            <h2 className="font-shrine-serif mt-2.5 mb-0 text-[1.18rem] leading-snug font-medium tracking-[0.12em] text-[#24170e]">
              {entry.title}
            </h2>
          )}
        </header>

        <div className="my-5 h-px w-9 bg-[#7a5f45]/28" aria-hidden="true" />

        <div className="font-shrine-serif whitespace-pre-line text-[1.06rem] leading-[2] tracking-[0.08em] text-[#2d1e14]">
          {entry.text}
        </div>

        <footer className="mt-8 border-t border-[#7a5f45]/18 pt-3 text-[0.74rem] leading-relaxed tracking-[0.04em] text-[#6d5540]">
          <span>{entry.libraryName}</span>
          {sourceText ? (
            <>
              <span aria-hidden="true"> · </span>
              <span>{sourceText}</span>
            </>
          ) : null}
        </footer>
      </article>
    </div>
  );
}
