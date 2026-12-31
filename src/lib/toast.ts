import { useSyncExternalStore } from 'react'

export interface Toast {
  text: string
  undo: () => void
}

let toast: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

/** Affiche un message annulable pendant quelques secondes. */
export function showToast(next: Toast | null) {
  clearTimeout(timer)
  toast = next
  if (next) timer = setTimeout(() => showToast(null), 7000)
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useToast = () => useSyncExternalStore(subscribe, () => toast)
