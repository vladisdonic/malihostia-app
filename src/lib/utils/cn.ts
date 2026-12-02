import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Teach tailwind-merge about the custom radius scale so `rounded-card` and
// `rounded-full` are treated as conflicting.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ['chip', 'input', 'card', 'sheet'],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
