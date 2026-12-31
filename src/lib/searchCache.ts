import type { Video } from './types'

export interface CachedSearch {
  query: string
  at: number
  videos: Video[]
  nextToken?: string
}

const MAX_AGE = 12 * 60 * 60 * 1000
const MAX_ENTRIES = 25

export const normalizeQuery = (query: string) => query.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr')

export function findSearch(cache: CachedSearch[], query: string, now: number): CachedSearch | undefined {
  const wanted = normalizeQuery(query)
  return cache.find((entry) => entry.query === wanted && now - entry.at < MAX_AGE)
}

/** Ajoute une page au résultat déjà connu, ou crée l'entrée, et borne la taille du cache. */
export function storeSearch(
  cache: CachedSearch[],
  query: string,
  page: { videos: Video[]; nextToken?: string },
  now: number,
): CachedSearch[] {
  const previous = findSearch(cache, query, now)
  const known = new Set(previous?.videos.map((video) => video.id))
  const entry: CachedSearch = {
    query: normalizeQuery(query),
    at: previous?.at ?? now,
    videos: [...(previous?.videos ?? []), ...page.videos.filter((video) => !known.has(video.id))],
    nextToken: page.nextToken,
  }
  return [entry, ...cache.filter((item) => item.query !== entry.query)].slice(0, MAX_ENTRIES)
}
