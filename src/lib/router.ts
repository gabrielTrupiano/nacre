import { useSyncExternalStore } from 'react'

export type Route =
  | { page: 'search'; query: string }
  | { page: 'watch'; id: string }
  | { page: 'queue' }
  | { page: 'history' }
  | { page: 'settings' }

export const href = {
  search: (query = '') => (query ? `#/recherche/${encodeURIComponent(query)}` : '#/'),
  watch: (id: string) => `#/video/${id}`,
  queue: '#/a-regarder',
  history: '#/historique',
  settings: '#/reglages',
}

export function parseRoute(hash: string): Route {
  const [page, argument = ''] = hash.replace(/^#\/?/, '').split('/')
  if (page === 'video' && /^[\w-]{11}$/.test(argument)) return { page: 'watch', id: argument }
  if (page === 'a-regarder') return { page: 'queue' }
  if (page === 'historique') return { page: 'history' }
  if (page === 'reglages') return { page: 'settings' }
  if (page === 'recherche') {
    try {
      return { page: 'search', query: decodeURIComponent(argument) }
    } catch {
      return { page: 'search', query: '' }
    }
  }
  return { page: 'search', query: '' }
}

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export const useHash = () => useSyncExternalStore(subscribe, () => location.hash)
