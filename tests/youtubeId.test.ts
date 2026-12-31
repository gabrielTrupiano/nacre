import { describe, expect, it } from 'vitest'
import { parseVideoId } from '../src/lib/youtubeId'

describe('parseVideoId', () => {
  it.each([
    'aqz-KE-bpKQ',
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=12s',
    'https://m.youtube.com/watch?app=desktop&v=aqz-KE-bpKQ',
    'https://youtu.be/aqz-KE-bpKQ?si=abc',
    'youtube.com/live/aqz-KE-bpKQ',
  ])('reconnaît %s', (input) => expect(parseVideoId(input)).toBe('aqz-KE-bpKQ'))

  it.each(['', 'chats mignons', 'https://exemple.fr/watch?v=aqz-KE-bpKQ', 'https://www.youtube.com/@kurzgesagt'])(
    'refuse « %s »',
    (input) => expect(parseVideoId(input)).toBeNull(),
  )
})
