import { expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/lib/appData'
import { isHiddenShort } from '../src/lib/shorts'
import { video } from './video'

it.each([
  ['3 min pile', video({ seconds: 180 }), true],
  ['3 min 1 s', video({ seconds: 181 }), false],
  ['longue mais marquée #shorts', video({ taggedShort: true }), true],
  ['un direct, sans durée', video({ seconds: 0, live: true }), false],
])('%s', (_name, item, hidden) => expect(isHiddenShort(item, DEFAULT_SETTINGS)).toBe(hidden))

it('respecte la liste blanche et le seuil choisi', () => {
  const short = video({ seconds: 50, taggedShort: true })
  expect(isHiddenShort(short, { ...DEFAULT_SETTINGS, allowedChannels: [{ id: 'UC1', title: 'x' }] })).toBe(false)
  expect(isHiddenShort(video({ seconds: 50 }), { ...DEFAULT_SETTINGS, shortsMaxSeconds: 0 })).toBe(false)
})
