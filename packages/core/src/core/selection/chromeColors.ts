/**
 * The colors a canvas paints its chrome in, by role. A canvas paint is a plain color, never a
 * `var(--wzl-…)`, so each role names the theme token it follows and the view drawing it resolves
 * that token, once per paint, off the host's record or the element the canvas sits in.
 */
import { getOwn } from '@weasel-js/registry';
import { parseColor } from '@weasel-js/paint';

/** One part of the chrome's color: the theme token it follows, and what it is under no theme. */
export interface ChromeColorRole {
  readonly token: `--${string}`;
  readonly fallback: string;
}

/**
 * Chrome colors a host hands a canvas, by token name, each a color a paint can hold. A theme's
 * resolved record (`resolveTheme`, or `useTheme().resolved`) is one as it stands.
 */
export type ChromeColors = Readonly<Record<string, string>>;

/** Answers a role's color in the view asking, now. */
export type ChromeColorReader = (role: ChromeColorRole) => string;

/** The roles the kit's own chrome is painted in. A package with chrome of its own declares its roles beside it. */
export const CHROME_COLORS = {
  /** The outline round what is selected. */
  selection: { token: '--wzl-canvas-selection', fallback: '#f0e0a8' },
  /** A resize handle's face, and the rotate badge. */
  handle: { token: '--wzl-canvas-handle', fallback: '#d4c4a8' },
  handleEdge: { token: '--wzl-canvas-handle-edge', fallback: '#1a130d' },
  /** The ring outside a selection that turns it. */
  rotateBand: { token: '--wzl-canvas-rotate-band', fallback: 'rgba(26, 19, 13, 0.12)' },
  /** A gesture's own shape: a marquee, a lasso, an insert preview, a path shown for reference. */
  gesture: { token: '--wzl-canvas-gesture', fallback: '#a48bd4' },
  gestureFill: { token: '--wzl-canvas-gesture-fill', fallback: 'rgba(164, 139, 212, 0.18)' },
  /** A path a gesture has taken. */
  picked: { token: '--wzl-canvas-picked', fallback: '#7d5fc0' },
  pickedFill: { token: '--wzl-canvas-picked-fill', fallback: 'rgba(164, 139, 212, 0.45)' },
  /** A cut, and what one would delete. */
  cut: { token: '--wzl-canvas-cut', fallback: '#e23b3b' },
  cutFill: { token: '--wzl-canvas-cut-fill', fallback: 'rgba(226, 59, 59, 0.35)' },
  /** A line being drawn between two things. */
  connector: { token: '--wzl-canvas-connector', fallback: '#7ba7c7' },
  /** How far a soft edit reaches. */
  falloff: { token: '--wzl-canvas-falloff', fallback: 'rgba(52, 120, 246, 0.28)' },
  lock: { token: '--wzl-canvas-lock', fallback: '#d9480f' },
  /** Where a dragged item would land, and what it would land on. */
  target: { token: '--wzl-canvas-target', fallback: '#1f8fff' },
  refused: { token: '--wzl-canvas-refused', fallback: '#ff5d5d' },
  /** The open path's outline and its anchors' edges, a selected anchor's face included. */
  anchor: { token: '--wzl-canvas-anchor', fallback: '#3478f6' },
  anchorFill: { token: '--wzl-canvas-anchor-fill', fallback: '#ffffff' },
  anchorMarqueeFill: { token: '--wzl-canvas-anchor-marquee-fill', fallback: 'rgba(52, 120, 246, 0.08)' },
  /** An anchor's control lines, and the dots at their ends. */
  control: { token: '--wzl-canvas-control', fallback: '#7da7e8' },
  controlFill: { token: '--wzl-canvas-control-fill', fallback: 'rgba(125, 167, 232, 0.5)' },
  /** The edge of a dot marking one point of a path, and the face of one with nothing set. */
  pointRim: { token: '--wzl-canvas-point-rim', fallback: '#10161d' },
  pointIdle: { token: '--wzl-canvas-point-idle', fallback: '#8a94a3' },
  /** What a snap landed on. */
  snap: { token: '--wzl-canvas-snap', fallback: '#e8742c' },
  /** Guides, and the gaps a snap measured. */
  guide: { token: '--wzl-canvas-guide', fallback: '#3aa0ff' },
  /** The dashed frame round the group being worked inside. */
  enteredGroup: { token: '--wzl-entered-group', fallback: '#a48bd4' },
  /** One view's aim, drawn inside another's frame. */
  viewMarker: { token: '--wzl-canvas-view-marker', fallback: '#ffffff' },
} as const satisfies Readonly<Record<string, ChromeColorRole>>;

/** `color` where a paint can hold it, else the role's fallback: a `color-mix()` or a misspelling would not draw. */
function paintable(color: string, fallback: string): string {
  try {
    parseColor(color);
    return color;
  } catch {
    return fallback;
  }
}

/** A role's color out of `colors`, else out of `read`, else its fallback. */
export function resolveChromeColor(
  { token, fallback }: ChromeColorRole, colors: ChromeColors | undefined, read?: (token: `--${string}`) => string,
): string {
  const color = (colors && getOwn(colors, token)) || read?.(token);
  return color ? paintable(color, fallback) : fallback;
}

/**
 * A role's color in the view drawing: `source` is what a layer's `draw` is handed, or an
 * affordance's `ChromeState`. Plain data answers the role's fallback. Ask at each paint, so a
 * theme switch shows.
 */
export function chromeColorFrom(source: unknown, which: ChromeColorRole): string {
  const given = source as { getChromeState?: () => unknown; chromeColor?: ChromeColorReader } | null | undefined;
  const state = typeof given?.getChromeState === 'function' ? given.getChromeState() as typeof given : given;
  return typeof state?.chromeColor === 'function' ? state.chromeColor(which) : which.fallback;
}
