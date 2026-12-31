import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ErrorNotice } from '../components/ErrorNotice'
import { Choice, Range, SUBSCRIBERS } from '../components/Fields'
import { HideChannelButton } from '../components/HideChannelButton'
import { Icon } from '../components/Icon'
import { LoadingGrid, Notice, VideoCard, VideoGrid } from '../components/VideoCard'
import { rate, saveTheme } from '../lib/appData'
import { LANGUAGES } from '../lib/filters'
import { usePersisted } from '../lib/persisted'
import { href } from '../lib/router'
import { appData, cachedSearch, loadSearch } from '../lib/stores'
import { rankSuggestions, type Batch } from '../lib/suggest'
import { IDEAS, MAX_KEYWORDS, parseKeywords, themeSteps } from '../lib/themes'
import { showToast } from '../lib/toast'
import type { Theme, Video } from '../lib/types'
import { toApiError, type ApiError } from '../lib/youtubeApi'

/** Recherches lancées à l'ouverture d'un thème ; les suivantes sont à la demande. */
const FIRST_STEPS = 2

function ThemeForm({ theme }: { theme?: Theme }) {
  const [name, setName] = useState(theme?.name ?? '')
  const [keywords, setKeywords] = useState(theme?.keywords.join(', ') ?? '')
  const [language, setLanguage] = useState<Theme['language']>(theme?.language ?? 'fr')
  const [size, setSize] = useState({ min: theme?.minSubscribers ?? 1000, max: theme?.maxSubscribers ?? 100_000 })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const list = parseKeywords(keywords)
    if (!name.trim() || list.length === 0) return
    const next: Theme = {
      id: theme?.id ?? crypto.randomUUID().slice(0, 8),
      name: name.trim(),
      keywords: list,
      language,
      minSubscribers: size.min,
      maxSubscribers: size.max,
    }
    appData.set((data) => saveTheme(data, next))
    location.replace(href.theme(next.id))
  }

  const remove = () => {
    if (!theme) return
    const { themes } = appData.get()
    appData.set((data) => ({ ...data, themes: data.themes.filter((item) => item.id !== theme.id) }))
    showToast({ text: `Thème « ${theme.name} » supprimé.`, undo: () => appData.set((data) => ({ ...data, themes })) })
    location.replace(href.theme())
  }

  return (
    <form className="panel theme-form" onSubmit={submit}>
      <h1 className="metal">{theme ? 'Modifier le thème' : 'Nouveau thème'}</h1>
      {!theme && (
        <div className="ideas">
          <p>Pars d’une idée, ou écris la tienne :</p>
          {IDEAS.map((idea) => (
            <button
              key={idea.name}
              type="button"
              className="chrome"
              onClick={() => {
                setName(idea.name)
                setKeywords(idea.keywords.join(', '))
              }}
            >
              {idea.name}
            </button>
          ))}
        </div>
      )}
      <label className="field">
        Nom
        <input required maxLength={40} value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" />
      </label>
      <label className="field">
        Mots-clés, séparés par des virgules ({MAX_KEYWORDS} au plus)
        <textarea
          required
          rows={3}
          value={keywords}
          onChange={(event) => setKeywords(event.target.value)}
          placeholder="restauration de meubles, menuiserie japonaise"
        />
      </label>
      <Choice label="Langue" value={language} options={LANGUAGES} onChange={setLanguage} />
      <Range
        label="Abonnés de la chaîne"
        steps={SUBSCRIBERS}
        min={size.min}
        max={size.max}
        onChange={(min, max) => setSize({ min, max })}
      />
      <div className="row">
        <button type="submit" className="chrome strong">
          {theme ? 'Enregistrer' : 'Créer le thème'}
        </button>
        <a className="chrome" href={href.theme(theme?.id)}>
          Annuler
        </a>
        {theme && (
          <button type="button" className="link" onClick={remove}>
            Supprimer ce thème
          </button>
        )}
      </div>
    </form>
  )
}

function RateButtons({ video }: { video: Video }) {
  const value = usePersisted(appData).feedback.find((item) => item.videoId === video.id)?.value
  const less = () => {
    appData.set((data) => rate(data, video, -1))
    showToast({
      text: 'Compris, tu verras moins de vidéos comme ça.',
      undo: () => appData.set((data) => ({ ...data, feedback: data.feedback.filter((item) => item.videoId !== video.id) })),
    })
  }
  return (
    <>
      <button
        type="button"
        className="round"
        aria-pressed={value === 1}
        aria-label={`Plus comme « ${video.title} »`}
        onClick={() => appData.set((data) => rate(data, video, 1))}
      >
        <Icon name="more" />
      </button>
      <button type="button" className="round" aria-label={`Moins comme « ${video.title} »`} onClick={less}>
        <Icon name="less" />
      </button>
    </>
  )
}

function Suggestions({ theme }: { theme: Theme }) {
  const steps = useMemo(() => themeSteps(theme), [theme])
  const load = () =>
    steps.flatMap(({ keyword, filters }): Batch[] => {
      const found = cachedSearch(keyword, filters)
      return found ? [{ keyword, videos: found.videos }] : []
    })
  const [wanted, setWanted] = useState(() => Math.max(Math.min(FIRST_STEPS, steps.length), load().length))
  // L'ordre est figé à chaque chargement : noter une vidéo ne doit pas faire bouger la grille sous le doigt.
  const [ranked, setRanked] = useState(() => (load().length ? rankSuggestions(load(), theme, appData.get(), Date.now()) : null))
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [now] = useState(Date.now)
  const { feedback, settings } = usePersisted(appData)

  useEffect(() => {
    let active = true
    const run = async () => {
      const batches: Batch[] = []
      try {
        for (const { keyword, filters } of steps.slice(0, wanted)) {
          const found = cachedSearch(keyword, filters) ?? (await loadSearch(keyword, filters))
          batches.push({ keyword, videos: found.videos })
          if (!active) return
        }
        setError(null)
      } catch (reason) {
        if (!active) return
        setError(toApiError(reason))
      }
      if (batches.length) setRanked(rankSuggestions(batches, theme, appData.get(), Date.now()))
      setBusy(false)
    }
    void run()
    return () => {
      active = false
    }
  }, [steps, theme, wanted, attempt])

  const retry = () => {
    setBusy(true)
    setError(null)
    setAttempt(attempt + 1)
  }

  if (!ranked) return error ? <ErrorNotice error={error} onRetry={retry} /> : <LoadingGrid />

  const refused = new Set(feedback.filter((item) => item.value < 0).map((item) => item.videoId))
  const hidden = new Set(settings.blockedChannels.map((channel) => channel.id))
  const visible = ranked.filter(({ video }) => !refused.has(video.id) && !hidden.has(video.channelId))
  const more = wanted < steps.length

  return (
    <>
      {visible.length === 0 && !busy && (
        <Notice title="Pas de petite chaîne trouvée">
          <p>{more ? 'Cherche avec le mot-clé suivant, ou élargis le thème.' : 'Essaie d’autres mots-clés ou une autre taille de chaîne.'}</p>
        </Notice>
      )}
      <VideoGrid>
        {visible.map(({ video, reasons }) => (
          <VideoCard
            key={video.id}
            video={video}
            now={now}
            note={`Pourquoi : ${reasons.join(', ')}.`}
            actions={
              <>
                <RateButtons video={video} />
                <HideChannelButton channel={{ id: video.channelId, title: video.channel }} />
              </>
            }
          />
        ))}
      </VideoGrid>
      <footer className="after">
        {error && (
          <>
            <p role="alert">{error.message}</p>
            <button type="button" className="chrome" onClick={retry}>
              Réessayer
            </button>
          </>
        )}
        {!error && busy && <p role="status">Je cherche d’autres petites chaînes…</p>}
        {!error && !busy && more && (
          <button
            type="button"
            className="chrome"
            onClick={() => {
              setBusy(true)
              setWanted(wanted + 1)
            }}
          >
            Plus d’idées (1 recherche)
          </button>
        )}
        {!busy && !more && <p>Tu as tout vu pour aujourd’hui. Ajoute un mot-clé pour en découvrir d’autres.</p>}
      </footer>
    </>
  )
}

export function DiscoverPage({ themeId, editing }: { themeId: string; editing: boolean }) {
  const { themes } = usePersisted(appData)
  const theme = themes.find((item) => item.id === themeId)
  if (editing) return <ThemeForm key={themeId} theme={theme} />

  const current = theme ?? themes[0]
  if (!current) {
    return (
      <Notice title="Découvre de petites chaînes" art="star">
        <p>Crée un thème avec quelques mots-clés. Nacre cherche des vidéos de créateurs peu connus et t’explique ses choix.</p>
        <a className="chrome strong" href={href.newTheme}>
          Créer mon premier thème
        </a>
      </Notice>
    )
  }
  return (
    <>
      <nav className="toolbar" aria-label="Mes thèmes">
        {themes.map(({ id, name }) => (
          <a key={id} className="chrome" href={href.theme(id)} aria-current={id === current.id ? 'page' : undefined}>
            {name}
          </a>
        ))}
        <a className="round" href={href.newTheme} aria-label="Nouveau thème">
          <Icon name="add" />
        </a>
        <a className="edit" href={href.editTheme(current.id)}>
          Modifier « {current.name} »
        </a>
      </nav>
      <Suggestions key={JSON.stringify(current)} theme={current} />
    </>
  )
}
