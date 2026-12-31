import type { Settings, Video } from './types'

/** Chaque option : [valeur dans l'adresse, texte affiché]. La première est la valeur par défaut. */
export const DURATIONS = [
  ['', 'Toutes les durées'],
  ['moyenne', 'De 4 à 20 minutes'],
  ['longue', 'Plus de 20 minutes'],
  ['heure', 'Plus d’une heure'],
] as const
export const DATES = [
  ['', 'Toutes les dates'],
  ['semaine', 'Cette semaine'],
  ['mois', 'Ce mois-ci'],
  ['trimestre', 'Ces 3 derniers mois'],
  ['annee', 'Cette année'],
] as const
export const LANGUAGES = [
  ['', 'Toutes les langues'],
  ['fr', 'Français'],
  ['en', 'Anglais'],
  ['es', 'Espagnol'],
  ['de', 'Allemand'],
  ['it', 'Italien'],
  ['ja', 'Japonais'],
] as const
export const ORDERS = [
  ['', 'Pertinence'],
  ['date', 'Plus récentes'],
  ['vues', 'Plus vues'],
  ['note', 'Mieux notées'],
] as const

type Value<T extends readonly (readonly [string, string])[]> = T[number][0]

export interface Filters {
  duration: Value<typeof DURATIONS>
  date: Value<typeof DATES>
  language: Value<typeof LANGUAGES>
  order: Value<typeof ORDERS>
  /** Bornes ; 0 = pas de limite. */
  minSubscribers: number
  maxSubscribers: number
  minViews: number
  maxViews: number
  /** Mots ou expressions séparés par des virgules. */
  exclude: string
}

export const NO_FILTERS: Filters = {
  duration: '',
  date: '',
  language: '',
  order: '',
  minSubscribers: 0,
  maxSubscribers: 0,
  minViews: 0,
  maxViews: 0,
  exclude: '',
}

const PARAMS: Record<keyof Filters, string> = {
  duration: 'duree',
  date: 'date',
  language: 'langue',
  order: 'tri',
  minSubscribers: 'abonnes-min',
  maxSubscribers: 'abonnes-max',
  minViews: 'vues-min',
  maxViews: 'vues-max',
  exclude: 'sans',
}

export function filtersToParams(filters: Filters): string {
  const params = new URLSearchParams()
  for (const key of Object.keys(PARAMS) as (keyof Filters)[]) {
    if (filters[key]) params.set(PARAMS[key], String(filters[key]))
  }
  return params.toString()
}

export function filtersFromParams(text: string): Filters {
  const params = new URLSearchParams(text)
  const read = (key: keyof Filters) => params.get(PARAMS[key]) ?? ''
  const pick = <T extends string>(options: readonly (readonly [T, string])[], key: keyof Filters): T | '' =>
    options.find(([value]) => value === read(key))?.[0] ?? ''
  const count = (key: keyof Filters) => Math.max(0, Math.floor(Number(read(key)) || 0))
  return {
    duration: pick(DURATIONS, 'duration'),
    date: pick(DATES, 'date'),
    language: pick(LANGUAGES, 'language'),
    order: pick(ORDERS, 'order'),
    minSubscribers: count('minSubscribers'),
    maxSubscribers: count('maxSubscribers'),
    minViews: count('minViews'),
    maxViews: count('maxViews'),
    exclude: read('exclude').trim(),
  }
}

export const countFilters = (filters: Filters) => Object.values(filters).filter(Boolean).length

/** Filtres appliqués par YouTube : en changer coûte une recherche. */
export type ServerFilters = Pick<Filters, 'duration' | 'date' | 'language' | 'order'>

const DAYS = { semaine: 7, mois: 30, trimestre: 91, annee: 365 }
const API_DURATIONS = { moyenne: 'medium', longue: 'long', heure: 'long' }
const API_ORDERS = { date: 'date', vues: 'viewCount', note: 'rating' }

export function toApiParams({ duration, date, language, order }: ServerFilters, now: number): Record<string, string> {
  return {
    ...(duration && { videoDuration: API_DURATIONS[duration] }),
    ...(date && { publishedAfter: new Date(now - DAYS[date] * 86_400_000).toISOString() }),
    ...(language && { relevanceLanguage: language }),
    ...(order && { order: API_ORDERS[order] }),
  }
}

/** Texte sans accents ni majuscules, pour comparer. */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr')
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Vrai si `text` contient l'un des mots, sans tenir compte des accents ni des majuscules. */
export function containsAny(text: string, words: string): boolean {
  const folded = fold(text)
  return words
    .split(',')
    .map((word) => fold(word.trim()))
    .filter(Boolean)
    .some((word) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(word)}(?![\\p{L}\\p{N}])`, 'u').test(folded))
}

function inRange(value: number | undefined, min: number, max: number): boolean {
  if (!min && !max) return true
  // Compteur masqué par la chaîne : impossible de vérifier, on écarte.
  if (value === undefined) return false
  return value >= min && (!max || value <= max)
}

/** Filtres appliqués sur l'iPad, sans coût. */
export function passesFilters(video: Video, filters: Filters, settings: Settings): boolean {
  if (settings.blockedChannels.some((channel) => channel.id === video.channelId)) return false
  if (filters.duration === 'heure' && video.seconds < 3600) return false
  if (filters.language && video.language && !video.language.toLowerCase().startsWith(filters.language)) return false
  return (
    inRange(video.subscribers, filters.minSubscribers, filters.maxSubscribers) &&
    inRange(video.views, filters.minViews, filters.maxViews) &&
    !containsAny(`${video.title} ${video.channel}`, filters.exclude)
  )
}
