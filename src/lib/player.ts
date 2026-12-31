/** Accès typé au lecteur officiel : https://developers.google.com/youtube/iframe_api_reference */
interface YTPlayer {
  destroy(): void
  getCurrentTime(): number
  getDuration(): number
  setPlaybackRate(rate: number): void
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      host: string
      videoId: string
      width: string
      height: string
      playerVars: Record<string, string | number>
      events: {
        onReady: () => void
        onStateChange: (event: { data: number }) => void
        onError: (event: { data: number }) => void
      }
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

export type PlayerStatus = 'loading' | 'ready' | 'playing' | 'paused' | 'ended' | { error: number }

let api: Promise<YTNamespace> | undefined

function loadApi(): Promise<YTNamespace> {
  api ??= new Promise<YTNamespace>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT) resolve(window.YT)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      api = undefined // permet un nouvel essai
      script.remove()
      reject(new Error('Lecteur YouTube injoignable'))
    }
    document.head.append(script)
  })
  return api
}

export interface PlayerHandle {
  /** Position et durée en secondes, ou null tant que le lecteur n'est pas prêt. */
  progress(): { position: number; duration: number } | null
  setSpeed(speed: number): void
  destroy(): void
}

interface PlayerOptions {
  videoId: string
  start: number
  speed: number
  onStatus: (status: PlayerStatus) => void
}

/** Monte le lecteur officiel dans `container`. */
export function mountPlayer(container: HTMLElement, { videoId, start, speed, onStatus }: PlayerOptions): PlayerHandle {
  let destroyed = false
  let ready = false
  let player: YTPlayer | undefined
  let rate = speed
  onStatus('loading')
  loadApi().then(
    (YT) => {
      if (destroyed) return
      // L'API remplace cet élément par l'iframe : il ne doit pas appartenir à React.
      const slot = document.createElement('div')
      container.replaceChildren(slot)
      player = new YT.Player(slot, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, fs: 1, hl: 'fr', start, origin: location.origin },
        events: {
          onReady: () => {
            if (destroyed) return
            ready = true
            player?.setPlaybackRate(rate)
            onStatus('ready')
          },
          onStateChange: ({ data }) => {
            if (destroyed) return
            if (data === 0) onStatus('ended')
            if (data === 1) onStatus('playing')
            if (data === 2) onStatus('paused')
          },
          onError: ({ data }) => {
            if (!destroyed) onStatus({ error: data })
          },
        },
      })
    },
    () => {
      if (!destroyed) onStatus({ error: 0 })
    },
  )
  return {
    progress: () => (ready && player ? { position: player.getCurrentTime(), duration: player.getDuration() } : null),
    setSpeed(next) {
      rate = next
      if (ready) player?.setPlaybackRate(next)
    },
    destroy() {
      destroyed = true
      ready = false
      player?.destroy()
      container.replaceChildren()
    },
  }
}

export function describeError(code: number): string {
  switch (code) {
    case 0:
      return 'Lecteur YouTube injoignable. Vérifie ta connexion.'
    case 2:
      return 'Lien de vidéo invalide (erreur 2).'
    case 5:
      return 'Le lecteur a planté (erreur 5). Recharge la page.'
    case 100:
      return 'Vidéo supprimée ou privée (erreur 100).'
    case 101:
    case 150:
      return `Le créateur interdit la lecture hors de YouTube (erreur ${code}).`
    case 153:
      return 'YouTube ne reconnaît pas le site (erreur 153).'
    default:
      return `Erreur de lecture ${code}.`
  }
}
