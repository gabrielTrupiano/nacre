import { parseAppData } from './appData'
import { toApiParams, type ServerFilters } from './filters'
import { persisted } from './persisted'
import { countSearch, parseQuota } from './quota'
import { findSearch, searchId, storeSearch, type CachedSearch } from './searchCache'
import type { Video } from './types'
import { getVideos, searchIds, withSubscribers } from './youtubeApi'

export const appData = persisted('nacre.data', parseAppData)
export const apiKey = persisted('nacre.key', (raw) => (typeof raw === 'string' ? raw : ''))
export const quota = persisted('nacre.quota', parseQuota)
const cache = persisted('nacre.searches', (raw) => (Array.isArray(raw) ? (raw as CachedSearch[]) : []))

export const cachedSearch = (query: string, filters: ServerFilters) =>
  findSearch(cache.get(), searchId(query, filters), Date.now())

const pending = new Map<string, Promise<CachedSearch>>()

/** Lance une recherche ou charge sa page suivante. Deux demandes identiques n'en coûtent qu'une. */
export function loadSearch(query: string, filters: ServerFilters, pageToken?: string): Promise<CachedSearch> {
  const id = searchId(query, filters)
  const requestId = `${id}\n${pageToken ?? ''}`
  const running = pending.get(requestId)
  if (running) return running
  const request = (async () => {
    const key = apiKey.get()
    const params = { q: query, ...toApiParams(filters, Date.now()), ...(pageToken && { pageToken }) }
    const page = await searchIds(params, key)
    quota.set((use) => countSearch(use, new Date()))
    const videos = await withSubscribers(await getVideos(page.ids, key), key)
    cache.set((entries) => storeSearch(entries, id, { videos, nextToken: page.nextToken }, Date.now()))
    const entry = findSearch(cache.get(), id, Date.now())
    if (!entry) throw new Error('Résultat de recherche introuvable')
    return entry
  })().finally(() => pending.delete(requestId))
  pending.set(requestId, request)
  return request
}

/** Retrouve une vidéo déjà vue par l'app, sans appel réseau. */
export function knownVideo(id: string): Video | undefined {
  const { queue, history } = appData.get()
  return [...cache.get().flatMap((entry) => entry.videos), ...queue, ...history.map((entry) => entry.video)].find(
    (video) => video.id === id,
  )
}
