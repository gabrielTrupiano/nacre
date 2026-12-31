import type { Video } from './types'

const BASE = 'https://www.googleapis.com/youtube/v3'

export type ApiErrorKind = 'no-key' | 'bad-key' | 'blocked' | 'quota' | 'offline' | 'other'

const MESSAGES: Record<ApiErrorKind, string> = {
  'no-key': 'Ajoute ta clé YouTube dans les réglages pour lancer une recherche.',
  'bad-key': 'Google refuse ta clé. Vérifie que tu l’as copiée en entier.',
  blocked:
    'Ta clé existe, mais Google bloque la demande. Vérifie que « YouTube Data API v3 » est activée et que le site autorisé est bien celui de Nacre.',
  quota: 'Le quota YouTube du jour est atteint. Il repart à zéro à minuit, heure de Californie, soit vers 9 h en France.',
  offline: 'YouTube ne répond pas. Vérifie ta connexion, puis réessaie.',
  other: 'YouTube a renvoyé une erreur. Réessaie dans un instant.',
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | undefined
  constructor(kind: ApiErrorKind, status?: number) {
    super(MESSAGES[kind])
    this.kind = kind
    this.status = status
  }
}

export const toApiError = (error: unknown) => (error instanceof ApiError ? error : new ApiError('other'))

interface ErrorBody {
  error?: { errors?: { reason?: string }[]; details?: { reason?: string }[] }
}

export function classifyError(status: number, body: unknown): ApiErrorKind {
  const error = (body as ErrorBody | null)?.error
  const reasons = [...(error?.errors ?? []), ...(error?.details ?? [])].map((item) => item.reason ?? '')
  if (reasons.some((reason) => /API_KEY_INVALID|keyInvalid/i.test(reason))) return 'bad-key'
  if (status === 429 || reasons.some((reason) => /quota|rate_?limit/i.test(reason))) return 'quota'
  if (status === 403) return 'blocked'
  return 'other'
}

async function call(resource: string, params: Record<string, string>, key: string): Promise<unknown> {
  if (!key) throw new ApiError('no-key')
  let response: Response
  try {
    response = await fetch(`${BASE}/${resource}?${new URLSearchParams({ ...params, key })}`)
  } catch {
    throw new ApiError('offline')
  }
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(classifyError(response.status, body), response.status)
  return body
}

/** Convertit une durée ISO 8601 (« PT1H2M3S ») en secondes. */
export function parseDuration(iso: string): number {
  const match = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso)
  if (!match) return 0
  const [weeks = 0, days = 0, hours = 0, minutes = 0, seconds = 0] = match.slice(1).map((part) => Number(part ?? 0))
  return (((weeks * 7 + days) * 24 + hours) * 60 + minutes) * 60 + seconds
}

interface VideoResource {
  id: string
  snippet: {
    title: string
    description?: string
    tags?: string[]
    channelId: string
    channelTitle: string
    publishedAt: string
    liveBroadcastContent?: string
    defaultAudioLanguage?: string
    defaultLanguage?: string
    thumbnails?: Record<string, { url: string } | undefined>
  }
  contentDetails: { duration?: string }
  statistics?: { viewCount?: string }
  status?: { embeddable?: boolean }
}

export function toVideo({ id, snippet, contentDetails, statistics, status }: VideoResource): Video {
  const thumbnails = snippet.thumbnails ?? {}
  const inText = /#shorts(?![\p{L}\p{N}_])/iu.test(`${snippet.title}\n${snippet.description ?? ''}`)
  const inTags = (snippet.tags ?? []).some((tag) => /^#?shorts$/i.test(tag.trim()))
  return {
    id,
    title: snippet.title,
    channelId: snippet.channelId,
    channel: snippet.channelTitle,
    thumbnail: (thumbnails.standard ?? thumbnails.high ?? thumbnails.medium ?? thumbnails.default)?.url ?? '',
    publishedAt: snippet.publishedAt,
    seconds: parseDuration(contentDetails.duration ?? ''),
    views: statistics?.viewCount === undefined ? undefined : Number(statistics.viewCount),
    live: snippet.liveBroadcastContent === 'live',
    embeddable: status?.embeddable !== false,
    taggedShort: inText || inTags,
    language: snippet.defaultAudioLanguage ?? snippet.defaultLanguage,
  }
}

/** Détails de 50 vidéos au plus, pour 1 unité de quota. L'ordre demandé est conservé. */
export async function getVideos(ids: string[], key: string): Promise<Video[]> {
  if (ids.length === 0) return []
  const body = (await call(
    'videos',
    { part: 'snippet,contentDetails,statistics,status', id: ids.join(','), maxResults: '50' },
    key,
  )) as { items?: VideoResource[] }
  // Une première annoncée n'est pas encore lisible.
  const playable = (body.items ?? []).filter((item) => item.snippet.liveBroadcastContent !== 'upcoming')
  const byId = new Map(playable.map((item) => [item.id, toVideo(item)]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** Ajoute le nombre d'abonnés, pour 1 unité de quota par lot de 50 chaînes. */
export async function withSubscribers(videos: Video[], key: string): Promise<Video[]> {
  const ids = [...new Set(videos.map((video) => video.channelId))]
  if (ids.length === 0) return videos
  const counts = new Map<string, number>()
  for (let index = 0; index < ids.length; index += 50) {
    const body = (await call(
      'channels',
      { part: 'statistics', id: ids.slice(index, index + 50).join(','), maxResults: '50' },
      key,
    )) as { items?: { id: string; statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean } }[] }
    for (const { id, statistics } of body.items ?? []) {
      if (statistics?.subscriberCount !== undefined && !statistics.hiddenSubscriberCount) {
        counts.set(id, Number(statistics.subscriberCount))
      }
    }
  }
  return videos.map((video) => ({ ...video, subscribers: counts.get(video.channelId) }))
}

export interface SearchPage {
  ids: string[]
  nextToken?: string
}

/** Une page de recherche. C'est l'appel à économiser : 100 par jour. */
export async function searchIds(params: Record<string, string>, key: string): Promise<SearchPage> {
  const body = (await call(
    'search',
    { part: 'id', type: 'video', maxResults: '50', regionCode: 'FR', ...params },
    key,
  )) as { items?: { id?: { videoId?: string } }[]; nextPageToken?: string }
  const ids = (body.items ?? []).flatMap((item) => item.id?.videoId ?? [])
  return { ids: [...new Set(ids)], nextToken: body.nextPageToken }
}

/** Dernières vidéos mises en ligne par une chaîne, pour 1 unité de quota. */
export async function getUploadIds(channelId: string, key: string): Promise<string[]> {
  // La liste des mises en ligne d'une chaîne UC… porte l'identifiant UU….
  const playlistId = channelId.replace(/^UC/, 'UU')
  try {
    const body = (await call('playlistItems', { part: 'contentDetails', playlistId, maxResults: '12' }, key)) as {
      items?: { contentDetails?: { videoId?: string } }[]
    }
    return (body.items ?? []).flatMap((item) => item.contentDetails?.videoId ?? [])
  } catch (error) {
    // Chaîne supprimée ou sans vidéo : elle ne doit pas bloquer les autres.
    if (error instanceof ApiError && error.status === 404) return []
    throw error
  }
}

/** Vérifie la clé avec l'appel le moins cher (1 unité, hors quota de recherche). */
export async function checkKey(key: string): Promise<void> {
  await call('videos', { part: 'id', id: 'aqz-KE-bpKQ' }, key)
}
