import { useState, type ChangeEvent, type FormEvent } from 'react'
import { exportBackup, importBackup, toggleChannel } from '../lib/appData'
import { usePersisted } from '../lib/persisted'
import { DAILY_SEARCHES, searchesLeft } from '../lib/quota'
import { apiKey, appData, quota } from '../lib/stores'
import { checkKey } from '../lib/youtubeApi'

const DURATIONS = [
  [0, 'Ne pas filtrer selon la durée'],
  [60, '1 minute ou moins'],
  [120, '2 minutes ou moins'],
  [180, '3 minutes ou moins'],
  [300, '5 minutes ou moins'],
] as const

function KeyGuide() {
  const link = (to: string, text: string) => (
    <a href={to} target="_blank" rel="noreferrer">
      {text}
    </a>
  )
  return (
    <details>
      <summary>Créer ma clé, étape par étape (gratuit)</summary>
      <ol>
        <li>{link('https://console.cloud.google.com/projectcreate', 'Crée un projet Google Cloud')} et nomme-le « Nacre ».</li>
        <li>
          Ouvre {link('https://console.cloud.google.com/apis/library/youtube.googleapis.com', 'YouTube Data API v3')},
          vérifie que le projet « Nacre » est choisi en haut, puis touche « Activer ».
        </li>
        <li>
          Ouvre {link('https://console.cloud.google.com/apis/credentials', 'Identifiants')}, puis touche « Créer des
          identifiants » et « Clé API ».
        </li>
        <li>Dans « Restrictions relatives aux API », choisis seulement « YouTube Data API v3 ».</li>
        <li>
          Dans « Restrictions relatives aux applications », choisis « Sites web » et ajoute{' '}
          <code>{location.host}/*</code>
        </li>
        <li>Enregistre, copie la clé et colle-la ci-dessus. Les restrictions peuvent mettre quelques minutes à s’appliquer.</li>
      </ol>
    </details>
  )
}

function KeySection() {
  const saved = usePersisted(apiKey)
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const key = text.trim()
    if (!key) return
    setBusy(true)
    setMessage('')
    try {
      await checkKey(key)
      apiKey.set(key)
      setText('')
      setMessage('Ta clé marche. Tu peux lancer une recherche.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'La vérification a échoué.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel">
      <h2>Clé YouTube</h2>
      <p>
        {saved ? `Clé enregistrée (elle finit par ${saved.slice(-4)}). ` : 'Aucune clé enregistrée. '}
        Elle reste sur cet appareil et n’est jamais dans la sauvegarde.
      </p>
      <form className="row" onSubmit={(event) => void save(event)}>
        <input
          type="password"
          aria-label="Clé YouTube"
          placeholder={saved ? 'Coller une nouvelle clé' : 'Coller ma clé'}
          value={text}
          onChange={(event) => setText(event.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="chrome" disabled={busy}>
          {busy ? 'Vérification…' : 'Vérifier et enregistrer'}
        </button>
      </form>
      <p role="status">{message}</p>
      {saved && (
        <button type="button" className="link" onClick={() => apiKey.set('')}>
          Effacer la clé de cet appareil
        </button>
      )}
      <KeyGuide />
    </section>
  )
}

function ChannelList({ list, empty }: { list: 'allowedChannels' | 'blockedChannels'; empty: string }) {
  const channels = usePersisted(appData).settings[list]
  if (channels.length === 0) return <p>{empty}</p>
  return (
    <ul className="chips">
      {channels.map((channel) => (
        <li key={channel.id}>
          {channel.title}
          <button
            type="button"
            className="link"
            aria-label={`Retirer ${channel.title}`}
            onClick={() => appData.set((data) => toggleChannel(data, list, channel))}
          >
            Retirer
          </button>
        </li>
      ))}
    </ul>
  )
}

const BlockedSection = () => (
  <section className="panel">
    <h2>Chaînes bloquées</h2>
    <p>Elles n’apparaissent plus dans tes recherches.</p>
    <ChannelList list="blockedChannels" empty="Aucune pour l’instant." />
  </section>
)

function ShortsSection() {
  const { settings } = usePersisted(appData)
  const choose = (event: ChangeEvent<HTMLSelectElement>) => {
    const shortsMaxSeconds = Number(event.target.value)
    appData.set((data) => ({ ...data, settings: { ...data.settings, shortsMaxSeconds } }))
  }
  return (
    <section className="panel">
      <h2>Zéro Shorts</h2>
      <label className="field">
        Masquer les vidéos de
        <select value={settings.shortsMaxSeconds} onChange={choose}>
          {DURATIONS.map(([seconds, label]) => (
            <option key={seconds} value={seconds}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p>Les vidéos marquées #shorts sont toujours masquées, sauf pour les chaînes ci-dessous.</p>
      <h3>Chaînes toujours affichées</h3>
      <ChannelList list="allowedChannels" empty="Aucune. Tu peux en ajouter une depuis la page d’une vidéo." />
    </section>
  )
}

function BackupSection() {
  const [message, setMessage] = useState('')

  const save = () => {
    const url = URL.createObjectURL(new Blob([exportBackup(appData.get())], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `nacre-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      const data = importBackup(await file.text())
      appData.set(data)
      setMessage(`Sauvegarde restaurée : ${data.queue.length} à regarder, ${data.history.length} dans l’historique.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import impossible.')
    } finally {
      input.value = ''
    }
  }

  return (
    <section className="panel">
      <h2>Sauvegarde</h2>
      <p>
        Safari peut effacer ces données si tu n’ouvres pas Nacre pendant une semaine. Exporte-les de temps en temps.
        L’import remplace ta file, ton historique, tes recherches enregistrées et tes réglages.
      </p>
      <div className="row">
        <button type="button" className="chrome" onClick={save}>
          Exporter
        </button>
        <label className="chrome file">
          Importer
          <input type="file" accept="application/json,.json" onChange={(event) => void restore(event)} />
        </label>
      </div>
      <p role="status">{message}</p>
    </section>
  )
}

function QuotaSection() {
  const left = searchesLeft(usePersisted(quota), new Date())
  return (
    <section className="panel">
      <h2>Quota du jour</h2>
      <meter min={0} max={DAILY_SEARCHES} value={left} aria-label="Recherches restantes" />
      <p>
        Environ {left} recherches restantes sur {DAILY_SEARCHES}, comptées sur cet appareil. Le compteur repart à zéro
        vers 9 h.
      </p>
    </section>
  )
}

export const SettingsPage = () => (
  <>
    <h1 className="page-title">Réglages</h1>
    <div className="panels">
      <KeySection />
      <ShortsSection />
      <BlockedSection />
      <QuotaSection />
      <BackupSection />
    </div>
  </>
)
