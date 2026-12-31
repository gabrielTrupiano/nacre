import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/lib/appData'
import { containsAny, filtersFromParams, filtersToParams, NO_FILTERS, passesFilters, toApiParams, type Filters } from '../src/lib/filters'
import { searchId } from '../src/lib/searchCache'
import { video } from './video'

const filters = (changes: Partial<Filters>): Filters => ({ ...NO_FILTERS, ...changes })
const passes = (item: Parameters<typeof video>[0], changes: Partial<Filters>, settings = DEFAULT_SETTINGS) =>
  passesFilters(video(item), filters(changes), settings)

it('fait l’aller-retour avec l’adresse et ignore les valeurs inconnues', () => {
  const all = filters({ duration: 'heure', order: 'vues', minSubscribers: 1000, exclude: 'réaction, été & hiver' })
  expect(filtersFromParams(filtersToParams(all))).toEqual(all)
  expect(filtersFromParams('duree=nimporte&abonnes-min=-5&vues-max=abc')).toEqual(NO_FILTERS)
})

it('traduit les filtres pour YouTube', () => {
  expect(toApiParams(filters({ duration: 'heure', date: 'semaine', language: 'fr', order: 'note' }), Date.UTC(2026, 0, 8))).toEqual({
    videoDuration: 'long',
    publishedAfter: '2026-01-01T00:00:00.000Z',
    relevanceLanguage: 'fr',
    order: 'rating',
  })
  expect(toApiParams(NO_FILTERS, 0)).toEqual({})
})

it('un filtre gratuit ne change pas la recherche payée', () => {
  const base = searchId('Chats  drôles', NO_FILTERS)
  expect(searchId('chats drôles', filters({ maxSubscribers: 1000, exclude: 'x' }))).toBe(base)
  expect(searchId('chats drôles', filters({ date: 'mois' }))).not.toBe(base)
  expect(searchId('a', filters({ duration: 'heure' }))).toBe(searchId('a', filters({ duration: 'longue' })))
})

describe('passesFilters', () => {
  it.each([
    ['dans la fourchette', { subscribers: 5000 }, { minSubscribers: 1000, maxSubscribers: 10_000 }, true],
    ['trop d’abonnés', { subscribers: 10_001 }, { maxSubscribers: 10_000 }, false],
    ['compteur masqué', { subscribers: undefined }, { maxSubscribers: 10_000 }, false],
    ['compteur masqué sans filtre', { subscribers: undefined }, {}, true],
    ['pas assez de vues', { views: 10 }, { minViews: 100 }, false],
    ['moins d’une heure', { seconds: 3599 }, { duration: 'heure' }, false],
    ['autre langue', { language: 'en-US' }, { language: 'fr' }, false],
    ['langue inconnue', { language: undefined }, { language: 'fr' }, true],
    ['mot exclu', { title: 'Ma RÉACTION au film' }, { exclude: 'reaction' }, false],
  ] as const)('%s', (_name, item, changes, expected) => expect(passes(item, changes)).toBe(expected))

  it('écarte une chaîne bloquée', () =>
    expect(passes({}, {}, { ...DEFAULT_SETTINGS, blockedChannels: [{ id: 'UC1', title: 'x' }] })).toBe(false))
})

it.each([
  ['Un chaton', 'chat', false],
  ['Le chat dort', 'chien, chat', true],
  ['Cours de C++', 'c++', true],
  ['Bande-annonce VF', 'bande-annonce', true],
  ['Rien', ' , ', false],
])('« %s » contient « %s » : %s', (text, words, expected) => expect(containsAny(text, words)).toBe(expected))
