---
packages: [cursor, routing, core]
---

# 5.17 Cursors

The pointer's cursor on a canvas says what a press there would do. It comes from one of three declarations,
an affordance's, an action's, or the active tool's, and reaches the screen through one writer per surface,
the **cursor sink**. A declared cursor is a `CursorSpec`: a CSS cursor value, or an authored glyph that is
either baked into a CSS `url()` image or, when it is too big or measured in world units, painted on the canvas.

The glyphs, the baker, the sink, and the painted cursor's state come from `@weasel-js/cursor`, which needs
neither React nor the rest of weasel. The hover pump that picks a cursor lives in `@weasel-js/routing`'s
dispatcher. `@weasel-js/core` re-exports the common names from its root (`cursorFor`, `cursorCss`,
`resolveCursor`, `bakeCursor`, `createCursorSink`, `createPaintedCursorState`, and their types) and adds the
painted-cursor layer; `<Canvas>` wires the sink and the layer itself, through React.

Affordances, whose hits carry a cursor, are [§5.15](15-affordances-and-chrome.md); what is
under the pointer is [§5.16](16-picking.md); actions and tools are
[§5.3](03-actions.md) and [§5.12](12-tools.md). The guide teaches cursors in
[Chapter 18](../../18-picking-affordances-and-cursors.md) and authoring glyphs in
[Chapter 31](../../31-themes-icons-and-cursors.md).

## Three sources

| Declared on | Field | Shown |
|---|---|---|
| An affordance hit | `AffordanceRegion.cursor` (a spec, or `(at, view) => CursorSpec` from the world point); `LayerHit.cursor` | While the idle pointer is over the hit. Checked first. |
| An action | `Action.cursor` (a spec, or `(params) => CursorSpec | undefined`) | While the idle pointer is where a drag, or failing that a click, would route to the action. |
| An action, in flight | `Action.activeCursor` | While the action's ongoing handle is open. Falls back to `Action.cursor`. |
| The active tool | `Tool.cursor` (a spec, or `() => CursorSpec`) | Whenever none of the above is shown. |

The first three are **overrides**; the tool's is the **base**. An override wins while set, and clearing it
shows the base again.

- `cursor` and `activeCursor` answer different questions: `cursor` is a prediction ("a drag from here would
  pan"), `activeCursor` a state ("you are panning"), which is how `grab` becomes `grabbing`. With only
  `cursor` set, the hover hint holds for the whole gesture.
- A function `Action.cursor` is asked with the params the winning binding would start the action with,
  tunings included, so a brush ring can be as wide as the brush. Read it through `actionCursor(action, params)`.
- Prediction runs the action's `enabled()` but cannot run its invoker, so an action that matches and then
  bails at `start()` with an empty handle may still show its cursor. Keep `enabled` accurate on an action that
  declares one.
- The tool cursor shown is the routed tool's (`tools.routed`), so a tool the current mode bars shows none of
  its own. A tool cursor that cannot be resolved is reported once on the console and shows nothing.

## The hover pump

The pointer channel's hover half (`hoverCursorInput`) chooses the override on every pointer move.

**Idle** (no pointer held, no gesture in flight on any of the surface's dispatchers), the cursor is the first
of:

1. the affordance hit's `cursor` under the pointer;
2. the `cursor` of the action a `pointerdown` there would route to (`Dispatcher.resolveOnly`, the same match
   walk a real press takes): an ongoing action bound to the press itself, else the one a drag would start;
3. the `cursor` of the action a `click` there would route to;
4. no override, so the tool's base shows.

**Mid-gesture**, the cursor is `Dispatcher.inFlightCursor()`: the open handle's `activeCursor`, else its
`cursor`, else none. A held pointer is never re-predicted, so a hover refresh never unpins a drag.

What reruns the prediction without the pointer moving:

| Event | Effect |
|---|---|
| A modifier or hotkey changes | The resting pointer is a hover with new modifiers; the cursor is resolved again a tick later, once the hotkey stack, active tool, and selection have committed. |
| The window loses focus | Every modifier and button reads as let go. |
| A pointer is released | Resolved again a tick later, where it let go. |
| A dispatcher changes | A gesture in flight may show another cursor with no input to carry it, as a dwell elapsing under a held pointer does; when the last gesture has ended, the idle cursor is resolved again. |
| The pointer leaves | The override, the painted position, and the trace's live prediction are all withdrawn. A different pointer leaving changes nothing. |

The pump writes to the surface's own sink, the one that holds its tool cursor; without one it makes a sink on
the canvas element, and removes what it wrote when it clears. It clears only an override it wrote itself.
While a gesture trace is recording, the idle pump also hands the trace the explanation of what a press would do.

## The cursor sink

```ts
interface CursorSink {
  setBase(cursor: ResolvedCursor | null, rest?: string): void;
  setOverride(cursor: ResolvedCursor | null): void;
  release?(): void;
}
function createCursorSink(target: CursorSinkTarget): CursorSink;
interface CursorSinkTarget {
  element: () => { style: { cursor: string } & (
    | { getPropertyPriority(name: string): string; setProperty(name: string, value: string, priority: string): void }
    | { getPropertyPriority?: undefined; setProperty?: undefined }
  ) } | null | undefined;
  painted: () => PaintedCursorState | undefined;
}
```

The sink is the one writer of a surface's cursor: of the element's `cursor` style, and of the painted cursor's
state for a glyph that is painted. `<Canvas>` makes one (`usePaintedCursor`), writes the tool cursor to it as
the base (`useToolCursor`), and hands it to extensions as `cursorSink` on the canvas handle.

| Member | Does |
|---|---|
| `setBase(cursor, rest)` | The cursor shown while nothing overrides it. `rest` is the CSS value shown when the base is null, the element's own cursor where it has one. |
| `setOverride(cursor)` | A cursor that wins over the base while set; null clears it. |
| `release()` | Gives up the base: the element gets back the cursor it showed before the sink wrote one, and the painted base clears. An override still set keeps showing until it clears. |

Until `setBase` is called, a sink owns only what it wrote. An override is written and later removed, putting
back the cursor it replaced unless other code has written one since. Both targets are read at each write: when
`element()` starts answering another element, the old one gets back what it showed before; when `painted()`
answers another state, the slots set on the old one are cleared. Without a painted state, a painted cursor
shows its fallback. A style adapter that exposes CSS priority supplies both `getPropertyPriority` and
`setProperty` so the sink can restore the original inline declaration.

## Specs and the two tiers

```ts
type CursorSpec = string | CursorGlyphSpec;
type CursorGlyphSpec = CursorGlyphSelection & (
  | { size?: number; worldRadius?: undefined }
  | { worldRadius: number; size?: undefined }
) & { angle?: number; fallback?: string };
```

A bare string is a CSS cursor value and passes through untouched. A mark requires a glyph with a mark slot.
Choose either a fixed size or a world radius. For untyped callers, a valid world radius takes precedence.

| Field | Default | Rule |
|---|---|---|
| `glyph` | none | A name in `GLYPHS`. |
| `mark` | none | A name in `MARKS`, set in the glyph's mark slot. A glyph with no slot throws. |
| `size` | 24 | Rendered size in CSS px; the default also for a size that is not a finite positive number. `Infinity` throws. |
| `worldRadius` | none | Size in world units, so the glyph tracks zoom. Forces the painted tier. Ignored unless finite and positive; `Infinity`, or a radius whose drawn size at zoom 1 overflows, throws. |
| `angle` | 0 | Clockwise, in radians. Only a glyph that fits its box at every rotation takes one. |
| `fallback` | `'default'` | The keyword shown if the browser rejects the image; also the default for a blank one. |

`resolveCursor(spec)` picks the tier a spec reaches the screen through: `{ kind: 'css', css }`, or
`{ kind: 'painted', glyph, mark, angle, size, worldRadius, fallback }`. Tools never choose the tier. It is
painted when the glyph is sized in world units, or when its image is past `CURSOR_MAX_CSS_PX` (128), above which
Chrome drops a cursor image and silently falls back to the keyword. On every tier it throws for an infinite
size or world radius, a world radius whose drawn size overflows, a glyph or mark the set lacks, a mark on a
glyph with no slot, a fallback that ends no cursor value, and an angle that would turn part of the glyph out of
its box.

`cursorCss(spec)` is a spec as a CSS cursor value, for any consumer of a cursor field. A painted cursor answers
`'none'`, so the native cursor gets out of the way of the painted layer; writing that without the layer
installed leaves the user with no cursor.

## Authored cursors

A **glyph** (`CursorGlyph`) is a square `box`, a `hotspot` in glyph units, and `paths` of SVG path data, each
tagged with a paint role. The baker and the painter draw from the same record.

| Role | Path | Paint |
|---|---|---|
| `ink` | `{ d }` | Filled with `CURSOR_INK`, haloed. |
| `stroke` | `{ d, width }` | An unfilled part of the silhouette (a handle, a wire, an arc), haloed. |
| `detail` | `{ d, width }` | A division inside the silhouette, drawn in the halo color. |
| `accent` | `{ d, fill }` | A literal color, for a glyph that carries a swatch. |

Ink and halo are constants of the register (`CURSOR_INK` `#141418`, `CURSOR_HALO` `#ffffff`,
`CURSOR_HALO_WIDTH` 2.6 glyph units), not theme values: a filled silhouette with a white halo reads on white
paper, dark chrome, and mid-tone artwork alike. Path data uses only absolute `M`, `L`, `A` with circular arcs,
and `Z`; anything else throws, as does data SVG would stop reading partway. A glyph's optional `radius` is the circle a `worldRadius` means
(default: the box's inscribed circle). An `over` list is drawn after `paths`, halo and all.

The shipped glyphs are `GLYPHS` (pencil, pen, eyedropper, brush, crosshair, resize, rotate, swap) and the marks
`MARKS` (add, remove, rect, ellipse, polygon, star, line). Glyph geometry is authored in
`packages/cursor/scripts/glyphs/` and generated into `src/glyphs.ts` (`npm run gen:cursors`).

### Marks

A cursor that says what a tool does is two glyphs: the one you aim with, and a mark in its corner naming the
operation. A glyph that can carry one declares a `CursorMarkSlot`: the center `x`, `y` and `size` the mark's box
is scaled to, and a `shift` that moves the glyph, hotspot included, to make room. `markedGlyph(glyph, mark)`
returns the glyph shifted with the mark scaled into the slot as the last layer in the ordered `over` array, so its halo separates it from
the glyph; a glyph with no slot throws. `placeCursorPath(d, k, dx, dy)` is the path transform it uses.

### Baking

| Function | Answers |
|---|---|
| `cursorFor(name, { mark, size, angle, fallback })` | The CSS cursor string for a named glyph, memoized: the most recent `CURSOR_BAKE_CACHE_LIMIT` (512) combinations are kept, so a size that follows a continuous value stays bounded. |
| `cursorGlyph(name, { mark })` | The named glyph, with the mark set when given, memoized. |
| `bakeCursor(glyph, { size, angle, fallback })` | A glyph as a CSS cursor value: an SVG data-URI `url()`, then the fallback. |
| `quantizeCursorAngle(angle)` | The step index in `[0, CURSOR_ANGLE_STEPS)` an angle falls in; the bake cache keys on it. |
| `cursorVariants()` | Every glyph alone, then every glyph with a slot paired with every mark, each keyed `glyph+mark`. |
| `haloFitsInBox(glyph)` | Whether every path's paint, halo included, sits inside the box. |
| `rotationFitsInBox(glyph)` | Whether it does at every rotation, that is, inside the box's inscribed circle. |

- **Size limit.** `bakeCursor` throws a `RangeError` past `CURSOR_MAX_CSS_PX` (128), rather than emit a cursor
  the browser would drop silently. Sizes are in CSS px; the hotspot is scaled to integer CSS px. The image grows by
  whole pixels to hold all of the glyph's paint, halos included, at the line weight it is drawn at, and a pixel for
  the hotspot, numbered 0 to the width less one, so a hotspot past the box's far edge, or more than half a pixel past
  the last pixel, adds one. The limit is on the grown image.
- **Rotation steps.** A baked angle is quantized to `CURSOR_ANGLE_STEPS` (16, so 22.5°) and turned about the
  box center in a viewBox that does not grow. Fewer steps snap visibly against a rotating selection; more grow
  the cache for nothing. A turn that would carry paint out of the box throws.
- **SVG only.** Chrome rasterizes an SVG data-URI cursor at device scale, so there is no bitmap fallback and no
  `image-set()`.
- **Fallback.** Always pass one: with none the element lands on `default`, the plain arrow. A fallback must
  end in a cursor keyword, optionally after `url(…)` or `image-set(…)` entries of its own, or it throws. Hotspots and resolutions may be
  CSS math of the right type.

### Painted cursors

A cursor too big for a CSS image, or measured in the world, is drawn on the canvas at the pointer.
`brushRing(radius, unit)` is the usual one: the `brush` ring, `radius` in CSS px for `'px'` or in world units
for `'world'` (default `'px'`). A radius of 0 is a one-pixel ring in either unit; an infinite radius, or one
whose size overflows, throws.

`createPaintedCursorState()` holds a surface's painted cursor in a base and an override slot, like the sink.
An override of `'none'` means a CSS cursor is showing, so nothing is painted. `setPointer(x, y)` takes
canvas-local CSS px, `current()` is what to draw this frame (`{ cursor, at }`) or null, and `active()` lets the
pointer path skip measuring the canvas on every move when nothing is painted. The pump then leaves
`setPointerFrom(read)` instead, which `current()` calls only when it has a cursor to draw, so one shown again under
a resting pointer, as when an override clears or a key switches tools, draws there at once. The position holds until
`clearPointer()`. The pump places the painted cursor only after choosing it. `subscribe(fn)` reports possible
changes to the drawing. Changes made inside a pointer reader notify together after the current frame. A fallback-only update is stored without a notification, so read `current()` afresh
when you need the fallback.

`createPaintedCursorLayer(state)` (core, id `PAINTED_CURSOR_LAYER_ID`, `'painted-cursor'`) is the screen-space
render layer that draws it; `<Canvas>` mounts one. The glyph does not pan or zoom with the view, but a
world-sized glyph's size reads `view.scale`. The drawing helpers are shared with the baker so the tiers match:

| Function | Answers |
|---|---|
| `cursorPaintOps(glyph, { lineWidthScale })` | Every fill and stroke in draw order: the paths' halos and ink, then the `over` layer's. Strokes are round-capped and round-joined. |
| `cursorPaintMatrix(glyph, { size, angle, at })` | The affine placing glyph units under the pointer, rotated about the hotspot. Unquantized, since the painter has no cache to bound. |
| `worldCursorPx(glyph, worldRadius, scale)` | The CSS px a world-sized glyph is drawn at so its `radius` measures `worldRadius` on screen; at least 1 px. |
| `chromeLineWidthScale(glyph, size)` | The stroke multiplier that keeps line weight at chrome weight while geometry scales: for a world-sized glyph, or one with a `radius`. |

## Read from

`packages/cursor/src/`: `index.ts`, `types.ts`, `resolve.ts`, `registry.ts`, `bake.ts`, `mark.ts`,
`brushRing.ts`, `paint.ts`, `cursorSink.ts`, `paintedCursorState.ts`, `glyphs.ts`, and `README.md`;
`packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts`,
`packages/routing/src/interactions/actions/action.ts`, `defineAction.ts`, and `invoker.ts`,
`packages/routing/src/interactions/dispatcher/contract/dispatcherApi.ts`, and `packages/routing/src/tools/types.ts`;
`packages/core/src/canvas/layers/useToolCursor.ts`, `usePaintedCursor.ts`, and `paintedCursorLayer.ts`,
`packages/core/src/affordances/types.ts`, and `packages/core/src/barrel/renderer.ts` (2026-12-12). Read at the
level of exported signatures and doc comments.

Not yet covered here, and still to be read from the source: how `hoverFacts.ts` shares one hit test between a
hover and its cursor, and the glyph authoring scripts under `packages/cursor/scripts/`.
