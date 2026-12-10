import type { AppAppearance } from "@/types";
import { IS_DEV_CHANNEL } from "@/lib/channel";

/**
 * The look is stored with the settings in IndexedDB, which is only readable
 * after the first paint. A copy in localStorage lets the page start in the
 * right look instead of flashing the other one.
 */
const STORAGE_KEY = IS_DEV_CHANNEL ? "cbr-appearance-dev" : "cbr-appearance";

export const APPEARANCES: readonly AppAppearance[] = ["system", "light", "dark"];

export function isAppearance(value: unknown): value is AppAppearance {
  return APPEARANCES.includes(value as AppAppearance);
}

/** Pin the look on the document, or leave it to the device for "system" (see globals.css). */
export function applyAppearance(appearance: AppAppearance): void {
  const root = document.documentElement;
  if (appearance === "system") {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = appearance;
  }
  try {
    localStorage.setItem(STORAGE_KEY, appearance);
  } catch {
    // Without localStorage the look is still applied once the settings have loaded.
  }
}

/** Apply the look remembered from the last visit. Call before rendering. */
export function initAppearance(): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isAppearance(stored)) applyAppearance(stored);
  } catch {
    // See applyAppearance.
  }
}
