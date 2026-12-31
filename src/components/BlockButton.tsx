import { toggleChannel } from '../lib/appData'
import { appData } from '../lib/stores'
import { showToast } from '../lib/toast'
import type { ChannelRef } from '../lib/types'
import { Icon } from './Icon'

function blockChannel(channel: ChannelRef) {
  const toggle = () => appData.set((data) => toggleChannel(data, 'blockedChannels', channel))
  toggle()
  showToast({ text: `« ${channel.title} » est bloquée.`, undo: toggle })
}

export const BlockButton = ({ channel }: { channel: ChannelRef }) => (
  <button
    type="button"
    className="round"
    aria-label={`Bloquer la chaîne ${channel.title}`}
    onClick={() => blockChannel(channel)}
  >
    <Icon name="block" />
  </button>
)
