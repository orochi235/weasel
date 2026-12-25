/**
 * `<TrialOverview>` — the whole of a trial's content at a glance, in a panel
 * that floats over the stage: the visible rect, a crosshair where the pointer
 * is on the stage, and a press or drag that moves the stage's camera there.
 *
 * It is the labkit form of core's minimap contribution: the same
 * `minimap.center` / `minimap.pan` actions, run on a dispatcher of its own with
 * the trial's camera as `rootView`, and the same crosshair geometry.
 */
import type { View } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { type CSSProperties, type ReactNode, useContext, useId, useMemo, useRef } from 'react';
import { CameraContext, type CameraContextValue } from '../canvas/CameraInput';
import type { ViewportSize, WorldFrame } from '../canvas/worldSpec';
import {
  PersistedFloatingPanel,
  type PersistedFloatingPanelProps,
} from '../primitives/PersistedFloatingPanel';
import { OverviewInput } from './OverviewInput';
import { OverviewMarks } from './OverviewMarks';
import { ChromeCanvas, LayersCanvas } from './overviewCanvases';
import { overviewKeysFor, useOverviewKeys } from './overviewKeys';

/** What the view id each overview publishes its pointer under starts with; each adds its own suffix, so two overviews
 *  tell their pointers apart. */
export const OVERVIEW_VIEW_ID = 'overview';

/** A rect in the instrument's world. */
export type OverviewBounds = Rect;

/** What an overview's `render` is handed. */
export interface OverviewRenderArgs {
  /** The content's own size in CSS pixels, at zoom 1 — lay out at this size
   *  and the overview scales it to fit. */
  size: ViewportSize;
}

/** Props for `<TrialOverview>`. */
export interface TrialOverviewProps {
  /** The overview box, in CSS pixels. */
  width: number;
  height: number;
  /**
   * DOM content for the overview, laid out at the content's own size — for a
   * `stage` instrument, typically a lighter copy of what its `render` draws.
   * Never the instrument's own `render`: its effects would run twice. A canvas
   * instrument omits it, and the overview redraws the canvas's layers.
   */
  render?: (args: OverviewRenderArgs) => ReactNode;
  /** What to frame, in the instrument's world. Defaults to a stage's content
   *  rect; a canvas instrument, whose world has no edge, names one. */
  bounds?: OverviewBounds;
  /** Panel title. */
  title?: string;
  anchor?: PersistedFloatingPanelProps['anchor'];
  persist?: string;
  className?: string;
}

const PADDING = 6;

/** A world rect as a frame-local one. */
function toLocalRect(b: OverviewBounds, frame: WorldFrame): OverviewBounds {
  if (frame.yDir === 1) return b;
  return { x: b.x, y: -(b.y + b.height), width: b.width, height: b.height };
}

/** The camera that fits `rect` into `size`, `PADDING` in from every edge. */
function fitRect(rect: OverviewBounds, size: ViewportSize): View {
  const s = Math.min(
    Math.max(1, size.width - 2 * PADDING) / Math.max(rect.width, 1e-9),
    Math.max(1, size.height - 2 * PADDING) / Math.max(rect.height, 1e-9),
  );
  return {
    x: rect.x + rect.width / 2 - size.width / (2 * s),
    y: rect.y + rect.height / 2 - size.height / (2 * s),
    scale: { x: s, y: s },
  };
}

/**
 * A trial's overview. Mount it from an instrument's `render` (a canvas
 * instrument) or `stage.overlay` (a DOM stage) — anywhere inside the trial's
 * camera.
 */
export function TrialOverview(props: TrialOverviewProps) {
  const camera = useContext(CameraContext);
  if (!camera) return null;
  return <Overview {...props} camera={camera} />;
}

function Overview({
  width,
  height,
  render,
  bounds,
  title = 'Overview',
  anchor = 'bottom-left',
  persist,
  className,
  camera,
}: TrialOverviewProps & { camera: CameraContextValue }) {
  const size = useMemo(() => ({ width, height }), [width, height]);
  const content = bounds ? toLocalRect(bounds, camera.frame) : camera.content;
  // `content` is rebuilt every render, so the fit keys on its numbers.
  const framed = content !== null && content !== undefined;
  const { x = 0, y = 0, width: w = 0, height: h = 0 } = content ?? {};
  const fit = useMemo(
    () =>
      framed ? fitRect({ x, y, width: w, height: h }, size) : { x: 0, y: 0, scale: { x: 1, y: 1 } },
    [framed, x, y, w, h, size],
  );
  // The DOM content is the stage's, laid out where the stage lays it out, whatever part of it `bounds` frames.
  const picture = camera.content ?? content;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const viewId = `${OVERVIEW_VIEW_ID}:${useId()}`;
  useOverviewKeys(boxRef, camera, content);

  return (
    <PersistedFloatingPanel
      anchor={anchor}
      className={className ? `lk-overview ${className}` : 'lk-overview'}
      {...(persist ? { persist } : {})}
    >
      <div className="lk-overview__title">{title}</div>
      <div
        ref={boxRef}
        className="lk-overview__box"
        data-no-drag
        style={boxVars(size)}
        role="application"
        aria-roledescription="overview"
        aria-label={
          framed
            ? `${title}: arrow keys move the view, Home centers it`
            : `${title}: arrow keys move the view`
        }
        aria-keyshortcuts={overviewKeysFor(framed)}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: role="application" is the interactive case — its arrow and Home keys reach it only with focus.
        tabIndex={0}
      >
        {render && picture ? (
          // A read-only copy: inert, so a link or button in it takes neither focus nor a press.
          <div className="lk-overview__content" style={contentVars(fit, picture)} inert>
            {render({ size: { width: picture.width, height: picture.height } })}
          </div>
        ) : null}
        {render ? null : <LayersCanvas fit={fit} size={size} frame={camera.frame} />}
        <OverviewMarks fit={fit} camera={camera} />
        <ChromeCanvas fit={fit} size={size} camera={camera} viewId={viewId} />
        <OverviewInput boxRef={boxRef} fit={fit} camera={camera} viewId={viewId} />
      </div>
    </PersistedFloatingPanel>
  );
}

// The box's size and the content's camera change with props, and a transform
// has nowhere to live but the element's own style: set as custom properties
// the stylesheet reads, as `<Stage>` does.
function boxVars(size: ViewportSize): CSSProperties {
  return {
    ['--lk-overview-w' as string]: `${size.width}px`,
    ['--lk-overview-h' as string]: `${size.height}px`,
  } as CSSProperties;
}

function contentVars(fit: View, content: OverviewBounds): CSSProperties {
  const s = fit.scale.x;
  return {
    ['--lk-overview-x' as string]: `${(content.x - fit.x) * s}px`,
    ['--lk-overview-y' as string]: `${(content.y - fit.y) * s}px`,
    ['--lk-overview-zoom' as string]: String(s),
    ['--lk-overview-cw' as string]: `${content.width}px`,
    ['--lk-overview-ch' as string]: `${content.height}px`,
  } as CSSProperties;
}
