import { useMemo } from 'react';
import {
  HOME_VIEW, fitViewToBounds, pagesBounds,
  type AimSource, type PlacedPage, type SceneCanvasApi, type SurfaceContribution, type View,
} from '@weasel-js/core';
import { createMinimapContribution } from '@weasel-js/minimap';
import { useColorHex } from '@weasel-js/theme/react';

/** The minimap's size in CSS pixels, and its distance from the corner it sits in. */
const MINIMAP = { width: 180, height: 60 };
const INSET = 8;

/** Where the minimap sits on a canvas of size `dims`: its bottom right corner. */
export function minimapRectIn(dims: { width: number; height: number }) {
  return { ...MINIMAP, x: dims.width - MINIMAP.width - INSET, y: dims.height - MINIMAP.height - INSET };
}

/** The minimap's camera: every page, fitted with a margin of 8 CSS pixels. */
export function minimapViewFor(pages: readonly PlacedPage[]): View {
  const run = pagesBounds(pages);
  return (run && fitViewToBounds(run, MINIMAP, HOME_VIEW, { padding: 8 })) ?? HOME_VIEW;
}

// --8<-- [start:create-aim-source]
/** A view on another canvas, handed to a marker by value: what it shows, read from that canvas, the writer that moves
 *  it there, and a subscription that repaints the marker after each frame the view paints, which is how a pan, a zoom,
 *  or a move of the seam reaches the minimap. */
export function createAimSource(canvas: SceneCanvasApi): AimSource {
  return {
    aim: () => canvas.aimOf(null),
    setAim: (aim) => { canvas.setAim(null, aim); },
    subscribe: (listener) => canvas.subscribeFrame(listener),
  };
}
// --8<-- [end:create-aim-source]

// --8<-- [start:minimap]
/** The minimap the left view carries, once the right one is mounted. Its indicator shows the left view, its own
 *  canvas's, and a marker outlines `right`, each in the color of its view's header. */
export function useMinimap(pages: readonly PlacedPage[], right: SceneCanvasApi | null): readonly SurfaceContribution[] {
  // The canvas paints plain colors, so each is a value, read from the theme the app is under.
  const hex = useColorHex();
  const accent = hex({ ref: 'accent' });
  const secondary = hex({ ref: 'secondary' });
  const ground = hex({ ref: 'surface' });
  return useMemo(() => (right ? [createMinimapContribution({
    rect: (_view, dims) => minimapRectIn(dims),
    fit: () => minimapViewFor(pages),
    background: ground,
    indicatorStyle: { stroke: accent, width: 2, dash: [] },
    markers: [{ id: 'right', source: createAimSource(right), style: { stroke: secondary, width: 2, dash: [] } }],
  })] : []), [pages, right, accent, secondary, ground]);
}
// --8<-- [end:minimap]
