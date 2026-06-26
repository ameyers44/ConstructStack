// Utility helpers for the design system

/**
 * Merge class names, filtering out falsy values.
 * Simple alternative to clsx/twMerge for this project's scale.
 */
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}