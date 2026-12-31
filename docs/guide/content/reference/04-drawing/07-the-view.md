---
packages: [core]
---

# 4.7 The view

The **viewport** is the part of the world a canvas shows. Its state is a **view**: a plain value that says
which world point sits at the canvas's top-left corner and how many pixels a world unit covers. Everything
here comes from `@weasel-js/core`; the `View` type itself and `ZOOM_FLOOR` are `@weasel-js/geom`'s.

Views inside a canvas, the minimap, and parallax are [§4.8](08-views-within-a-canvas-and-parallax.md).
Animating the camera is [§8.5](../08-motion/05-animating-a-scene.md). The guide teaches this in
[Chapter 3](../../03-where-things-are.md).

## The word "viewport"

In code, `viewport` names three things, none of them a type you construct:

| Where | What it is |
|---|---|
| `packages/core/src/core/viewport/` | The directory that owns the view: its math, fitting, clamping, and animation. |
| `<SceneCanvas viewport={…}>` | Options for the navigation that `presets.view` turns on. See [Navigation](#navigation). |
| `viewport.*` | The navigation actions: `viewport.wheelPan`, `viewport.zoom`, `viewport.touchZoom`, `viewport.dragPan`. |

A *viewport layer* (`createViewportLayer`) is something else: an inset view drawn inside a canvas, covered in §4.8.

## `View`

```ts
type View = { x: number; y: number; scale: { x: number; y: number } };
```

`x` and `y` are the world point drawn at the canvas's top-left. `scale` is pixels per world unit, per axis.
A world point `p` lands on screen at `(p.x - view.x) * view.scale.x` (and the same in `y`), in CSS pixels from
the canvas's top-left.

- **Scale is per axis.** A timeline can zoom in `x` alone. `viewZoom(view)` gives one number when you need it:
  the geometric mean of the two axes.
- **A negative axis is a flipped axis.** `scale.y < 0` is a y-up world, not a broken view, and keeps its sign
  through every helper.
- **Every view the kit keeps is total.** Each scale axis is finite with a magnitude of at least `ZOOM_FLOOR`
  (`1e-9`), and `x` and `y` are finite, so converting between screen and world never divides by zero.
  `normalizeView(view)` enforces this and returns the same object when nothing needed fixing. Canvases and
  animations pass every view they are given through it. A zero or non-finite value warns in development.

| Name | What it is |
|---|---|
| `HOME_VIEW` | No pan, unit scale, frozen: what a canvas opens on with no `defaultView`, and what Cmd-0 resets to when nothing supplies a `recenter`. |
| `sameView(a, b)` | Whether two views are the same camera, whatever objects hold them. |
| `viewZoom(view)` | The zoom as one number. |
| `normalizeView(view)` | The view inside the invariant above. |
| `viewToTransform(view)` | The legacy `ViewTransform` shape, `{ panX, panY, zoom }`. Its translation has the opposite sign: `view.x` is where the camera is, `panX` is how far the canvas is shifted. |

## Converting between screen and world

| Function | Answers |
|---|---|
| `clientToWorld(clientX, clientY)` on a canvas's handle (`SceneCanvasApi`) | The world point under a browser client coordinate, or `null` while a transform flattens the canvas. The free function of that name in core's viewport module is not exported. |
| `viewportWorldRect(…)` | The world rectangle a camera shows in a host of a given CSS size. Its size is positive whichever way the axes run. |
| `worldPerPxOf(view)` | The world distance one CSS pixel spans on each screen axis, negative on a flipped axis. |

Inside an action you rarely call these: the invocation context already carries the world point and the
screen point, and the `view` dep answers the current view.

## A canvas's view

A canvas holds its view itself unless you take it over.

| Prop | Effect |
|---|---|
| `defaultView` | The view an uncontrolled canvas opens on. |
| `view` | Makes the canvas controlled: it no longer owns the value, and you must supply `onViewChange` and render again with the new view. Every camera move is then a React render. |
| `onViewChange` | Fires on every change, controlled or not. |
| `viewBounds` | A world rect the visible area must stay inside. Every write to the view passes through `clampView` first, as do `defaultView` and a resize of the canvas. It never changes `scale`. |

An uncontrolled canvas is the normal case, because the canvas paints on its own frame and a camera move then
costs no React render ([§4.4](04-the-paint-loop.md)). Read and write its view through the
canvas ref: `getView()`, `setView(view)`, and `subscribeView(listener)`, which returns its unsubscribe.

## Changing a view

Each of these is a pure function from a view to a view.

**`zoomAt(view, anchor, factor, opts?)`** multiplies the scale by `factor` and moves the translation so the
world point under `anchor` stays under the same pixel. `anchor` is in screen coordinates from the canvas's
top-left. A numeric `factor` applies to both axes and `{ x, y }` applies per axis, as do `opts.min` and
`opts.max`. The result is always inside the clamp, which defaults to `DEFAULT_MIN_ZOOM` (0.1) and
`DEFAULT_MAX_ZOOM` (8), so a factor of 1 brings an out-of-range view back in.

**`fitViewToBounds(…)`** computes the view that fits world bounds inside a viewport of a given CSS size,
centered.

| Option | Default | Meaning |
|---|---|---|
| `padding` | 16 | Inset around the bounds, in CSS pixels. |
| `minScale`, `maxScale` | The kit's 0.1 and 8 | Clamp on the fitted scale. |
| `mode` | `'contain'` | `'contain'` fits everything at one scale. `'fill'` covers the viewport and overflows on one axis. `'stretch'` scales each axis on its own. |
| `anchor` | `'center'` | Where bounds that overflow an axis sit: their middle, or with `'start'` their left or top edge. |
| `zoom` | `'fit'` | `'fit'` takes the scale `mode` gives. `'keep'` keeps the current view's scale and only centers the bounds. `'out'` keeps it unless the bounds need less, so it never zooms in. |

It returns `null` when there is nothing to fit (bounds with no extent on either axis, or not finite). It
returns the current view unchanged when the viewport has no area. Bounds with extent on one axis only, such
as a lone line, are fitted along that axis. `hasExtent(bounds)` is the test it uses.

**`clampView(view, bounds, canvas)`** keeps the visible world rect inside `bounds`. On an axis where the
visible rect is larger than the bounds, the bounds are centered.

**`resetView(source)`** is what Cmd-0 gives: the owner's `recenter()` result, else `HOME_VIEW`.

**`useFitOnce(width, height, contentW, contentH, setZoom, setPan)`** fits and centers content once, as soon as
the canvas has a size, through a zoom setter and a pan setter rather than a `View`. Later changes are ignored.
For a `View`, `fitViewToBounds` and `fitViewToPage` compute the fit.

## Navigation

A bare canvas does not pan or zoom. `presets.view` in `features` (`corePresets.view` in core's own source)
turns navigation on, and nothing else does:
the `viewport` prop only configures what that preset mounts, and a development build warns when `viewport`
is passed without it. (A tool brings the actions it binds, so mounting the hand tool lets a drag pan the view
under any preset.)

| `viewport` option | Default | What it sets |
|---|---|---|
| `pan` | on | Wheel pan. An object locks it to one axis (`{ axis: 'x' }`). |
| `zoom` | on | Cmd+wheel and keyboard zoom, clamped to 0.1–8. An object binds zoom to the plain wheel (`wheel: 'plain'`, with `pan: false`), sets `min` and `max`, or holds zoom to one axis. |
| `touchZoom` | on | Two-finger pinch, with the same clamp. An object sets the clamp or the axis. |
| `animatedZoom` | off | Glides Cmd+=, Cmd+-, and Cmd-0 instead of jumping (250 ms, ease-out-cubic by default). Wheel and pinch are unaffected. |
| `inertia` | off | Coasting after a pan; `true` for the defaults, or options. |
| `edgePan` | on | Scrolls the view while a drag of content (a move, resize, insert, or marquee) holds the pointer near the canvas's edge. An object sets the zone and speed. |
| `recenter` | | Called by Cmd-0 in place of the reset to `HOME_VIEW`. Return the target view and the kit goes there (animated, when `animatedZoom` is on); return nothing if you set the view yourself, which is what a controlled canvas does. |

The actions behind these are `viewport.wheelPan`, `viewport.zoom`, `viewport.touchZoom`, and
`viewport.dragPan` (the hand tool's drag). `viewport.wheelPan` and `viewport.zoom` are not in the standard
action set: the canvas registers them under `presets.view`, from the `pan` and `zoom` options.

## Read from

`packages/core/src/core/viewport/` (`view.ts`, `zoomAt.ts`, `zoomBounds.ts`, `fitViewToBounds.ts`,
`clampView.ts`, `homeView.ts`, `clientToWorld.ts`, `viewportWorldRect.ts`, `useFitOnce.ts`),
`packages/core/src/canvas/useCanvasView.ts`, `packages/core/src/canvas/SceneCanvas/viewportProp.ts`, and
`docs/hooks.md` and `docs/concepts.md` for which preset registers the navigation actions (2026-12-12).

Not yet covered here, and still to be read from the source: the `InertiaOptions` and `EdgePanOptions` fields,
the zoom keys' bindings, middle-drag pan, `useNodeOverlayFrame`, and screen slop.
