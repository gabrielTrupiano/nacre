import { parseAppData } from './appData'
import { toApiParams, type ServerFilters } from './filters'
import { persisted } from './persisted'
import { countSearch, parseQuota } from './quota'
import { findSearch, searchId, storeSearch, type CachedSearch } from './searchCache'
import type { ChannelRef, Video } from './types'
import { getUploadIds, getVideos, searchIds, withSubscribers } from './youtubeApi'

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

interface Uploads {
  at: number
  videos: Video[]
}

const UPLOADS_MAX_AGE = 60 * 60 * 1000
const uploads = persisted('nacre.uploads', (raw) => (typeof raw === 'object' && raw ? (raw as Record<string, Uploads>) : {}))

/** Dernières vidéos des chaînes suivies, de la plus récente à la plus ancienne. */
export async function loadUploads(channels: ChannelRef[], force = false): Promise<Video[]> {
  const now = Date.now()
  const known = uploads.get()
  const stale = channels.filter(({ id }) => force || now - (known[id]?.at ?? 0) > UPLOADS_MAX_AGE)
  if (stale.length > 0) {
    const key = apiKey.get()
    const ids = (await Promise.all(stale.map(({ id }) => getUploadIds(id, key)))).flat()
    const batches = Array.from({ length: Math.ceil(ids.length / 50) }, (_, index) => ids.slice(index * 50, index * 50 + 50))
    const videos = (await Promise.all(batches.map((batch) => getVideos(batch, key)))).flat()
    const fresh = Object.fromEntries(
      stale.map(({ id }) => [id, { at: now, videos: videos.filter((video) => video.channelId === id) }]),
    )
    uploads.set((current) => {
      const all = { ...current, ...fresh }
      // Oublie les chaînes qui ne sont plus suivies.
      return Object.fromEntries(channels.flatMap(({ id }) => (all[id] ? [[id, all[id]]] : [])))
    })
  }
  return channels
    .flatMap(({ id }) => uploads.get()[id]?.videos ?? [])
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}

/** Retrouve une vidéo déjà vue par l'app, sans appel réseau. */
export function knownVideo(id: string): Video | undefined {
  const { queue, history } = appData.get()
  const followed = Object.values(uploads.get()).flatMap((entry) => entry.videos)
  return [...cache.get().flatMap((entry) => entry.videos), ...followed, ...queue, ...history.map((entry) => entry.video)].find(
    (video) => video.id === id,
  )
}
