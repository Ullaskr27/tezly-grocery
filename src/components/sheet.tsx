"use client";
import { useEffect, type ReactNode } from "react";

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-md flex-col bg-zinc-50 shadow-xl">
        <div className="flex items-center gap-3 border-b border-zinc-200 bg-white px-4 py-3">
          <button onClick={onClose} className="text-xl" aria-label="Close">
            ←
          </button>
          <h2 className="text-lg font-bold">{title}</h2>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-zinc-200 bg-white p-3">{footer}</div>}
      </div>
    </div>
  );
}
