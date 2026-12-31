/** Quota officiel de search.list : https://developers.google.com/youtube/v3/determine_quota_cost */
export const DAILY_SEARCHES = 100

export interface QuotaUse {
  day: string
  searches: number
}

/** Google remet les compteurs à zéro à minuit, heure du Pacifique. */
export function quotaDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now)
}

export function countSearch(use: QuotaUse, now: Date): QuotaUse {
  const day = quotaDay(now)
  return { day, searches: use.day === day ? use.searches + 1 : 1 }
}

export function searchesLeft(use: QuotaUse, now: Date): number {
  return use.day === quotaDay(now) ? Math.max(0, DAILY_SEARCHES - use.searches) : DAILY_SEARCHES
}

export function parseQuota(raw: unknown): QuotaUse {
  const use = raw as Partial<QuotaUse> | null
  return typeof use?.day === 'string' && typeof use.searches === 'number'
    ? { day: use.day, searches: use.searches }
    : { day: '', searches: 0 }
}
