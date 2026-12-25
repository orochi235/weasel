import type { FromProcessor, ToProcessor, VoiceProcessorOptions } from '../worklet/protocol';
import type { FakeAudioContext } from './fakeAudioContext';
import { stubProperty } from './stubProperty';
import { node, type FakeNode } from './fakeNode';

/** An `AudioWorkletNode` that records what is posted to it. Its edges are a
 *  `FakeNode`'s, so a graph walk and a disconnect treat it as any other node. */
export interface FakeWorkletNode extends FakeNode {
  name: string;
  posted: ToProcessor[];
  processorOptions: VoiceProcessorOptions | undefined;
  port: { postMessage(message: ToProcessor): void; onmessage: ((e: { data: FromProcessor }) => void) | null };
  /** Test hook: the processor reports voice `id` ended. */
  _ended(id: number): void;
}

export interface FakeWorklet {
  nodes: FakeWorkletNode[];
  /** Test hook: settle `addModule`, or fail it. */
  _load(error?: Error): void;
  restore(): void;
}

/** Give a fake context an `audioWorklet` whose `addModule` waits on `_load`,
 *  and the global scope an `AudioWorkletNode` that records its messages. */
export function installFakeWorklet(ctx: FakeAudioContext): FakeWorklet {
  const nodes: FakeWorkletNode[] = [];
  let settle: ((error?: Error) => void) | null = null;
  const pending = new Promise<void>((resolve, reject) => {
    settle = (error) => (error ? reject(error) : resolve());
  });
  // Failed before anything asked for it, the promise has no handler yet; this
  // one keeps that from reading as an unhandled rejection. Every caller of
  // `addModule` still sees the failure.
  pending.catch(() => {});

  class FakeAudioWorkletNode {
    // A constructor returning an object makes `new` yield it, so the node a
    // target's `connectedFrom` holds is the very one the code under test has.
    constructor(owner: unknown, name: string, options?: { processorOptions?: VoiceProcessorOptions }) {
      const n: FakeWorkletNode = node('worklet', {
        context: owner,
        numberOfInputs: 0,
        name,
        processorOptions: options?.processorOptions,
        posted: [] as ToProcessor[],
        port: {
          postMessage: (m: ToProcessor) => { n.posted.push(m); },
          onmessage: null as FakeWorkletNode['port']['onmessage'],
        },
        _ended(id: number) { n.port.onmessage?.({ data: { kind: 'ended', id } }); },
      });
      nodes.push(n);
      return n;
    }
  }

  const restores = [
    stubProperty(ctx, 'audioWorklet', { addModule: () => pending }),
    stubProperty(globalThis, 'AudioWorkletNode', FakeAudioWorkletNode),
    stubProperty(URL, 'createObjectURL', () => 'blob:fake'),
    stubProperty(URL, 'revokeObjectURL', () => {}),
  ];

  return {
    nodes,
    _load: (error) => settle?.(error),
    restore() {
      for (const restore of restores) restore();
    },
  };
}
