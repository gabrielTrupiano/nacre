import { useState, type FormEvent } from 'react'
import { parseVideoId } from './lib/youtubeId'
import { VideoCard } from './VideoCard'

const SAMPLES = [
  { id: 'sNhhvQGsMEc', title: 'Kurzgesagt : le paradoxe de Fermi' },
  { id: 'HeQX2HjkcNo', title: 'Veritasium : la faille des maths' },
  { id: 'aqz-KE-bpKQ', title: 'Blender : Big Buck Bunny en 4K' },
]

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function App() {
  const [videos, setVideos] = useState(SAMPLES)
  const [link, setLink] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [installed] = useState(isInstalled)

  const addVideo = (event: FormEvent) => {
    event.preventDefault()
    const id = parseVideoId(link)
    setInvalid(!id)
    if (!id) return
    setVideos([{ id, title: 'Ta vidéo' }, ...videos.filter((video) => video.id !== id)])
    setLink('')
  }

  return (
    <main>
      <h1>Nacre, test sur iPad</h1>
      <p className={installed ? 'mode ok' : 'mode'}>
        {installed
          ? 'Ouverte depuis l’écran d’accueil : tu peux faire le test.'
          : 'Ouverte dans le navigateur. Touche Partager, puis « Sur l’écran d’accueil », et relance Nacre depuis son icône.'}
      </p>
      <ol className="steps">
        <li>Lance chaque vidéo et note si une pub passe.</li>
        <li>Touche le bouton plein écran du lecteur YouTube, en bas à droite de la vidéo.</li>
        <li>Touche « Plein écran dans l’app », en paysage puis en portrait.</li>
      </ol>
      <form onSubmit={addVideo}>
        <label htmlFor="link">Tester une vidéo où tu vois souvent des pubs</label>
        <div className="row">
          <input
            id="link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="Colle un lien YouTube"
            autoComplete="off"
            aria-invalid={invalid}
          />
          <button type="submit">Ajouter</button>
        </div>
        {invalid && <p role="alert">Ce lien ne mène pas à une vidéo YouTube.</p>}
      </form>
      <div className="grid">
        {videos.map((video) => (
          <VideoCard key={video.id} {...video} />
        ))}
      </div>
    </main>
  )
}
