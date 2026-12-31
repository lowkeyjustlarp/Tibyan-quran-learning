"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

type Tone = "success" | "error" | "info";
interface Toast {
  id: number;
  tone: Tone;
  message: string;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Tone = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, tone, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 7000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast-in pointer-events-auto relative max-w-md overflow-hidden rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl ${
              t.tone === "error"
                ? "border-red-400/40 bg-red-950/90 text-red-50"
                : t.tone === "success"
                  ? "border-gold/40 bg-forest-950/95 text-ivory"
                  : "border-line bg-surface/95 text-ink"
            }`}
          >
            {t.message}
            <span className="toast-timer absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-gold-deep to-gold" style={{ animationDuration: t.tone === "error" ? "7000ms" : "3500ms" }} aria-hidden />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
