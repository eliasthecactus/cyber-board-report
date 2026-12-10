import type { ReactNode } from "react";

/**
 * The visible caption above a field that carries its own accessible name
 * (`aria-label`). A placeholder alone disappears once the field is filled.
 */
export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="mb-1 block text-xs font-medium text-slate-500">
      {children}
    </span>
  );
}
