import type { Channel } from '../protocol/channel';
import type { FromFrame, ToFrame } from '../protocol/messages';

export function receiveFrameMessages(channel: Channel<ToFrame, FromFrame>) {
  let pending: ToFrame[] | null = [];
  let handle: (msg: ToFrame) => void;
  const dispose = channel.on((msg) => {
    if (pending) pending.push(msg);
    else handle(msg);
  });
  return {
    handle(receive: (msg: ToFrame) => void) {
      handle = receive;
      for (const msg of pending!) receive(msg);
      pending = null;
    },
    dispose,
  };
}
