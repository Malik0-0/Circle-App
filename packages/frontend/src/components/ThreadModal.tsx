import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({
  open,
  onClose,
  children,
  title,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const container =
    document.getElementById('modal-root') ?? document.body;

  const modal = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      aria-modal="true"
      role="dialog"
      aria-label={title || 'Modal'}
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm z-[9999]"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl mx-4 z-[10000]">
        <div className="bg-[color:var(--card)] rounded-2xl p-4 card-shadow border border-[rgba(255,255,255,0.03)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-white">{title}</h3>
            <button
              onClick={onClose}
              className="p-2 rounded hover:bg-[rgba(255,255,255,0.02)]"
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          <div>{children}</div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, container);
}