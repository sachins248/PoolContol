// cn() is the standard shadcn helper for combining Tailwind class names safely
// (later classes override earlier conflicting ones instead of both applying).
// Used in almost every component in this app.
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
