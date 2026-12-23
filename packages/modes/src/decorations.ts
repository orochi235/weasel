import { createEmitter, createReflectable } from '@weasel-js/registry';
import type { ReadonlyModeRegistry } from './registry';

/** Loose draw-command type — the kit's `DrawCommand` union shape is in
 *  `@weasel-js/renderer`. We keep this opaque to avoid a cross-package import in
 *  the type surface; consumers cast to the real DrawCommand at use site. */
export type ModeDrawCommand = unknown;

/** Produces the draw commands for one mode's persistent decorations. Called
 *  once per paint while that mode is active. */
export type ModeDecorationPainter = () => ModeDrawCommand[];

/** Options for `createModeDecorations`. */
export interface CreateModeDecorationsOptions {
  registry: ReadonlyModeRegistry;
}

/** Per-mode decoration painters, keyed by mode id. Mode decorations are drawn
 *  for as long as the mode is active and belong to the mode rather than to any
 *  tool — path-edit's anchor dots and handle lines are the motivating case. */
export interface ModeDecorations {
  /** Register a painter for a mode id, which must be one of the registry's
   *  modes. The newest registration for a mode paints. Returns a release that
   *  removes this registration: releasing the live one brings back the one
   *  beneath it, and releasing a buried one removes only it. */
  register(modeId: string, painter: ModeDecorationPainter): () => void;
  /** Paint the active mode's decorations. Returns an empty array if no
   *  painter is registered for the active mode. */
  paint(): ModeDrawCommand[];
  /** Monotonic version. Bumps on mode change, painter registration, or release. */
  getVersion(): number;
  /** Notified whenever `getVersion` bumps — what a canvas repaints on. */
  subscribe(listener: () => void): () => void;
}

/** Build a decoration registry bound to a mode registry, so switching modes
 *  switches which painter runs. */
export function createModeDecorations(opts: CreateModeDecorationsOptions): ModeDecorations {
  const { registry } = opts;
  const painters = createReflectable<ModeDecorationPainter>({ name: 'mode decorations', layered: true });
  const listeners = createEmitter();
  // One relay of the registry's changes for every listener, so a listener this shares with the registry, or with
  // another of its readers, keeps its subscription there when it leaves here.
  const relay = (): void => { listeners.emit(); };
  painters.subscribe(relay);
  let offMode: (() => void) | null = null;

  return {
    register(modeId: string, painter: ModeDecorationPainter): () => void {
      registry.byId(modeId);
      return painters.push(modeId, painter);
    },
    paint(): ModeDrawCommand[] {
      return painters.get(registry.current().id)?.() ?? [];
    },
    getVersion: () => registry.getVersion() + painters.getVersion(),
    subscribe(listener: () => void): () => void {
      const off = listeners.subscribe(listener);
      offMode ??= registry.subscribe(relay);
      return () => {
        off();
        if (listeners.size === 0) {
          offMode?.();
          offMode = null;
        }
      };
    },
  };
}
