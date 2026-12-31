import { describe, expect, it } from 'vitest'
import {
  exportBackup,
  importBackup,
  parseAppData,
  recordView,
  resumePosition,
  toggleChannel,
  toggleQueued,
  toggleSavedSearch,
} from '../src/lib/appData'
import { NO_FILTERS } from '../src/lib/filters'
import { countSearch, quotaDay, searchesLeft } from '../src/lib/quota'
import { findSearch, storeSearch } from '../src/lib/searchCache'
import { parseRoute, href } from '../src/lib/router'
import { video } from './video'

describe('sauvegarde', () => {
  it('fait un aller-retour complet, sans clé API', () => {
    let data = recordView(toggleQueued(parseAppData(null), video()), video({ id: 'bbbbbbbbbbb' }), 42, 1)
    data = toggleSavedSearch(toggleChannel(data, 'blockedChannels', { id: 'UC2', title: 'Bruit' }), 'radio?date=mois')
    const text = exportBackup({ ...data, key: 'AIza-secret' } as typeof data)
    expect(text).not.toContain('AIza-secret')
    expect(importBackup(text)).toEqual(data)
  })
  it('refuse un autre fichier et écarte les entrées invalides', () => {
    expect(() => importBackup('{"a":1}')).toThrow('ne vient pas de Nacre')
    expect(() => importBackup('oups')).toThrow('lisible')
    expect(parseAppData({ queue: [video(), { id: 'x' }, null], settings: { speed: 99 } })).toMatchObject({
      queue: [video()],
      settings: { speed: 1 },
    })
  })
})

it.each([
  [5, 600, 0],
  [120.7, 600, 120],
  [590, 600, 0],
])('reprise à %d s sur %d', (position, duration, saved) => expect(resumePosition(position, duration)).toBe(saved))

describe('quota', () => {
  it('change de jour à minuit en Californie', () => {
    expect(quotaDay(new Date('2026-12-31T07:59:00Z'))).toBe('2026-12-30')
    expect(quotaDay(new Date('2026-12-31T08:00:00Z'))).toBe('2026-12-31')
  })
  it('compte puis repart à zéro', () => {
    const evening = new Date('2026-12-31T07:00:00Z')
    const use = countSearch(countSearch({ day: '', searches: 0 }, evening), evening)
    expect(searchesLeft(use, evening)).toBe(98)
    expect(searchesLeft(use, new Date('2026-12-31T09:00:00Z'))).toBe(100)
  })
})

describe('cache de recherche', () => {
  it('fusionne les pages, puis expire', () => {
    const first = storeSearch([], 'chats?', { videos: [video()], nextToken: 'p2' }, 0)
    const both = storeSearch(first, 'chats?', { videos: [video(), video({ id: 'bbbbbbbbbbb' })] }, 1000)
    expect(both).toHaveLength(1)
    expect(findSearch(both, 'chats?', 2000)).toMatchObject({ at: 0, videos: [{ id: 'aaaaaaaaaaa' }, { id: 'bbbbbbbbbbb' }] })
    expect(findSearch(both, 'chats?', 13 * 3600 * 1000)).toBeUndefined()
  })
})

it('garde les caractères spéciaux dans l’adresse', () => {
  expect(parseRoute(href.search('AC/DC 100% #1'))).toEqual({ page: 'search', query: 'AC/DC 100% #1', filters: NO_FILTERS })
  expect(parseRoute(href.watch('aaaaaaaaaaa'))).toEqual({ page: 'watch', id: 'aaaaaaaaaaa' })
  expect(parseRoute('#/recherche/%E0')).toEqual({ page: 'search', query: '', filters: NO_FILTERS })
})

it('une chaîne ne peut pas être autorisée et bloquée', () => {
  const channel = { id: 'UC1', title: 'x' }
  const { settings } = toggleChannel(toggleChannel(parseAppData(null), 'allowedChannels', channel), 'blockedChannels', channel)
  expect(settings).toMatchObject({ allowedChannels: [], blockedChannels: [channel] })
})
