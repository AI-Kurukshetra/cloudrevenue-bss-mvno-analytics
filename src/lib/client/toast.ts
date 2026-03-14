"use client";

import { showToast } from "@/components/ui/toaster";

export function toastSuccess(message: string) {
  showToast({ title: message, type: "success" });
}

export function toastError(message: string) {
  showToast({ title: message, type: "error" });
}

export function toastInfo(message: string) {
  showToast({ title: message, type: "info" });
}
