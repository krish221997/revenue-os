import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * `cn` — the canonical class-name helper used by every component in this
 * project. Combines clsx's conditional API with tailwind-merge's intelligent
 * deduplication of conflicting utility classes.
 *
 * Example:
 *   cn("px-2 py-1", isActive && "bg-iris", className)
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
