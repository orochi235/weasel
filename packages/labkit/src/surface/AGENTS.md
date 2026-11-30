# Surface — Agent Guide

`src/surface/` lets a lab drive a renderer labkit does not own. labkit publishes
rects, dirtiness, DPR and one rAF; the consumer keeps the GL.

Use this rather than the `canvas` capability when the renderer is not labkit's —
three.js, a raw WebGL context, anything with its own render loop. One canvas per
trial is one WebGL context per trial, and browsers cap those around 8–16, so more
than a few 3D tiles have to share one surface.

## Files

| File | Role |
|---|---|
| `rect.ts` | The `Rect` and `Box` types |
| `composeRects.ts` | Tile boxes into surface-relative rects; both are viewport-relative, so it is a subtraction |
| `clip.ts` | `clipToAncestors` — a tile's box cut by every ancestor that clips its overflow, and by the viewport |
| `measureTiles.ts` | Every tile's rect and its visible part, measured in one pass |
| `deviceRect.ts` | `toDeviceRect` — y-flip and device-grid snapping for a GL viewport |
| `useTiledSurface.ts` | Dirty set, rAF coalescing, DPR, re-tile clears |
| `shadowScrolls.ts` | Re-measures on a scroll inside a shadow root holding a tile, which never reaches the document |
| `useElementWatch.ts` | Re-measures on a tile or the container resizing, and on a tile moving with nothing resizing |
| `observeLater.ts` | Starts a `ResizeObserver` watch from the next task, never inside another observer's delivery |
| `SurfaceContext.ts` | Carries the handle down |
| `useSurfaceTile.ts` | `useSurfaceTile(id)`, `useTileId(id)`, `useSurface()`, `useSurfaceOptional()` |

## Shape of a consumer

```tsx
const surface = useTiledSurface({
  onFrame: ({ dirty, rects, dpr, size }) => {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.setSize(size.width, size.height, false);
    for (const id of dirty) {
      const rect = rects.get(id);
      if (!rect) continue;
      const v = toDeviceRect(rect, size.height, dpr);
      // ... setViewport / setScissor / render
    }
  },
});
```

A tile drawing a 3D scene inside a trial takes its camera from `useOrbitView()`
and hands the same element to its `viewportRef`, so the trial's orbit gestures
land on the tile; `examples/3d-lab` composes the two refs. Leave the
instrument's `orbit` out and the camera cannot move; labkit warns in
development (`src/canvas/AGENTS.md`, "The orbit").

`onFrame` carries **every** tile's rect, not only the dirty ones — a scissored
draw has to know where it is drawing relative to a surface that may have resized
under it. It runs before this frame's painters, and what it invalidates paints
in the same frame: a buffer the owner just resized is blank, and every tile owes
a repaint.

## A rect is where a tile is, not how much of it shows

A tenant's pixels and its chrome live on the surface, outside whatever clips the
tile's element, so a tile panned out of its stage would be drawn over the trial
beside it. A frame carries `visible` beside `rects`, keyed alike: each rect cut by
every ancestor that clips its overflow, zero-sized when nothing shows. Scissor and
position chrome by `visible`; place the drawing against `rects`. A change to
either re-tiles. `<Stage>` re-measures when its viewport resizes; a host that
resizes some other clipping element without moving a tile calls
`invalidateRects()`.

## A tile id is scoped to its trial

The tile namespace is one lab-wide map, but an instrument names its regions once
and every trial of it declares those same names. `useSurfaceTile` registers under
`useTileId(id)` — `<trial>/<id>` inside a trial — and a frame's `rects` are keyed
the same way, so a host looking a tile up calls `useTileId` for the key. Unscoped,
the second trial to mount takes the first one's rect *and* its painter, and the
first is never told it moved again: it keeps the box it was measured at while it
was the only trial open.

## The unit is a rect, not a trial

`useSurfaceTile(id)` attaches to whatever element the surface should draw into. A
trial may register one, or none: a trial holding a drawn pane beside an undrawn
one contributes a single rect, and a trial with nothing to draw contributes none.

## An expanded tile

A `<Lightbox>` lifts its tile into the browser's top layer, which takes it out
from under the buffers. So the lab declares its two buffer layers with
`<LightboxLayers>` (`src/lab/LabSurface.tsx`), and an open lightbox lifts the
under layer, then itself, then the over layer — the same stacking as before,
each covering the window. The over layer is the surface container, so the
surface re-measures against the window and the buffers resize. The lightbox
also scopes the surface to everything it lifted — itself and those layers.
Tiles outside all of them leave `rects`, are not painted, and the retile clears
them, while a tile inside a lifted layer (the lab's lens canvas) stays.
`useTileInScope` tells a tenant's own chrome on the surface (the annotation
input box) to hide. A host owning its own surface does the same for its
buffers, or an expanded tile shows without them.

## Traps

- **Open the context with core's `CANVAS_CONTEXT_ATTRIBUTES`.** labkit never
  opens it, so whichever tenant paints first fixes the attributes for every
  tenant of that buffer, and a weasel renderer refuses a context without a
  stencil buffer. Its `preserveDrawingBuffer` matters too: a partial redraw
  touches one tile, and without it the default framebuffer's contents are
  undefined after the page composites, so every other tile goes black.
- **Gutters lie outside every scissor**, so a tile that moves leaves its old
  picture where nothing will paint over it — a cloned trial strands the whole
  previous layout in the gap. Register a `registerClear(id, fn)` beside the
  painter: every registered clear runs, before any painter, on a frame where
  `frame.retiled` is true. A tenant must not clear from its own painter, because
  tenants paint in sequence and the second would wipe the first.
- **The owner cannot clear for you.** labkit owns the canvas, never the context,
  and `canvas.width = <its own value>` resizes nothing, so it clears nothing —
  the DOM trick that resets a 2D canvas is a no-op here. Only the context that
  drew the pixels can erase them, which is why the clear is a tenant's to
  register.
- **There are two shared buffers, and the default is the wrong one for an opaque
  tenant.** `useSurfaceCanvas()` gives you the buffer *over* the trial DOM,
  which is what a mark annotating an instrument wants and what every tenant
  predating the split asked for. A renderer that fills its tile buries anything
  the pane draws, so it wants `useSurfaceCanvas('under')` and a transparent
  pane. Both buffers share one set of tile rects — rects are measured against
  the surface container either way — so nothing else about a tenant changes.
- **A tenant whose tile covers the whole surface gets a buffer of its own.** A
  weasel renderer clears the rect it paints on every frame, so one whose rect
  is the whole buffer erases every co-tenant's pixels each time it redraws.
  `useSurfaceCanvas('top')` claims a third buffer, above `over`, that mounts
  only while something claims it; the lab's lenses are its tenant. It shares
  the same tile rects. A host owning its own surface offers it by publishing
  `top` and `claimTop` in its `SurfaceCanvases`. A `<Lab>` under a host that
  offers none makes its own on the host's container, as a tile of the host's
  surface whose registered clear sizes it (`src/lab/LentTopBuffer.tsx`); a
  tenant outside any lab gets null there, and `useSurfaceCanvas('top')` warns
  in dev.
- **A tile that moves without resizing** gives `ResizeObserver` nothing to
  report, so every tile is also watched with `watchElementMove`
  (`@weasel-js/react`), and the surface keeps measuring until two measurements
  agree, which catches where an animated move *lands*. Without either, a tile
  pushed by a sibling settling paints, and takes input, at where it was first
  measured. `Workspace` also invalidates rects off the grid's own
  `node.placementChanged`, which reaches the surface before the move is laid out.

## Testing

No WebGL in the suite. The arithmetic is pure and tested directly; the hook is
tested with `getBoundingClientRect` stubbed per element, because jsdom measures
everything as zero.

Which layer a tenant landed on is not testable here at all — jsdom resolves no
`z-index`, so `Lab.surface.test.tsx` asserts source order and says in the test
that it is a proxy. A browser settles it, and the probe has to be a **child of
the tile's own element**: one appended to `<body>` is outside the stacking
context the buffers sit in, so it paints over everything and reports success
whichever buffer the tenant chose. Measured against the 3D lab with a magenta
div inside `.td-pane` — on `'under'` the div survives, on `'over'` it reads back
as the viewport's own background.
