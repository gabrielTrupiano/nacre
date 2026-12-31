import type { Video } from '../src/lib/types'

export const video = (changes: Partial<Video> = {}): Video => ({
  id: 'aaaaaaaaaaa',
  title: 'Une vidéo',
  channelId: 'UC1',
  channel: 'Une chaîne',
  thumbnail: 'https://i.ytimg.com/a.jpg',
  publishedAt: '2026-01-01T00:00:00Z',
  seconds: 600,
  views: 10,
  live: false,
  embeddable: true,
  taggedShort: false,
  ...changes,
})
