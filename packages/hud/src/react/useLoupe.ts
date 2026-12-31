import { useEffect, useRef } from 'react';
import { drawOneLayer } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { RenderLayer, SceneCanvasApi } from '@weasel-js/core';
import type { Hud } from '../hud';
import { createLoupe, type LoupeAimMode, type LoupeHandle, type LoupeMode } from '../loupe/createLoupe';
import type { WindowShapeKind } from '../widgets/window/window';
import type { GlyphSource } from '../glyph';
import type { IconSpec } from '@weasel-js/icons';

/** What the lens is told to be: whoever owns these drives it. */
export interface LoupeSettings {
  visible: boolean;
  mode: LoupeMode;
  factor: number;
  /** The lens's outline, `'round'` by default; see `LoupeOptions.shape`. A change rebuilds the lens. */
  shape?: WindowShapeKind;
  /** The registry and the per-mode icons the mode switch draws; see `LoupeOptions.modeIcons`. Read when the lens is
   *  built. */
  icons?: GlyphSource;
  modeIcons?: Partial<Record<LoupeMode, IconSpec>>;
  /** The pin's icon on the ring, from `icons`; see `LoupeOptions.pinIcon`. Read when the lens is built. */
  pinIcon?: IconSpec;
}

/** What the lens reports back. */
export interface LoupeEvents {
  /** The hex under the aim point (sampled as `LoupeBaseOptions.onColorChange` says); `null` where nothing is drawn. */
  onColorChange(hex: string | null): void;
  /** Called with the hex a click inside the lens picked. */
  onPick?(hex: string): void;
  /** The lens was closed from its own chrome. */
  onClose(): void;
  /** The lens's own switch changed its mode. Write it back to whatever `settings.mode` is read from. */
  onModeChange?(mode: LoupeMode): void;
  /** The lens's own zoom changed its factor. Write it back to whatever `settings.factor` is read from. */
  onFactorChange?(factor: number): void;
  /** The lens's own pin pinned its aim, or let it follow the pointer again. */
  onAimModeChange?(mode: LoupeAimMode): void;
}

/** What a built loupe reads its settings, handlers, and source through, past the render that built it. */
interface LoupeRefs {
  settings: { current: LoupeSettings };
  events: { current: LoupeEvents };
  source: { current: RenderLayer<unknown>[] | null };
  /** Moves each time `source` is replaced. */
  sourceRevision: { current: number };
  stableSource: RenderLayer<unknown>[];
}

/** One number that moves whenever the canvas's painted version or the source does, for the lens's resampling. */
function contentVersionOf(api: SceneCanvasApi, sourceRevision: { current: number }): () => number {
  let painted = api.getPaintedVersion();
  let revision = sourceRevision.current;
  let version = 0;
  return () => {
    const p = api.getPaintedVersion();
    if (p !== painted || sourceRevision.current !== revision) {
      painted = p;
      revision = sourceRevision.current;
      version++;
    }
    return version;
  };
}

function buildLoupe(api: SceneCanvasApi, surface: HTMLCanvasElement, hud: Hud, refs: LoupeRefs): LoupeHandle {
  const { settings: settingsRef, events: eventsRef } = refs;
  const { mode, factor, visible, shape, icons, modeIcons, pinIcon } = settingsRef.current;
  const loupe = createLoupe({
    hud,
    canvas: surface,
    ...(api.element ? { input: api.element } : {}),
    ...(refs.source.current ? { source: refs.stableSource } : { views: api }),
    // The pane's rect of a shared surface, which the aim and the readback are relative to.
    region: () => api.getSurfaceRect(),
    mode,
    factor,
    ...(shape ? { shape } : {}),
    ...(icons ? { icons } : {}),
    ...(modeIcons ? { modeIcons } : {}),
    ...(pinIcon ? { pinIcon } : {}),
    camera: () => api.getView(),
    requestRedraw: () => api.requestRedraw(),
    contentVersion: contentVersionOf(api, refs.sourceRevision),
    onColorChange: (hex) => eventsRef.current.onColorChange(hex),
    onPick: (hex) => eventsRef.current.onPick?.(hex),
    onClose: () => eventsRef.current.onClose(),
    onModeChange: (m) => eventsRef.current.onModeChange?.(m),
    onFactorChange: (f) => eventsRef.current.onFactorChange?.(f),
    onAimModeChange: (m) => eventsRef.current.onAimModeChange?.(m),
  });
  loupe.window.setHidden(!visible);
  return loupe;
}

/** A loupe over `ref`'s canvas, kept to `settings`. It is built in the first commit that finds `ref` populated, and
 *  built again over a different canvas the ref is later given. `source` is the layers vector mode re-renders, or
 *  `null` for the canvas's own stack, scene and selection chrome; which of the two is read when the lens is built. */
export function useLoupe(
  ref: { current: SceneCanvasApi | null },
  hud: Hud,
  source: RenderLayer<unknown>[] | null,
  settings: LoupeSettings,
  events: LoupeEvents,
): void {
  // One stable layer delegating to the current `source`. Depending on
  // `source` directly would rebuild the loupe — losing position, size and
  // visibility — whenever the app re-memoizes a layer.
  const sourceRef = useLatest(source);
  const sourceRevision = useRef(0);

  // Same reason as `source`: fresh handlers or settings each render must not
  // rebuild the loupe and lose its position and size.
  const eventsRef = useLatest(events);
  const settingsRef = useLatest(settings);
  const stableSource = useRef<RenderLayer<unknown>[]>([{
    id: 'loupe-source',
    label: 'Loupe source',
    space: 'screen',
    // Through `drawOneLayer`, not `l.draw`: a source layer's `space` is its
    // own to declare, and calling `draw` directly drops a world layer's view
    // transform on the floor. The shim stays `'screen'` because its children
    // now carry their own.
    draw: (data, view, dims) => (sourceRef.current ?? []).flatMap((l) => drawOneLayer(l, data, view, dims)),
  }]).current;

  const built = useRef<{ api: SceneCanvasApi; hud: Hud; shape: WindowShapeKind | undefined; loupe: LoupeHandle } | null>(null);
  const { shape } = settings;
  // Every commit, not on deps: a canvas swapped in under the same ref object changes no dep.
  useEffect(() => {
    const api = ref.current;
    const was = built.current;
    if (was && was.api === api && was.hud === hud && was.shape === shape) return;
    was?.loupe.dispose();
    built.current = null;
    if (!api?.surface) return;
    const refs = { settings: settingsRef, events: eventsRef, source: sourceRef, sourceRevision, stableSource };
    built.current = { api, hud, shape, loupe: buildLoupe(api, api.surface, hud, refs) };
  });
  useEffect(() => () => { built.current?.loupe.dispose(); built.current = null; }, []);

  // A replaced source repaints the lens, and its color is read again from the new picture.
  const seenSource = useRef(source);
  useEffect(() => {
    if (seenSource.current === source) return;
    seenSource.current = source;
    sourceRevision.current++;
    built.current?.api.requestRedraw();
  }, [source]);

  const { visible, mode, factor } = settings;
  useEffect(() => { built.current?.loupe.window.setHidden(!visible); }, [visible]);
  useEffect(() => { built.current?.loupe.setMode(mode); }, [mode]);
  useEffect(() => { built.current?.loupe.setFactor(factor); }, [factor]);
}
