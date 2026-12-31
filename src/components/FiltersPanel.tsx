import { useState, type FormEvent } from 'react'
import { countFilters, DATES, DURATIONS, LANGUAGES, NO_FILTERS, ORDERS, type Filters } from '../lib/filters'
import { href } from '../lib/router'
import { Choice, Range, SUBSCRIBERS } from './Fields'
import { Icon } from './Icon'

const VIEWS = [100, 1000, 10_000, 100_000, 1_000_000, 10_000_000]

export function FiltersPanel({ query, filters }: { query: string; filters: Filters }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(filters)
  const change = (changes: Partial<Filters>) => setDraft({ ...draft, ...changes })
  const active = countFilters(filters)
  const costs = (['duration', 'date', 'language', 'order'] as const).some((key) => draft[key] !== filters[key])

  const apply = (next: Filters) => {
    location.hash = href.search(query, next)
    setOpen(false)
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    apply(draft)
  }

  return (
    <>
      <button
        type="button"
        className="chrome"
        aria-expanded={open}
        onClick={() => {
          setDraft(filters)
          setOpen(!open)
        }}
      >
        <Icon name="filter" />
        {active ? `Filtres (${active})` : 'Filtres'}
      </button>
      {open && (
        <form className="panel filters" onSubmit={submit} aria-label="Filtres">
          <Choice label="Durée" value={draft.duration} options={DURATIONS} onChange={(duration) => change({ duration })} />
          <Choice label="Date" value={draft.date} options={DATES} onChange={(date) => change({ date })} />
          <Choice label="Langue" value={draft.language} options={LANGUAGES} onChange={(language) => change({ language })} />
          <Choice label="Tri" value={draft.order} options={ORDERS} onChange={(order) => change({ order })} />
          <Range
            label="Abonnés de la chaîne"
            steps={SUBSCRIBERS}
            min={draft.minSubscribers}
            max={draft.maxSubscribers}
            onChange={(minSubscribers, maxSubscribers) => change({ minSubscribers, maxSubscribers })}
          />
          <Range
            label="Vues"
            steps={VIEWS}
            min={draft.minViews}
            max={draft.maxViews}
            onChange={(minViews, maxViews) => change({ minViews, maxViews })}
          />
          <label className="field wide">
            Mots à exclure
            <input
              value={draft.exclude}
              onChange={(event) => change({ exclude: event.target.value })}
              placeholder="réaction, bande-annonce"
              autoComplete="off"
            />
          </label>
          <div className="row wide">
            <button type="submit" className="chrome strong">
              Appliquer
            </button>
            {active > 0 && (
              <button type="button" className="chrome" onClick={() => apply(NO_FILTERS)}>
                Tout enlever
              </button>
            )}
            <p>{costs ? 'Ces changements utilisent 1 recherche.' : 'Sans coût pour ton quota.'}</p>
          </div>
        </form>
      )}
    </>
  )
}
