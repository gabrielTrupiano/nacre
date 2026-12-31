import type { Settings, Video } from './types'

/** L'API ne signale pas les Shorts : on se fie à la durée et au mot-dièse. */
export function isHiddenShort(video: Video, settings: Settings): boolean {
  if (settings.allowedChannels.some((channel) => channel.id === video.channelId)) return false
  if (video.taggedShort) return true
  return !video.live && video.seconds <= settings.shortsMaxSeconds
}
