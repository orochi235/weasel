import type { TokenHook } from '../hooks.ts';

/** Override hooks for the colors a canvas paints its chrome in that are one color in every mode; the ones that differ by
 *  mode are the built-in theme's `canvas-*` tokens. Each is read off the canvas element, so it can be set on it or
 *  anything above it, and must be a plain color: hex, `rgb()`, or `rgba()`. */
export const CANVAS_HOOKS: readonly TokenHook[] = [
  {
    name: 'canvas-rotate-band',
    type: 'color',
    value: 'rgba(26, 19, 13, 0.12)',
    description: 'The ring outside a canvas’s selection that turns it.',
  },
  {
    name: 'canvas-cut',
    type: 'color',
    value: '#e23b3b',
    description: 'A cut being drawn on a canvas, and the outline of what one would delete.',
  },
  {
    name: 'canvas-cut-fill',
    type: 'color',
    value: 'rgba(226, 59, 59, 0.35)',
    description: 'Fill of what a cut would delete.',
  },
  {
    name: 'canvas-falloff',
    type: 'color',
    value: 'rgba(52, 120, 246, 0.28)',
    description: 'How far along a path a soft edit reaches.',
  },
  {
    name: 'canvas-lock',
    type: 'color',
    value: '#d9480f',
    description: 'The line or circle a dragged point is held to.',
  },
  {
    name: 'canvas-target',
    type: 'color',
    value: '#1f8fff',
    description: 'What a dragged item would be dropped on, and where it would land.',
  },
  {
    name: 'canvas-anchor',
    type: 'color',
    value: '#3478f6',
    description: 'An open path’s outline, the edges of its anchors, and a selected anchor’s face.',
  },
  {
    name: 'canvas-anchor-fill',
    type: 'color',
    value: '#ffffff',
    description: 'Face of an anchor, and of the other small handles drawn like one.',
  },
  {
    name: 'canvas-anchor-marquee-fill',
    type: 'color',
    value: 'rgba(52, 120, 246, 0.08)',
    description: 'Fill of a marquee over an open path’s anchors.',
  },
  {
    name: 'canvas-point-rim',
    type: 'color',
    value: '#10161d',
    description: 'Edge of a dot marking one point of a path: a width, a weight.',
  },
  {
    name: 'canvas-point-idle',
    type: 'color',
    value: '#8a94a3',
    description: 'Face of such a dot with nothing set on it.',
  },
  {
    name: 'canvas-view-marker',
    type: 'color',
    value: '#ffffff',
    description: 'Frame showing where another view of the same canvas is aimed.',
  },
  {
    name: 'canvas-pen-done',
    type: 'color',
    value: '#8a7a5e',
    description: 'A subpath the pen has finished, behind the one it is drawing.',
  },
  {
    name: 'canvas-comb',
    type: 'color',
    value: 'rgba(224, 102, 58, 0.75)',
    description: 'The curvature comb along an open path.',
  },
  {
    name: 'canvas-direction',
    type: 'color',
    value: '#e8590c',
    description: 'Arrows showing which way a path runs.',
  },
  {
    name: 'canvas-poise',
    type: 'color',
    value: '#9b6bd6',
    description: 'A path’s poise grips and their lines.',
  },
  {
    name: 'canvas-constraint',
    type: 'color',
    value: '#0e9f8e',
    description: 'Marks of a path’s constraints.',
  },
  {
    name: 'canvas-constraint-conflict',
    type: 'color',
    value: '#e5484d',
    description: 'Marks of a constraint that cannot hold.',
  },
  {
    name: 'canvas-grid',
    type: 'color',
    value: 'rgba(128, 128, 128, 0.25)',
    description: 'Lines of a canvas’s grid.',
  },
  {
    name: 'canvas-grid-accent',
    type: 'color',
    value: 'rgba(128, 128, 128, 0.45)',
    description: 'The grid’s heavier line, every few cells.',
  },
  {
    name: 'canvas-grid-sub',
    type: 'color',
    value: 'rgba(128, 128, 128, 0.12)',
    description: 'The grid’s subdivisions.',
  },
  {
    name: 'canvas-grid-cell',
    type: 'color',
    value: 'rgba(127, 176, 105, 0.15)',
    description: 'A grid cell highlighted under the pointer.',
  },
  {
    name: 'canvas-bone',
    type: 'color',
    value: '#4f9cf7',
    description: 'Bones and joints of a rig.',
  },
  {
    name: 'canvas-symmetry',
    type: 'color',
    value: 'rgba(0, 140, 255, 0.9)',
    description: 'Mirror lines and handles of a symmetry guide.',
  },
  {
    name: 'canvas-symmetry-faint',
    type: 'color',
    value: 'rgba(0, 140, 255, 0.35)',
    description: 'The lighter lines of a symmetry guide: its spokes, steps, and lattice.',
  },
  {
    name: 'canvas-diagram-handle',
    type: 'color',
    value: '#3b6fd4',
    description: 'Edge of a diagram’s waypoints, segment bars, and add-lane button.',
  },
  {
    name: 'canvas-port-edge',
    type: 'color',
    value: '#16222c',
    description: 'Edge of a diagram’s port.',
  },
  {
    name: 'canvas-axis-x',
    type: 'color',
    value: '#e5484d',
    description: 'The x arrow of a 3D move handle.',
  },
  {
    name: 'canvas-axis-y',
    type: 'color',
    value: '#46a758',
    description: 'The y arrow of a 3D move handle.',
  },
  {
    name: 'canvas-axis-z',
    type: 'color',
    value: '#3e7bf6',
    description: 'The z arrow of a 3D move handle.',
  },
];
