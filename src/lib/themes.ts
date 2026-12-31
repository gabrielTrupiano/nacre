import type { ServerFilters } from './filters'
import type { Theme } from './types'

export const MAX_KEYWORDS = 8

/** Idées de départ : chacune remplit le formulaire, rien n'est créé sans l'accord de l'utilisateur. */
export const IDEAS: Pick<Theme, 'name' | 'keywords'>[] = [
  { name: 'Sciences', keywords: ['vulgarisation scientifique', 'expérience de physique', 'biologie expliquée'] },
  { name: 'Atelier', keywords: ['restauration objet ancien', 'fabrication artisanale', 'électronique maison'] },
  { name: 'Musique', keywords: ['production musicale', 'histoire de la musique', 'synthétiseur'] },
  { name: 'Design', keywords: ['design graphique', 'architecture expliquée', 'direction artistique'] },
  { name: 'Voyage', keywords: ['voyage à vélo', 'randonnée bivouac', 'voyage en train'] },
  { name: 'Histoire', keywords: ['histoire méconnue', 'archéologie', 'histoire des techniques'] },
]

export function parseKeywords(text: string): string[] {
  const keywords = text.split(/[,\n]/).map((word) => word.trim().replace(/\s+/g, ' '))
  return [...new Set(keywords.filter(Boolean))].slice(0, MAX_KEYWORDS)
}

export interface Step {
  keyword: string
  filters: ServerFilters
}

/** Recherches possibles pour un thème, dans l'ordre : vidéos moyennes pour chaque mot-clé, puis longues. */
export function themeSteps({ keywords, language }: Theme): Step[] {
  return (['moyenne', 'longue'] as const).flatMap((duration) =>
    keywords.map((keyword) => ({ keyword, filters: { duration, date: 'annee', language, order: '' } as const })),
  )
}
