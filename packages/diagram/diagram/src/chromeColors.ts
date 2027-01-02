import { CHROME_COLORS, chromeColorFrom, type ChromeColorRole, type ChromeState } from '@weasel-js/core';
import type { CommandFill, CommandStroke } from '@weasel-js/paint';

/** The theme roles a diagram's handles are drawn in, past the kit's own (`CHROME_COLORS`). */
export const DIAGRAM_COLORS = {
  /** The edge of a waypoint's dot, a segment's bar, and the add-lane button. */
  handle: { token: '--wzl-canvas-diagram-handle', fallback: '#3b6fd4' },
  /** The edge of a port, whose face is the connector color. */
  portEdge: { token: '--wzl-canvas-port-edge', fallback: '#16222c' },
} as const satisfies Readonly<Record<string, ChromeColorRole>>;

/** A route or lane handle's face and edge: `opts`', else the colors the view `state` is for gives them. */
export function handleLookIn(
  state: ChromeState, opts: { fill?: CommandFill; stroke?: CommandStroke },
): { fill: CommandFill; stroke: CommandStroke } {
  return {
    fill: opts.fill ?? { paint: { kind: 'solid', color: chromeColorFrom(state, CHROME_COLORS.anchorFill) } },
    stroke: opts.stroke ?? { paint: { kind: 'solid', color: chromeColorFrom(state, DIAGRAM_COLORS.handle) }, width: 1.5 },
  };
}

/** A port's face and edge. */
export interface PortLook { fill: CommandFill; stroke: CommandStroke }

/** A port's look where its options give none of it. */
export function portLookIn(state: ChromeState): PortLook {
  return {
    fill: { paint: { color: chromeColorFrom(state, CHROME_COLORS.connector) } },
    stroke: { paint: { color: chromeColorFrom(state, DIAGRAM_COLORS.portEdge) }, width: 1 },
  };
}
