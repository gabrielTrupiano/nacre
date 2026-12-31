import { useSyncExternalStore } from 'react'

export interface Persisted<T> {
  get(): T
  set(next: T | ((current: T) => T)): void
  subscribe(listener: () => void): () => void
}

/** Valeur gardée dans localStorage et partagée entre les composants et les onglets. */
export function persisted<T>(key: string, parse: (raw: unknown) => T): Persisted<T> {
  const read = (): T => {
    try {
      return parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    } catch {
      return parse(null)
    }
  }
  let value = read()
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())

  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return
    value = read()
    notify()
  })

  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? (next as (current: T) => T)(value) : next
      try {
        localStorage.setItem(key, JSON.stringify(value))
      } catch (error) {
        // Stockage plein ou bloqué : l'app continue avec la valeur en mémoire.
        console.warn(`Enregistrement impossible : ${key}`, error)
      }
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function usePersisted<T>(store: Persisted<T>): T {
  return useSyncExternalStore(store.subscribe, store.get)
}
