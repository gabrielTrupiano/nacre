import type { Filters } from './filters'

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
  /** Code de langue déclaré par la chaîne, souvent absent. */
  language?: string
  /** Absent quand la chaîne masque le compteur. */
  subscribers?: number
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
  /** Chaînes dont les vidéos courtes restent visibles. */
  allowedChannels: ChannelRef[]
  blockedChannels: ChannelRef[]
  speed: number
}

export interface Theme {
  id: string
  name: string
  keywords: string[]
  language: Filters['language']
  minSubscribers: number
  /** 0 = pas de limite. */
  maxSubscribers: number
}

/** « Plus comme ça » (1) ou « Moins comme ça » (-1). */
export interface Feedback {
  videoId: string
  channelId: string
  title: string
  value: 1 | -1
}

/** Tout ce que l'export contient. La clé API est stockée ailleurs, exprès. */
export interface AppData {
  settings: Settings
  queue: Video[]
  history: HistoryEntry[]
  /** Recherches enregistrées, au format « mots?filtres » de l'adresse. */
  savedSearches: string[]
  themes: Theme[]
  feedback: Feedback[]
  /** Abonnements locaux. */
  follows: ChannelRef[]
}
