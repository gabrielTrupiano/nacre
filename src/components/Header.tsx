import { useState, type FormEvent } from 'react'
import { NO_FILTERS, type Filters } from '../lib/filters'
import { href, type Route } from '../lib/router'
import { parseVideoId } from '../lib/youtubeId'
import { Icon, type IconName } from './Icon'

const LINKS: { page: Route['page']; to: string; label: string; icon: IconName }[] = [
  { page: 'discover', to: href.theme(), label: 'Découvrir', icon: 'discover' },
  { page: 'follows', to: href.follows, label: 'Abonnements', icon: 'follows' },
  { page: 'queue', to: href.queue, label: 'À regarder', icon: 'queue' },
  { page: 'history', to: href.history, label: 'Historique', icon: 'history' },
  { page: 'settings', to: href.settings, label: 'Réglages', icon: 'settings' },
]

function SearchForm({ initial, filters }: { initial: string; filters: Filters }) {
  const [text, setText] = useState(initial)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = text.trim()
    if (!query) return
    event.currentTarget.querySelector('input')?.blur() // referme le clavier de l'iPad
    // Un mot de 11 lettres ressemble à un identifiant : seul un vrai lien ouvre une vidéo.
    const id = /[./]/.test(query) ? parseVideoId(query) : null
    location.hash = id ? href.watch(id) : href.search(query, filters)
  }

  return (
    <form className="search" role="search" onSubmit={submit}>
      <input
        type="search"
        enterKeyHint="search"
        aria-label="Rechercher une vidéo ou coller un lien YouTube"
        placeholder="Recherche ou lien"
        value={text}
        onChange={(event) => setText(event.target.value)}
        autoComplete="off"
      />
      <button type="submit" className="chrome" aria-label="Rechercher">
        <Icon name="search" />
      </button>
    </form>
  )
}

export function Header({ route }: { route: Route }) {
  const { query, filters } = route.page === 'search' ? route : { query: '', filters: NO_FILTERS }
  return (
    <header className="top">
      <a className="brand" href={href.search()}>
        <img src="./logo.webp" alt="" width="44" height="44" />
        <span className="metal">Nacre</span>
      </a>
      <SearchForm key={query} initial={query} filters={filters} />
      <nav className="tabs" aria-label="Navigation principale">
        {LINKS.map(({ page, to, label, icon }) => (
          <a key={page} href={to} aria-current={route.page === page ? 'page' : undefined}>
            <Icon name={icon} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </header>
  )
}
