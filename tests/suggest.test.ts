import { describe, expect, it } from 'vitest'
import { parseAppData, rate, recordView } from '../src/lib/appData'
import { rankSuggestions } from '../src/lib/suggest'
import { parseKeywords, themeSteps } from '../src/lib/themes'
import type { AppData, Theme, Video } from '../src/lib/types'
import { video } from './video'

const NOW = Date.UTC(2026, 11, 31)
const daysAgo = (days: number) => new Date(NOW - days * 86_400_000).toISOString()
const theme: Theme = { id: 't', name: 'Bois', keywords: ['menuiserie'], language: 'fr', minSubscribers: 1000, maxSubscribers: 100_000 }
const empty = parseAppData(null)

let next = 0
const make = (changes: Partial<Video>) => {
  next++
  return video({ id: `v${String(next).padStart(10, '0')}`, channelId: `UC${next}`, subscribers: 5000, views: 5000, publishedAt: daysAgo(200), ...changes })
}
const rank = (videos: Video[], data: AppData = empty) => rankSuggestions([{ keyword: 'menuiserie', videos }], theme, data, NOW)
const ids = (videos: Video[], data?: AppData) => rank(videos, data).map((item) => item.video.id)

describe('rankSuggestions', () => {
  it.each([
    ['trop grosse', { subscribers: 100_001 }],
    ['trop petite', { subscribers: 999 }],
    ['compteur masqué', { subscribers: undefined }],
    ['vidéo courte', { seconds: 60 }],
    ['autre langue', { language: 'en' }],
    ['non intégrable', { embeddable: false }],
  ])('écarte : %s', (_name, changes) => expect(rank([make(changes)])).toEqual([]))

  it('écarte les vidéos vues, refusées et les chaînes masquées', () => {
    const [seen, refused, hidden, kept] = [make({}), make({}), make({}), make({})]
    let data = rate(recordView(empty, seen, 0, NOW), refused, -1)
    data = { ...data, settings: { ...data.settings, blockedChannels: [{ id: hidden.channelId, title: '' }] } }
    expect(ids([seen, refused, hidden, kept], data)).toEqual([kept.id])
  })

  it('préfère le meilleur ratio vues/abonnés, puis la plus récente', () => {
    const [plain, popular, recent] = [make({ views: 100 }), make({ views: 50_000 }), make({ views: 100, publishedAt: daysAgo(2) })]
    expect(ids([plain, popular])).toEqual([popular.id, plain.id])
    expect(ids([plain, recent])).toEqual([recent.id, plain.id])
  })

  it('limite chaque chaîne à 2 vidéos et ne répète pas une vidéo', () => {
    const same = [1, 2, 3, 4].map(() => make({ channelId: 'UCmeme' }))
    expect(ids([...same, ...same])).toHaveLength(2)
  })

  it('suit les goûts, sans pénaliser les mots du thème', () => {
    const [liked, similar, other] = [
      make({ title: 'Menuiserie japonaise' }),
      make({ title: 'Assemblage japonaise' }),
      make({ title: 'Assemblage moderne' }),
    ]
    expect(ids([other, similar], rate(empty, liked, 1))[0]).toBe(similar.id)
    expect(ids([similar, other], rate(empty, liked, -1))[0]).toBe(other.id)
    const both = make({ title: 'La menuiserie' })
    expect(rank([both], rate(empty, liked, -1))[0]?.score).toBe(rank([both])[0]?.score)
  })

  it('explique son choix', () => {
    const [found] = rank([make({ views: 15_000, publishedAt: daysAgo(3) })])
    expect(found?.reasons.join(', ').replace(/\s/g, ' ')).toBe(
      'trouvée avec « menuiserie », petite chaîne (5 k abonnés), 3 fois plus de vues que d’abonnés, publiée il y a 3 jours',
    )
  })
})

it('annule une note donnée deux fois', () => {
  const item = make({})
  expect(rate(rate(empty, item, 1), item, 1).feedback).toEqual([])
  expect(rate(rate(empty, item, 1), item, -1).feedback).toHaveLength(1)
})

it('lit les mots-clés et prépare les recherches', () => {
  expect(parseKeywords(' bois ,, menuiserie  japonaise\nbois')).toEqual(['bois', 'menuiserie japonaise'])
  expect(themeSteps({ ...theme, keywords: ['a', 'b'] }).map((step) => step.keyword + step.filters.duration)).toEqual([
    'amoyenne', 'bmoyenne', 'alongue', 'blongue',
  ])
})
