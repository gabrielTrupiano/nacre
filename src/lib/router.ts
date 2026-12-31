import { useSyncExternalStore } from 'react'
import { filtersFromParams, filtersToParams, NO_FILTERS, type Filters } from './filters'

export type Route =
  | { page: 'search'; query: string; filters: Filters }
  | { page: 'watch'; id: string }
  | { page: 'discover'; themeId: string; editing: boolean }
  | { page: 'follows' }
  | { page: 'queue' }
  | { page: 'history' }
  | { page: 'settings' }

/** Recherche au format « mots?filtres », utilisé dans l'adresse et les recherches enregistrées. */
export function searchPath(query: string, filters: Filters): string {
  const params = filtersToParams(filters)
  return encodeURIComponent(query) + (params && `?${params}`)
}

export function parseSearchPath(path: string): { query: string; filters: Filters } {
  const [words = '', params = ''] = path.split('?')
  try {
    return { query: decodeURIComponent(words), filters: filtersFromParams(params) }
  } catch {
    return { query: '', filters: NO_FILTERS }
  }
}

export const href = {
  search: (query = '', filters = NO_FILTERS) => (query ? `#/recherche/${searchPath(query, filters)}` : '#/'),
  watch: (id: string) => `#/video/${id}`,
  theme: (id = '') => (id ? `#/decouvrir/${id}` : '#/decouvrir'),
  editTheme: (id: string) => `#/decouvrir/${id}/modifier`,
  newTheme: '#/decouvrir/nouveau/modifier',
  follows: '#/abonnements',
  queue: '#/a-regarder',
  history: '#/historique',
  settings: '#/reglages',
}

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (path.startsWith('recherche/')) return { page: 'search', ...parseSearchPath(path.slice('recherche/'.length)) }
  const [page, argument = '', action] = path.split('/')
  if (page === 'video' && /^[\w-]{11}$/.test(argument)) return { page: 'watch', id: argument }
  if (page === 'decouvrir') return { page: 'discover', themeId: argument, editing: action === 'modifier' }
  if (page === 'abonnements') return { page: 'follows' }
  if (page === 'a-regarder') return { page: 'queue' }
  if (page === 'historique') return { page: 'history' }
  if (page === 'reglages') return { page: 'settings' }
  return { page: 'search', query: '', filters: NO_FILTERS }
}

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}

export const useHash = () => useSyncExternalStore(subscribe, () => location.hash)
