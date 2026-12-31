import type { AppData, ChannelRef, HistoryEntry, Settings, Video } from './types'

export const DEFAULT_SETTINGS: Settings = { shortsMaxSeconds: 180, allowedChannels: [], speed: 1 }
export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2]
export const HISTORY_LIMIT = 300

type Dict = Record<string, unknown>
const isDict = (value: unknown): value is Dict => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'
const isPositive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

const isVideo = (value: unknown): value is Video =>
  isDict(value) &&
  isText(value.id) &&
  /^[\w-]{11}$/.test(value.id) &&
  isText(value.title) &&
  isText(value.channelId) &&
  isText(value.channel) &&
  isText(value.thumbnail) &&
  isText(value.publishedAt) &&
  isPositive(value.seconds)

const isEntry = (value: unknown): value is HistoryEntry =>
  isDict(value) && isVideo(value.video) && isPositive(value.at) && isPositive(value.position)

const isChannel = (value: unknown): value is ChannelRef => isDict(value) && isText(value.id) && isText(value.title)

/** Lit des données enregistrées ou importées en écartant tout ce qui est invalide. */
export function parseAppData(raw: unknown): AppData {
  const data = isDict(raw) ? raw : {}
  const settings = isDict(data.settings) ? data.settings : {}
  return {
    settings: {
      shortsMaxSeconds: isPositive(settings.shortsMaxSeconds) ? settings.shortsMaxSeconds : DEFAULT_SETTINGS.shortsMaxSeconds,
      allowedChannels: list(settings.allowedChannels)
        .filter(isChannel)
        .map(({ id, title }) => ({ id, title })),
      speed: SPEEDS.find((speed) => speed === settings.speed) ?? DEFAULT_SETTINGS.speed,
    },
    queue: list(data.queue).filter(isVideo),
    history: list(data.history).filter(isEntry).slice(0, HISTORY_LIMIT),
  }
}

export function exportBackup(data: AppData): string {
  const { settings, queue, history } = data
  return JSON.stringify({ app: 'nacre', version: 1, settings, queue, history }, null, 2)
}

export function importBackup(text: string): AppData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde lisible.')
  }
  if (!isDict(raw) || raw.app !== 'nacre') throw new Error('Ce fichier ne vient pas de Nacre.')
  return parseAppData(raw)
}

const RESUME_MIN = 10
const RESUME_END = 15

/** Position à garder : rien au tout début ni une fois la vidéo presque finie. */
export function resumePosition(position: number, duration: number): number {
  if (position < RESUME_MIN) return 0
  if (duration > 0 && position > duration - RESUME_END) return 0
  return Math.floor(position)
}

export function recordView(data: AppData, video: Video, position: number, at: number): AppData {
  const others = data.history.filter((entry) => entry.video.id !== video.id)
  return { ...data, history: [{ video, at, position }, ...others].slice(0, HISTORY_LIMIT) }
}

export function toggleQueued(data: AppData, video: Video): AppData {
  const queued = data.queue.some((item) => item.id === video.id)
  return { ...data, queue: queued ? data.queue.filter((item) => item.id !== video.id) : [...data.queue, video] }
}

export function toggleAllowed(data: AppData, channel: ChannelRef): AppData {
  const { allowedChannels } = data.settings
  const allowed = allowedChannels.some((item) => item.id === channel.id)
  return {
    ...data,
    settings: {
      ...data.settings,
      allowedChannels: allowed ? allowedChannels.filter((item) => item.id !== channel.id) : [...allowedChannels, channel],
    },
  }
}
