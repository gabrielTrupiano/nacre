import { fold } from './filters'
import { formatAge, formatSubscribers } from './format'
import { isHiddenShort } from './shorts'
import type { AppData, Feedback, Theme, Video } from './types'

export const MAX_PER_CHANNEL = 2
const DAY = 86_400_000

/** Résultats d'une recherche faite pour un mot-clé du thème, dans l'ordre de YouTube. */
export interface Batch {
  keyword: string
  videos: Video[]
}

export interface Suggestion {
  video: Video
  score: number
  reasons: string[]
}

const COMMON = new Set(
  'avec dans pour plus sans cette comment mais nous vous tout tous fait faire quand the and for with this that from your how what why you are'.split(' '),
)

export const words = (text: string): string[] => [
  ...new Set((fold(text).match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((word) => !COMMON.has(word))),
]

/** Construit une note de goût de -1 à 1 à partir des « plus » et « moins ». */
export function tasteScorer(feedback: Feedback[], theme: Theme): (video: Video) => number {
  const channels = new Map<string, number>()
  const weights = new Map<string, number>()
  const themeWords = new Set(theme.keywords.flatMap(words))
  for (const { channelId, title, value } of feedback) {
    channels.set(channelId, (channels.get(channelId) ?? 0) + value)
    for (const word of words(title)) {
      // Les mots du thème sont partout : ils ne disent rien d'un goût.
      if (!themeWords.has(word)) weights.set(word, (weights.get(word) ?? 0) + value)
    }
  }
  return (video) => {
    const fromWords = words(video.title).reduce((sum, word) => sum + (weights.get(word) ?? 0), 0)
    return Math.tanh((channels.get(video.channelId) ?? 0) * 0.5 + fromWords * 0.35)
  }
}

/**
 * Classe les vidéos de petites chaînes : pertinence (40 %), vues par abonné (35 %), fraîcheur (25 %),
 * puis bonus ou malus selon les goûts.
 */
export function rankSuggestions(batches: Batch[], theme: Theme, data: AppData, now: number): Suggestion[] {
  const { settings, history, feedback } = data
  const blocked = new Set(settings.blockedChannels.map((channel) => channel.id))
  const seen = new Set(history.map((entry) => entry.video.id))
  const refused = new Set(feedback.filter((item) => item.value < 0).map((item) => item.videoId))
  const taste = tasteScorer(feedback, theme)
  const found = new Map<string, Suggestion>()

  for (const { keyword, videos } of batches) {
    videos.forEach((video, index) => {
      const { subscribers, views = 0 } = video
      if (subscribers === undefined || subscribers < theme.minSubscribers) return
      if (theme.maxSubscribers && subscribers > theme.maxSubscribers) return
      if (video.live || !video.embeddable || isHiddenShort(video, settings)) return
      if (theme.language && video.language && !video.language.toLowerCase().startsWith(theme.language)) return
      if (blocked.has(video.channelId) || seen.has(video.id) || refused.has(video.id)) return

      const title = new Set(words(video.title))
      const keywordWords = words(keyword)
      const matched = keywordWords.filter((word) => title.has(word)).length / Math.max(1, keywordWords.length)
      const age = Math.max(0, now - Date.parse(video.publishedAt))
      const ratio = views / Math.max(1, subscribers)
      const liking = taste(video)
      const score =
        0.4 * (0.6 * (1 - index / Math.max(1, videos.length)) + 0.4 * matched) +
        0.35 * Math.min(1, Math.log10(1 + 9 * ratio)) +
        0.25 * Math.exp(-age / (120 * DAY)) +
        0.5 * liking
      if ((found.get(video.id)?.score ?? -Infinity) >= score) return

      const reasons = [`trouvée avec « ${keyword} »`, `petite chaîne (${formatSubscribers(subscribers)})`]
      if (ratio >= 1) reasons.push(`${ratio >= 1.5 ? `${Math.round(ratio)} fois plus de vues que` : 'autant de vues que'} d’abonnés`)
      if (age < 30 * DAY) reasons.push(`publiée ${formatAge(now - age, now)}`)
      if (liking > 0.15) reasons.push('proche de ce que tu aimes')
      found.set(video.id, { video, score, reasons })
    })
  }

  const perChannel = new Map<string, number>()
  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .filter(({ video }) => {
      const count = (perChannel.get(video.channelId) ?? 0) + 1
      perChannel.set(video.channelId, count)
      return count <= MAX_PER_CHANNEL
    })
}
