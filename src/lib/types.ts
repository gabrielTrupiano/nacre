export interface Video {
  id: string
  title: string
  channelId: string
  channel: string
  thumbnail: string
  publishedAt: string
  /** Durée en secondes, 0 pour un direct. */
  seconds: number
  /** Absent quand la chaîne masque le compteur. */
  views?: number
  live: boolean
  embeddable: boolean
  /** #shorts présent dans le titre, la description ou les mots-clés. */
  taggedShort: boolean
}

export interface ChannelRef {
  id: string
  title: string
}

export interface HistoryEntry {
  video: Video
  /** Date du dernier visionnage (ms). */
  at: number
  /** Position de reprise en secondes. */
  position: number
}

export interface Settings {
  /** Masque les vidéos de cette durée ou moins ; 0 désactive le filtre de durée. */
  shortsMaxSeconds: number
  allowedChannels: ChannelRef[]
  speed: number
}

/** Tout ce que l'export contient. La clé API est stockée ailleurs, exprès. */
export interface AppData {
  settings: Settings
  queue: Video[]
  history: HistoryEntry[]
}
