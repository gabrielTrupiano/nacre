export function formatDuration(total: number): string {
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(Math.floor(total % 60)).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

const compact = new Intl.NumberFormat('fr', { notation: 'compact', maximumFractionDigits: 1 })
export const formatViews = (views: number) => `${compact.format(views)} ${views < 2 ? 'vue' : 'vues'}`

export const formatSubscribers = (count: number) => `${compact.format(count)} ${count < 2 ? 'abonné' : 'abonnés'}`
export const formatCount = (count: number) => compact.format(count)

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365],
  ['month', 30],
  ['week', 7],
  ['day', 1],
]

export function formatAge(date: number, now: number): string {
  const days = Math.max(0, Math.floor((now - date) / 86_400_000))
  const [unit, size] = UNITS.find(([, length]) => days >= length) ?? ['day', 1]
  return relative.format(-Math.floor(days / size), unit)
}
