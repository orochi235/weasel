import { useEffect, useMemo, useRef, useState } from 'react';
import { createEmitter, type Emitter } from '@weasel-js/registry';
import type { Scene } from 'core/scene/types';
import type { Dims } from 'core/layers/dims';
import type { View } from 'core/viewport/view';
import { streamScene, type SceneSource, type SceneStream, type StreamSceneOptions } from './streamScene';

/** {@link streamScene} for a component: one stream while `scene` and `source` hold, disposed on
 *  unmount. Explicit disposal stops that handle even before the effect attaches. Call its `update` from `<SceneCanvas onViewChange>` and once with the first view. */
export function useSceneStream<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  source: SceneSource<TData, TLayer, TPose>,
  opts?: StreamSceneOptions,
): SceneStream {
  // Read once: options that change mid-stream would need a new stream, and a new source does make one.
  // The last view outlives a stream, so a new source loads where the view already is.
  const last = useRef<LastView | null>(null);
  // Its subscribers outlive a stream too, so one subscribed before a new source hears the new stream.
  const [changed] = useState(() => createEmitter());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const handle = useMemo(() => new StreamHandle(scene, source, opts, last, changed), [scene, source]);
  useEffect(() => handle.attach(), [handle]);
  return handle;
}

interface LastView { view: View; dims: Dims }

/** A stream made by the effect rather than the render: the stream subscribes to history, so a render React
 *  throws away must not make one, and an effect React reruns must make a fresh one. Replays the last view.
 *  Its subscribers hear whichever stream is live, across a rerun and a new source. */
class StreamHandle<TData, TLayer extends string, TPose> implements SceneStream {
  private live: SceneStream | null = null;
  private disposed = false;

  constructor(
    private readonly scene: Scene<TData, TLayer, TPose>,
    private readonly source: SceneSource<TData, TLayer, TPose>,
    private readonly opts: StreamSceneOptions | undefined,
    private readonly last: { current: LastView | null },
    private readonly changed: Emitter,
  ) {}

  attach(): (() => void) | undefined {
    if (this.disposed) return undefined;
    const live = streamScene(this.scene, this.source, this.opts);
    this.live = live;
    const forward = live.subscribe(this.changed.emit);
    if (this.last.current) live.update(this.last.current.view, this.last.current.dims);
    return () => {
      if (this.live === live) {
        live.dispose();
        this.live = null;
      }
      forward();
    };
  }

  readonly subscribe = (listener: () => void): (() => void) => this.changed.subscribe(listener);

  readonly update = (view: View, dims: Dims): void => {
    if (this.disposed) return;
    this.last.current = { view, dims };
    this.live?.update(view, dims);
  };

  readonly stats = (): ReturnType<SceneStream['stats']> =>
    this.live?.stats() ?? { cells: 0, loading: 0, waiting: 0, nodes: 0, capped: false };

  readonly dispose = (): void => {
    if (this.disposed) return;
    this.disposed = true;
    this.live?.dispose();
    this.live = null;
  };
}
