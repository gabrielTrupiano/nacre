import { useState, type FormEvent } from 'react'
import { countFilters, DATES, DURATIONS, LANGUAGES, NO_FILTERS, ORDERS, type Filters } from '../lib/filters'
import { formatCount } from '../lib/format'
import { href } from '../lib/router'
import { Icon } from './Icon'

const SUBSCRIBERS = [100, 1000, 10_000, 50_000, 100_000, 500_000, 1_000_000]
const VIEWS = [100, 1000, 10_000, 100_000, 1_000_000, 10_000_000]

function Choice<T extends string>(props: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) {
  return (
    <label className="field">
      {props.label}
      <select value={props.value} onChange={(event) => props.onChange(event.target.value as T)}>
        {props.options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

function Range(props: {
  label: string
  steps: number[]
  min: number
  max: number
  onChange: (min: number, max: number) => void
}) {
  // Garde une borne inhabituelle venue de l'adresse.
  const steps = [...new Set([...props.steps, props.min, props.max])].filter(Boolean).sort((a, b) => a - b)
  const select = (name: string, value: number, choose: (value: number) => void) => (
    <select aria-label={`${props.label}, ${name}`} value={value} onChange={(event) => choose(Number(event.target.value))}>
      <option value={0}>{name}</option>
      {steps.map((step) => (
        <option key={step} value={step}>
          {formatCount(step)}
        </option>
      ))}
    </select>
  )
  return (
    <fieldset className="field range">
      <legend>{props.label}</legend>
      {/* Une borne qui dépasse l'autre la remet à « pas de limite ». */}
      {select('Minimum', props.min, (min) => props.onChange(min, props.max && min > props.max ? 0 : props.max))}
      {select('Maximum', props.max, (max) => props.onChange(max && props.min > max ? 0 : props.min, max))}
    </fieldset>
  )
}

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
