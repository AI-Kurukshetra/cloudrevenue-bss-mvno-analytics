"use client";

type ApiErrorShape =
  | string
  | {
      message?: string;
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
      formErrors?: string[];
    }
  | null
  | undefined;

function flattenFieldErrors(fieldErrors?: Record<string, string[] | undefined>) {
  if (!fieldErrors) return null;
  const entries = Object.values(fieldErrors).flat().filter(Boolean);
  return entries[0] ?? null;
}

export function friendlyErrorMessage(source: unknown, fallback = "Something went wrong. Please try again.") {
  if (!source) return fallback;

  if (typeof source === "string") {
    const text = source.toLowerCase();

    if (text.includes("duplicate key")) return "This record already exists.";
    if (text.includes("invalid input syntax")) return "One or more fields have an invalid format.";
    if (text.includes("violates foreign key")) return "A required linked record was not found.";
    if (text.includes("row-level security")) return "You do not have permission to perform this action.";
    if (text.includes("network") || text.includes("failed to fetch")) return "Network issue while contacting the server.";
    if (text.includes("more than one relationship was found")) return "A related record lookup failed. Please refresh and try again.";
    if (text.includes("unauthorized")) return "Your session has expired. Please sign in again.";

    return source;
  }

  if (source instanceof Error) {
    return friendlyErrorMessage(source.message, fallback);
  }

  if (typeof source === "object") {
    const payload = source as Record<string, unknown>;
    const flattened = flattenFieldErrors(payload.fieldErrors as Record<string, string[] | undefined> | undefined);
    if (flattened) return flattened;
    const formError = Array.isArray(payload.formErrors) ? payload.formErrors.find(Boolean) : null;
    if (typeof formError === "string") return formError;
    if (typeof payload.error === "string") return friendlyErrorMessage(payload.error, fallback);
    if (typeof payload.message === "string") return friendlyErrorMessage(payload.message, fallback);
  }

  return fallback;
}

export async function parseApiResponse<T = any>(response: Response) {
  let json: T | null = null;

  try {
    json = (await response.json()) as T;
  } catch {
    json = null;
  }

  return json;
}

export function validateRequired(value: string, label: string) {
  if (!value.trim()) return `${label} is required.`;
  return null;
}

export function validateSelection(value: string, label: string) {
  if (!value.trim()) return `Select ${label.toLowerCase()}.`;
  return null;
}

export function validateEmail(value: string, required = false) {
  const trimmed = value.trim();
  if (!trimmed) return required ? "Email is required." : null;
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  return valid ? null : "Enter a valid email address.";
}

export function validatePhone(value: string, required = false) {
  const trimmed = value.trim();
  if (!trimmed) return required ? "Phone is required." : null;
  const valid = /^[+\d()[\]\-\s]{7,20}$/.test(trimmed);
  return valid ? null : "Enter a valid phone number.";
}

export function validateNumber(value: number, label: string, options?: { min?: number; allowZero?: boolean }) {
  if (!Number.isFinite(value)) return `${label} must be a valid number.`;
  const min = options?.min ?? (options?.allowZero ? 0 : 0.000001);
  if (value < min) {
    if (min === 0) return `${label} cannot be negative.`;
    return `${label} must be at least ${min}.`;
  }
  if (!options?.allowZero && value === 0) return `${label} must be greater than 0.`;
  return null;
}

export function firstValidationError(checks: Array<string | null | undefined>) {
  return checks.find((check) => Boolean(check)) ?? null;
}

export function loadFallback(label: string) {
  return `Unable to load ${label} right now.`;
}

export function actionFallback(label: string) {
  return `Unable to ${label} right now.`;
}
