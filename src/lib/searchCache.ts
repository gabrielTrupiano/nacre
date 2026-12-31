import { filtersToParams, NO_FILTERS, type ServerFilters } from './filters'
import type { Video } from './types'

export interface CachedSearch {
  /** Mots cherchés et filtres appliqués par YouTube. */
  id: string
  at: number
  videos: Video[]
  nextToken?: string
}

const MAX_AGE = 12 * 60 * 60 * 1000
const MAX_ENTRIES = 25

/** Identifie une recherche payante : les filtres gratuits n'en font pas partie. */
export function searchId(query: string, { duration, date, language, order }: ServerFilters): string {
  // « longue » et « heure » envoient la même demande à YouTube.
  const apiDuration = duration === 'heure' ? 'longue' : duration
  const words = query.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr')
  return `${words}?${filtersToParams({ ...NO_FILTERS, duration: apiDuration, date, language, order })}`
}

export function findSearch(cache: CachedSearch[], id: string, now: number): CachedSearch | undefined {
  return cache.find((entry) => entry.id === id && now - entry.at < MAX_AGE)
}

/** Ajoute une page au résultat déjà connu, ou crée l'entrée, et borne la taille du cache. */
export function storeSearch(
  cache: CachedSearch[],
  id: string,
  page: { videos: Video[]; nextToken?: string },
  now: number,
): CachedSearch[] {
  const previous = findSearch(cache, id, now)
  const known = new Set(previous?.videos.map((video) => video.id))
  const entry: CachedSearch = {
    id,
    at: previous?.at ?? now,
    videos: [...(previous?.videos ?? []), ...page.videos.filter((video) => !known.has(video.id))],
    nextToken: page.nextToken,
  }
  return [entry, ...cache.filter((item) => item.id !== id)].slice(0, MAX_ENTRIES)
}
