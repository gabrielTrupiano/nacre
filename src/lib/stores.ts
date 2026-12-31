import { parseAppData } from './appData'
import { persisted } from './persisted'
import { countSearch, parseQuota } from './quota'
import { findSearch, storeSearch, type CachedSearch } from './searchCache'
import type { Video } from './types'
import { getVideos, searchIds } from './youtubeApi'

export const appData = persisted('nacre.data', parseAppData)
export const apiKey = persisted('nacre.key', (raw) => (typeof raw === 'string' ? raw : ''))
export const quota = persisted('nacre.quota', parseQuota)
const cache = persisted('nacre.searches', (raw) => (Array.isArray(raw) ? (raw as CachedSearch[]) : []))

export const cachedSearch = (query: string) => findSearch(cache.get(), query, Date.now())

const pending = new Map<string, Promise<CachedSearch>>()

/** Lance une recherche ou charge sa page suivante. Deux demandes identiques n'en coûtent qu'une. */
export function loadSearch(query: string, pageToken?: string): Promise<CachedSearch> {
  const id = `${query}\n${pageToken ?? ''}`
  const running = pending.get(id)
  if (running) return running
  const request = (async () => {
    const key = apiKey.get()
    const page = await searchIds(query, pageToken, key)
    quota.set((use) => countSearch(use, new Date()))
    const videos = await getVideos(page.ids, key)
    cache.set((entries) => storeSearch(entries, query, { videos, nextToken: page.nextToken }, Date.now()))
    const entry = cachedSearch(query)
    if (!entry) throw new Error('Résultat de recherche introuvable')
    return entry
  })().finally(() => pending.delete(id))
  pending.set(id, request)
  return request
}

/** Retrouve une vidéo déjà vue par l'app, sans appel réseau. */
export function knownVideo(id: string): Video | undefined {
  const { queue, history } = appData.get()
  return [...cache.get().flatMap((entry) => entry.videos), ...queue, ...history.map((entry) => entry.video)].find(
    (video) => video.id === id,
  )
}
