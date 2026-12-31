import { toggleChannel } from '../lib/appData'
import { appData } from '../lib/stores'
import { showToast } from '../lib/toast'
import type { ChannelRef } from '../lib/types'
import { Icon } from './Icon'

function hideChannel(channel: ChannelRef) {
  const toggle = () => appData.set((data) => toggleChannel(data, 'blockedChannels', channel))
  toggle()
  showToast({ text: `« ${channel.title} » est masquée.`, undo: toggle })
}

export const HideChannelButton = ({ channel }: { channel: ChannelRef }) => (
  <button
    type="button"
    className="round"
    aria-label={`Masquer la chaîne ${channel.title}`}
    onClick={() => hideChannel(channel)}
  >
    <Icon name="block" />
  </button>
)
