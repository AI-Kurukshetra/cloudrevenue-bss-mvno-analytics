"use client";

import { useEffect, useState } from "react";

export type ToastType = "success" | "error" | "info";

type ToastPayload = {
  id?: number;
  title: string;
  type?: ToastType;
};

type ToastState = Required<ToastPayload>;

declare global {
  interface WindowEventMap {
    "app-toast": CustomEvent<ToastPayload>;
  }
}

export function showToast(payload: ToastPayload) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("app-toast", { detail: payload }));
}

export default function Toaster() {
  const [toasts, setToasts] = useState<ToastState[]>([]);

  useEffect(() => {
    function handleToast(event: CustomEvent<ToastPayload>) {
      const toast: ToastState = {
        id: event.detail.id ?? Date.now() + Math.floor(Math.random() * 1000),
        title: event.detail.title,
        type: event.detail.type ?? "info",
      };
      setToasts((current) => [...current, toast]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== toast.id));
      }, 3200);
    }

    window.addEventListener("app-toast", handleToast as EventListener);
    return () => window.removeEventListener("app-toast", handleToast as EventListener);
  }, []);

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-3">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto animate-fade-up rounded-xl border px-4 py-3 shadow-2xl backdrop-blur ${
            toast.type === "success"
              ? "border-emerald-400/20 bg-emerald-500/12 text-emerald-100"
              : toast.type === "error"
                ? "border-rose-400/20 bg-rose-500/12 text-rose-100"
                : "border-cyan-400/20 bg-cyan-500/12 text-cyan-100"
          }`}
        >
          <p className="text-sm font-medium">{toast.title}</p>
        </div>
      ))}
    </div>
  );
}
