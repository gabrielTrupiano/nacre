import { describe, expect, it } from 'vitest'
import { classifyError, parseDuration, toVideo } from '../src/lib/youtubeApi'

it.each([
  ['PT3M', 180],
  ['PT1H2M3S', 3723],
  ['P1DT1S', 86401],
  ['P0D', 0],
  ['', 0],
])('durée %s', (iso, seconds) => expect(parseDuration(iso)).toBe(seconds))

const reason = (...reasons: string[]) => ({ error: { errors: [{ reason: reasons[0] }], details: [{ reason: reasons[1] }] } })

describe('classifyError', () => {
  it.each([
    [400, reason('badRequest', 'API_KEY_INVALID'), 'bad-key'],
    [403, reason('quotaExceeded'), 'quota'],
    [429, reason('rateLimitExceeded', 'RATE_LIMIT_EXCEEDED'), 'quota'],
    [403, reason('forbidden', 'API_KEY_HTTP_REFERRER_BLOCKED'), 'blocked'],
    [500, null, 'other'],
  ])('%i → %s', (status, body, kind) => expect(classifyError(status, body)).toBe(kind))
})

describe('toVideo', () => {
  const resource = (title: string, tags?: string[]) => ({
    id: 'aaaaaaaaaaa',
    snippet: { title, tags, channelId: 'UC1', channelTitle: 'C', publishedAt: '2026-01-01T00:00:00Z' },
    contentDetails: { duration: 'PT10M' },
  })
  it.each([
    ['Astuce #Shorts', undefined, true],
    ['Astuce', ['shorts'], true],
    ['Un #short film', ['short film'], false],
    ['Coudre des #shortsenjean', undefined, false],
  ])('%s', (title, tags, tagged) => expect(toVideo(resource(title, tags)).taggedShort).toBe(tagged))

  it('distingue un compteur masqué de zéro vue', () => expect(toVideo(resource('x')).views).toBeUndefined())
})
