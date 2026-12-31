import {
  createScene, HOME_VIEW, SceneCanvas, WeaselProvider, useScene, type CanvasSize, type RectPose, type Scene,
} from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { Paint } from '@weasel-js/paint';
import type { View } from '@weasel-js/geom';
import * as corePresets from '@weasel-js/core/presets';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactElement } from 'react';
import { createTextPreset } from '@weasel-js/text-tools';
import { createPlotEditingContribution } from './editing/createPlotEditingContribution';
import { usePlotTextEdit } from './editing/textEdit';
import { textMeasure, type PlotMeasure } from './measure';
import type { PlotData } from './plotData';
import { plotSummarizes, registerPlotShape } from './plotShape';
import { plotRootsIn, plotSpecs, replacePlotData, type PlotSceneData, type PlotSpec } from './plotScene';
import { usePlotPropsSync } from './plotViewSync';
import type { PlotTheme } from './theme';
import * as presets from '@weasel-js/editing/presets';

/** A scene holding one chart, as {@link createPlotScene} makes it: what {@link PlotView} shows when its host owns the
 *  chart's history. */
export type PlotScene = Scene<PlotSceneData, 'main', RectPose>;

/** Options for {@link createPlotScene}. */
export interface CreatePlotSceneOptions {
  /** The size the chart is first laid out at, before a view lays it out at its own. Default 300 × 150, the HTML
   *  canvas's default size. */
  width?: number;
  height?: number;
  /** Default the weasel theme's dark mode. */
  theme?: PlotTheme;
  measure?: PlotMeasure;
}

/**
 * A scene holding the chart `data`, with an undo history of its own, for a host to pass to {@link PlotView} as
 * `scene`. Commit an edit of the spec with `replacePlotData(scene, plotRootsIn(scene)[0], next, { label })`, one undo
 * entry beside the view's own; the scene and its history outlive any view showing it.
 */
export function createPlotScene(data: PlotData, opts: CreatePlotSceneOptions = {}): PlotScene {
  const { width = 300, height = 150, theme, measure } = opts;
  const initial = plotSpecs(data, {
    id: ROOT, box: { x: 0, y: 0, width, height }, ...(theme ? { theme } : {}), ...(measure ? { measure } : {}),
  });
  return createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: initial as PlotSpec[] });
}

/** What a {@link PlotView} shows: a chart it keeps in a scene of its own, or a scene its host keeps. */
export type PlotViewSource =
  | {
    /** The chart. A new value redraws it, with no undo entry. One that differs in structure from the chart in view
     *  is another chart and clears the view's history, whose entries edited the one it replaced; a copy equal to what
     *  `onChange` reported keeps it. So a host that rewrites each reported spec into a different one drops undo. The
     *  view's history lives and dies with the view. */
    data: PlotData;
    scene?: undefined;
  }
  | {
    /** A host's chart scene ({@link createPlotScene}). Its spec is the chart, and its history holds both the view's
     *  edits and the host's own commits, kept when the view unmounts. */
    scene: PlotScene;
    data?: undefined;
  };

/** Props for {@link PlotView}. */
export type PlotViewProps = PlotViewSource & {
  /** Hears each edit a drag or a text edit commits, with the spec it leaves. Undo and redo in the view report too. */
  onChange?: (data: PlotData) => void;
  /** CSS pixels. Omit it, or `height`, and the view fills its parent on that axis and lays the chart out at the
   *  measured size; the chart is drawn once there is one. */
  width?: number;
  height?: number;
  /** Default the weasel theme's dark mode. */
  theme?: PlotTheme;
  measure?: PlotMeasure;
  background?: Paint;
  className?: string;
  'aria-label'?: string;
};

const ROOT = 'plot';
const HOST_STYLE = { position: 'relative' } as const;
/** A filling view's box is its parent's on each axis it fills, which the canvas inside then fills. */
const fillStyle = (width: number | undefined, height: number | undefined) => ({
  ...HOST_STYLE, ...(width === undefined ? { width: '100%' } : {}), ...(height === undefined ? { height: '100%' } : {}),
});
// The chart's nodes are drawn from its spec, so the general edits (delete, nudge, group, paste) stay off: they would
// change nodes the spec owns.
const FEATURES = [presets.pick, presets.escape] as const;
/** A summarizing chart zooms in from its whole, never out past it. */
const SUMMARY_VIEWPORT = { zoom: { min: 1 }, touchZoom: { min: 1 }, recenter: () => HOME_VIEW } as const;
/** The device pixels to a CSS pixel, which a summary's spacing is measured in. */
const pixelRatio = (): number => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1);

/**
 * A chart on its own canvas, edited by dragging its marks (a bar's end, a
 * line's point, a task's span) and by double-clicking its text to edit it in
 * place. Each edit is one undo entry. Text paints only
 * in a registered font family, so register the theme's (`registerCanvasFont`).
 *
 * A chart whose values stand too close to tell apart when shown whole draws as a summary of them, and only then
 * the view pans and zooms (core's `view` preset): zooming in brings its marks, and their drag handles, back, and
 * Cmd+0 (Ctrl+0) returns to the whole chart, which the view never zooms out or pans past.
 */
export function PlotView(props: PlotViewProps): ReactElement {
  return (
    <WeaselProvider>
      <Inner {...props} />
    </WeaselProvider>
  );
}

function Inner(props: PlotViewProps): ReactElement {
  const { data, onChange, width, height, theme, measure, background, className, 'aria-label': label } = props;
  const fills = width === undefined || height === undefined;
  const [measured, setMeasured] = useState<CanvasSize | null>(null);
  const size = useMemo(() => {
    if (width !== undefined && height !== undefined) return { width, height };
    return measured === null ? null : { width: width ?? measured.width, height: height ?? measured.height };
  }, [width, height, measured]);
  // A chart of its own, laid out at its given size; a filling one gets its root once measured.
  const [initial] = useState(() => (data === undefined || size === null ? [] : plotSpecs(data, {
    id: ROOT, box: { x: 0, y: 0, ...size }, ...(theme ? { theme } : {}), ...(measure ? { measure } : {}),
  })));
  const own = useScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: initial as PlotSpec[] });
  const scene = props.scene ?? own;
  const rootId = useMemo(() => (props.scene ? plotRootsIn(props.scene as never)[0] ?? ROOT : ROOT), [props.scene]);
  usePlotPropsSync(scene, rootId, data, size === null ? null : { ...size, theme, measure }, onChange);

  // Read through a ref, so a measure passed inline does not rebuild the editing, and re-register it, on every render.
  const latestMeasure = useLatest(measure);
  useEffect(() => registerPlotShape({ scene, ...(measure ? { measure } : {}) }), [scene, measure]);
  const editing = useMemo(() => createPlotEditingContribution({
    scene: scene as never, measure: (text, font) => (latestMeasure.current ?? textMeasure)(text, font),
  }), [scene, latestMeasure]);
  const ambient = useMemo(() => [editing], [editing]);
  const textEditor = usePlotTextEdit(scene as never, (edit) => replacePlotData(scene, edit.rootId, edit.data, {
    label: edit.label, ...(measure ? { measure } : {}),
  }));

  // Read on each scene change, so an edit or a new size that makes the chart summarize, or stop, is seen.
  const summarizing = () => plotSummarizes(scene.get(rootId as never), { ...(measure ? { measure } : {}), pixelRatio: pixelRatio() });
  const summarizes = useSyncExternalStore(scene.subscribe, summarizing, summarizing);
  const [view, setView] = useState<View>(HOME_VIEW);
  // A chart that starts or stops summarizing is shown whole: one that stops has nothing left to zoom it back.
  const [wasSummarizing, setWasSummarizing] = useState(summarizes);
  if (wasSummarizing !== summarizes) {
    setWasSummarizing(summarizes);
    setView(HOME_VIEW);
  }
  const bounds = useMemo(() => (size === null ? undefined : { x: 0, y: 0, width: size.width, height: size.height }), [size]);

  const features = useMemo(
    () => [...FEATURES, ...(summarizes ? [corePresets.view] : []), createTextPreset({ editor: textEditor })],
    [textEditor, summarizes],
  );

  return (
    // Positioned, so the in-place text editor's overlay is placed against the box it is measured from.
    <div className={className} data-wzl-plot="" style={fills ? fillStyle(width, height) : HOST_STYLE}>
      <SceneCanvas
        scene={scene}
        features={features}
        enableKeybindings
        ambient={ambient}
        width={width}
        height={height}
        {...(fills ? { onResize: setMeasured } : {})}
        view={view}
        onViewChange={setView}
        {...(summarizes ? { viewport: SUMMARY_VIEWPORT, ...(bounds ? { viewBounds: bounds } : {}) } : {})}
        {...(background ? { backgroundFill: background } : {})}
        {...(label ? { 'aria-label': label } : {})}
      />
    </div>
  );
}
