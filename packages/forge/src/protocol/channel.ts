import { createKeyedEmitter } from '@weasel-js/registry';
import { type Envelope, PROTOCOL_VERSION } from './messages';

export interface PortLike {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', fn: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', fn: (event: MessageEvent) => void): void;
  start?(): void;
  close(): void;
}

/** One end of a two-way message link: sends `Out`, hears `In`. */
export interface Channel<In, Out> {
  send(msg: Out): void;
  on(fn: (msg: In) => void): () => void;
  close(): void;
}

export type Mismatch = { reason: 'not-an-envelope' } | { reason: 'version'; version: unknown };

export interface ChannelOptions {
  onMismatch?: (mismatch: Mismatch) => void;
}

export function openChannel<In, Out>(port: PortLike, options: ChannelOptions = {}): Channel<In, Out> {
  const messages = createKeyedEmitter<null, [msg: In]>();
  let closed = false;
  const onMessage = (event: MessageEvent) => {
    const data: unknown = event.data;
    if (typeof data !== 'object' || data === null || !('msg' in data)) {
      options.onMismatch?.({ reason: 'not-an-envelope' });
      return;
    }
    const envelope = data as Partial<Envelope<In>>;
    if (envelope.v !== PROTOCOL_VERSION) {
      options.onMismatch?.({ reason: 'version', version: envelope.v });
      return;
    }
    messages.emit(null, envelope.msg as In);
  };
  port.addEventListener('message', onMessage);
  port.start?.();
  return {
    send: (msg) => port.postMessage({ v: PROTOCOL_VERSION, msg } satisfies Envelope<Out>),
    on: (fn) => (closed ? () => {} : messages.subscribe(null, fn)),
    close: () => {
      if (closed) return;
      closed = true;
      messages.clear(null);
      port.removeEventListener('message', onMessage);
      port.close();
    },
  };
}
