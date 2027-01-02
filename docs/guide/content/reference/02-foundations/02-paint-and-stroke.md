---
packages: [paint, stroke, paint-kinds]
---

# 2.2 Paint and stroke

Three packages say what a shape is painted with, and none of them draws.

| Package | What it holds | Depends on |
|---|---|---|
| `@weasel-js/paint` | `Paint`, `Fill`, and `Stroke` as plain data, and the color math every package shares. One entry point. | Nothing at run time. |
| `@weasel-js/stroke` | A stroke as geometry: the ribbon mesh, marker heads and their registry, trims, and the region the ink covers as a path. | `geom`, `paint`, `registry` |
| `@weasel-js/paint-kinds` | The registry of the [kinds](../../glossary.md#paint-kind) a `Paint` can be. `/react` holds its hooks (React is an optional peer, and only this subpath loads it); `/mesh` registers the mesh gradient on import. | `paint`, `renderer`, `icons`, `registry` |

Paths and meshes are [§2.1](01-geometry.md). The commands a fill and a stroke ride on are
[§4.1](../04-drawing/01-draw-commands.md), and the renderer that draws them is
[§4.2](../04-drawing/02-the-renderer.md). Actions that set a selection's fill and stroke are
[§6.4](../06-editing/04-style.md), the editors are in [§11.1](../11-app-chrome/01-the-ui-kit.md),
and SVG output is [§9.3](../09-data-in-and-out/03-svg.md). The guide teaches paint in
[Chapter 4](../../04-painting.md).

## Paint as data

A `Paint` is a color or texture strategy, modeled on SVG's paint servers. `kind` is optional and defaults
to `'solid'`, so `{ color: '#abc' }` is a paint. Every kind carries its alpha in `opacity` (default 1).

| `kind` | Fields beyond `opacity` |
|---|---|
| `'solid'` (or omitted) | `color` |
| `'linear-gradient'` | `from`, `to`, `stops`, `units?`, `interpolate?`, `hue?` |
| `'radial-gradient'` | `center`, `radius`, `transform?`, `stops`, `units?`, `interpolate?`, `hue?` |
| `'conic-gradient'` | `center`, `angle`, `transform?`, `stops`, `units?`, `interpolate?`, `hue?`. `angle` is where offset 0 starts, in radians from +x toward +y, which is clockwise on a y-down screen; the stops run the same way. |
| `'hatch'`, `'crosshatch'`, `'dots'`, `'chunks'` | A built-in tile. See [Patterns](#patterns). |
| `'image'` | `src`, a tile that is a picture. |
| `'texture'` | `texture`, a `TextureHandle` to a tile the consumer rasterized. |

A `GradStop` is `{ offset, color, ease? }` with `offset` in 0..1 and `color` any string `parseColor` reads.
`ease` shapes the way into the stop from the one before it. It is a blits `Ease`: a name such as `'ease-in'`,
or `{ steps }`, `{ bezier }`, or `{ linear }`, all plain data. `interpolate` is a `ColorSpace` naming the space
the stops blend through: `'rgb'` (the default), `'srgb-linear'`, `'oklab'` for a perceptually even blend, or
`'oklch'` or `'hsl'`, which travel around the hue wheel. In those two, `hue` is `'shorter'` (the default) or
`'longer'`, the other way around. Alpha is linear in every space. `GradientPaint` is the three gradient members
as one type, and `GradientKind` their discriminants. Every gradient is also a [color ramp](#color).

`transform` is a linear map `[a, b, c, d]`, as a pattern's is, applied about `center` after `radius` and `angle` have
placed the gradient: `[2, 0, 0, 1]` draws a radial gradient as an ellipse twice as wide as it is tall. One with no
inverse draws nothing. A linear gradient has none, since its `from` and `to` hold any such map.

A mesh gradient is not a member of `Paint`. It is a registered kind: see [Paint kinds](#paint-kinds).

### Units

`units` (a `PaintUnits`) names the space a gradient's geometry, or a pattern's origin and scale, is
expressed in. It defaults to `'screen'`.

| `units` | Space |
|---|---|
| `'bounds'` | Fractions of the painted node's bounding box, 0..1 on each axis. The paint follows the node through moves, resizes, and rotation, and stretches with its box: a radial gradient on a box that is not square is an ellipse, as SVG's `objectBoundingBox` draws it. |
| `'local'` | The space the geometry was handed to the renderer in: the enclosing group's frame. |
| `'world'` | Scene coordinates. The paint stays put under pan and zoom while geometry moves through it. Falls back to `'screen'` when the renderer was handed no view matrix. |
| `'screen'` | CSS pixels of the drawing surface, for overlays and viewport-fixed washes. |

### Fill, stroke, and the three states

`Fill` is `{ paint? }`. `Stroke` is a `paint?` plus the line parameters under [Stroke style](#stroke-style).
A fill or stroke field holds one of three things:

| State | Spelling |
|---|---|
| A paint | A record with a `paint`. |
| None | Absent, `null`, or a record with no `paint`. |
| Inherit | `INHERIT` (the string `'inherit'`), where the field allows it. |

- **Absent is none everywhere.** No reader turns it into a default color, so whatever makes a node writes
  the paint it wants. A paint with alpha 0 or the color `transparent` is still a paint: invisible, but
  grabbable.
- **Inheritance happens only where a field says `'inherit'`.** A node's fill or stroke then takes its
  nearest enclosing container's, whole, walking past a container that inherits too. It is none at the root.

| Function | What it answers |
|---|---|
| `resolveFill(fill, inherited = null)` | The `PaintedFill` (a fill with a paint) the field paints, or `null`. `INHERIT` answers `inherited`, which the caller resolves first. |
| `resolveStroke(stroke, inherited = null)` | The same for a stroke, as a `DrawnStroke`. A stroke with no paint that carries a marker still resolves, because its heads draw. Width is not consulted. |
| `fillHasInk(fill)` | Whether the fill puts ink down. |
| `strokeHasInk(stroke)` | Whether the line does: it has a paint, a positive finite width, and no non-finite dash. |
| `hasMarker(stroke)` | Whether it carries a head at the start, middle, or end. |

### Screen lengths

A `ScreenLength` is a plain number in world units, or `{ px }` in screen pixels. A `{ px }` length holds
its on-screen size as the view zooms. `resolveScreenLength(value, scale)` converts one to world units by
dividing by `scale`; a zero or non-finite scale passes the pixel count through unchanged.

### Patterns

A `PatternPaint` repeats a tile. Every pattern kind shares a `PatternPlacement`:

| Field | Meaning |
|---|---|
| `units` | The space the tile's origin and scale live in. Under `'bounds'` the tile anchors to the node's box, so the pattern travels with the node and a resize reveals more tiles. |
| `origin` | Where the tile's corner sits. |
| `transform` | A `PatternTransform`: `[a, b, c, d]`, the linear part of SVG's `matrix()`. A tile point `(u, v)` lands at `origin + (a·u + c·v, b·u + d·v)`. |
| `opacity` | The paint's alpha. |

`composePatternTransform({ rotation?, scaleX?, scaleY?, skewX? })` builds the matrix as rotation, then
skew, then scale, with rotation outermost and angles in radians. `decomposePatternTransform(t)` is the
inverse; a reflection comes back as a negative `scaleY`, and `undefined` reads as the identity.

The built-in tiles are plain data (`TilePatternSpec`), so they survive serialization:

| `kind` | Fields beyond `color` |
|---|---|
| `'hatch'`, `'crosshatch'` | `size?`, `lineWidth?` |
| `'dots'` | `size?`, `radius?` |
| `'chunks'` | `bg?` (omitted, the tile's background is transparent), `size?`, `density?`, `chunkSize?`, `seed?` |

`size` is the tile's edge length and its extent in paint space: a bigger `size` rasterizes a bigger tile
instead of magnifying a small one. It rounds to whole pixels, a finite size past 2048 is drawn at 2048,
and an infinite one draws nothing.

- **`image`** (`ImagePatternPaint`). `src` is anything an `<img>` loads, and is the paint's whole record
  of the picture, so a `data:` URI persists and exports with no storage beside it. Until the image decodes
  the fill draws nothing. `width` and `height` (`TileExtent`) default to the source's pixel size.
- **`texture`** (`TexturePaint`). The handle is a session-scoped registry key, so a paint carrying one
  cannot be persisted or exported. Prefer a tile kind, or `image`.

`TILE_KINDS` lists the tile kinds in the order a picker offers them, and `TILE_SPEC_FIELDS` gives each
kind's optional fields and their types. `isTileKind`, `isTilePaint`, `isImagePatternPaint`, and
`isPatternPaint` narrow; `patternPlacementOf(paint)` and `tileSpecOf(paint)` split a tile paint into its
placement and its tile.

### Gradients

| Function | What it does |
|---|---|
| `isGradientPaint(paint)` | Narrows to `GradientPaint`. |
| `colorSampler(paint)` | A reader of the gradient's color along its stops, `hue` and every `ease` included: see [Color](#color). |
| `lerpPremultiplied(from, to, t, space = 'rgb')` | Two four-channel RGBA tuples blended as CSS blends gradient stops: a transparent end lends opacity and no color. |
| `gradientGeometry(paint)` | `{ center, radius, angle }` for any kind. A linear gradient's center is its midpoint, its radius half its length, and its angle its direction. A radial or conic gradient's are those its `transform` is applied to. |
| `withGradientKind(paint, kind)` | The gradient retargeted, keeping stops, `units`, `interpolate`, `hue`, and `opacity`, and a `transform` between radial and conic. |
| `gradientForBounds(kind, bounds, stops, units?)` | A starting gradient for a box: left edge to right edge through the vertical center, or filling it. |

`withGradientKind` is lossy in both directions. A radial gradient stores no angle and a conic one no
radius, so a round trip through either resets what it could not hold. An editor that wants a kind switch
to be undoable keeps the original paint.

At an offset several stops share, the last of them wins, as in CSS.

### Building, comparing, and blending paints

| Function | What it does |
|---|---|
| `solid(color)` | A solid paint. An alpha channel in `color` moves to `opacity`, where every kind carries it; a color the kit cannot read stays as written. |
| `solidFill(color)` | `{ paint }` tagged `kind: 'solid'`. |
| `solidStroke(color, width = 1)`, `strokeWith(paint, width = 1)` | A stroke of a color, or of any paint, at a world width. |
| `paintAlpha(paint)`, `paintWithAlpha(paint, alpha01)` | Read and replace `opacity`. The alpha is clamped to 0..1, and `NaN` reads as 0. |
| `paintWithColor(paint, color)` | The paint recolored. A gradient or pattern is replaced by a solid. An alpha in `color` wins; without one the paint's opacity carries over. |
| `isPaint(value)` | Whether an unknown value is a paint at all. A built-in kind must carry the fields it is drawn from; an unlisted kind is taken to be a registered one. |
| `isSolidPaint(paint)` | Whether it is the solid member. A tile carries a `color` too, so the presence of one does not answer this. |
| `solidColorOf(value)`, `strokeColorOf(value)` | The one color a solid paint, or a stroke holding one, shows; `undefined` otherwise. |
| `paintKey(paint)` | A string two paints share only if they draw the same. `'none'` for no paint. |
| `strokeKey(stroke)` | The same for the ribbon a stroke draws. Every stroke with no ink is `'none'`, and a `{ px }` width keys apart from the equal world number. |
| `lerpPaint(a, b, t)`, `lerpFill`, `lerpStroke` | The paint, fill, or stroke `t` of the way between two. |
| `paintPreviewCss(paint)` | The paint as a CSS `background` value, or `undefined` for one with no CSS form. |
| `paintChipColor(paint)` | One representative color for a chip too small to draw the paint. |

- **Keys.** Two solids that draw the same always share a key, so `#fff` and `white` are one. A gradient or
  pattern keys by its fields as written, so one that spells out a default keys apart from one that omits
  it. A gradient or pattern is read once: changed in place after its first use, it keeps the key it had.
  The same holds for a stroke's shape.
- **Blending.** Two solids mix through OKLab, and a missing side is the other's color fully transparent,
  so a paint fades in or out. Two gradients of one kind with as many stops interpolate their geometry and
  every stop; two that differ in space, hue direction, or an `ease` pass through sRGB stops sampled from both, as many
  at every `t`, and about a thousand at most besides their own stops and breaks. Anything else holds `a` until halfway and `b` after. `lerpStroke` interpolates width, paint,
  and per-anchor widths and colors of one length; every other field is the nearer side's.

`DEFAULT_FILL_COLOR` (opaque white), `DEFAULT_STROKE_COLOR` (opaque black), `DEFAULT_PALETTE`, and
`GHOST_STROKE_COLOR` (the preview stroke of drag-to-draw overlays) are the kit's default colors, all as
`#rrggbbaa`.

### Paint a draw command takes

A node's paint may name its box, a tile by kind, or an image by `src`. A draw command has no node,
rasterizer, or decoder, so those are resolved before one is built. The types say how far along a paint is:

| Type | What it rules out |
|---|---|
| `PosedPaint` | `'bounds'` units (`CommandPaintUnits`). Its pattern may still be a tile kind or an image. |
| `CommandPaint` | `'bounds'` units, and every pattern but a registered `texture`. |
| `CommandFill`, `CommandStroke` | A `Fill` or `Stroke` whose paint is a `CommandPaint`. |

## Stroke style

| `Stroke` field | Default | Meaning |
|---|---|---|
| `paint` | None | Omitted, the stroke paints nothing and keeps its width and dash for the next paint. |
| `width` | `1` | A `ScreenLength`. A `{ px }` width holds its thickness in every direction, even when one axis is zoomed more than the other. |
| `cap` | `'butt'` | `'butt'`, `'round'`, or `'square'`. |
| `join` | `'miter'` | `'miter'`, `'round'`, or `'bevel'`. |
| `miterLimit` | `DEFAULT_MITER_LIMIT`, 4 | A miter longer than `miterLimit * width / 2` falls back to a bevel. SVG's default, because the serializer omits the attribute when the field is unset. |
| `align` | `'center'` | `'center'`, `'inner'`, or `'outer'`: where the stroke sits relative to the edge it strokes. |
| `dash` | Solid | Dash and gap lengths, in the width's units: world, or screen pixels on a `{ px }` stroke. |
| `dashOffset` | `0` | How far into `dash` each subpath starts. Negative starts before the pattern's beginning; non-finite reads as 0. |
| `trim` | All of it | The stretch of the path drawn. See [Trim](#trim). |
| `markerStart`, `markerMid`, `markerEnd` | None | Heads on the line. See [Markers](#markers). |
| `vertexWidths` | | Per-anchor widths, for a tapered ribbon. |
| `varyingWidthJoinThreshold` | `1.5` | The most a segment may taper, wider end over narrower, for the joins at its ends to keep their `join`. Past it they bevel. |
| `nib` | | A broad nib: `{ angle, ratio }`. |
| `vertexColors` | | Per-anchor RGBA, flat, 0..1, interpolated by arc length. `paint` is still required. |

`alignedStrokeRect(rect, align, width = 1)` inflates or deflates a rect so that its centered stroke
coincides with the aligned stroke of the original, for a stroke with mitered corners: the shift does
not stand for a round or bevel join. `alignedStrokeRectHolds` is false for an inner stroke
at least as wide as the rect's narrower side, where the shifted rect would turn inside out.

### Dash

`dashPattern(dash, length?)` decides what a `dash` array draws, once for every reader:

| Result | When |
|---|---|
| The array | It is a pattern that advances along the line. |
| `'solid'` | Absent, empty, holding a negative entry, or summing to zero, as SVG reads those. Also a pattern that would cut a path of `length` into more than `MAX_DASH_RUNS` (100,000) runs. |
| `'non-finite'` | Any entry is `NaN` or infinite. Such a stroke draws nothing. |

`dashPhase(pattern, phase)` wraps a phase into one cycle, which is twice the sum for an odd-length pattern.
`scaledDash(stroke, k)` multiplies a stroke's dash and dash offset together.

The named styles are `StrokeDashStyle`: `'solid'`, `'dashed'`, `'dotted'`, and `'custom'`.
`STROKE_DASH_RATIOS` gives the presets as multiples of the stroke width (`dashed: [3, 2]`,
`dotted: [1, 2]`), so that a style is the same style at every width. `dashForStrokeStyle(style, width)`
builds the array, and `undefined` for `'solid'`, which is stored as no dash at all.
`strokeDashStyleOf(dash, width)` reads one back. `'custom'` is what an array matching no preset reads as:
it can be reported and cannot be authored.

### Trim

`StrokeTrim` is `{ start?, end?, pace? }`: the stretch of a path a stroke draws, so a path can be drawn on
in pen order. Each edge is a `TrimAt`:

| `TrimAt` | Position |
|---|---|
| A number | A fraction of the whole path. |
| `{ length }` | An absolute distance. |
| `{ anchor }` | An anchor index. |
| `{ subpath }` | A subpath index. |

`pace` says what a fractional edge advances by: `'length'` (the default) or `'anchor'`. `start` defaults
to 0 and `end` to 1. `strokeTrimKey(trim)` is a stable key, `''` for no trim.

### Per-vertex widths and the nib

`vertexWidths` has one entry per anchor. A `VertexWidth` is a number, the full width centered on the path,
or `{ left, right }`, the distance from the path to each edge. `right` is the right-hand side walking the
path on a y-down screen: a path running in +x has its right edge below it.

- **Entries are world units, even on a `{ px }` stroke.**
- **`width` is the fallback** for an entry, or one side of a pair, that is missing, negative, or
  non-finite. Zero is a real zero.
- **A stroke whose `width` is 0 draws nothing**, whatever its per-vertex widths say.
- **A tapered segment bevels its joins.** A miter or round join is drawn from edges parallel to their
  segments, which a tapered segment's are not.

| Function | What it answers |
|---|---|
| `vertexHalfWidths(entry, fallback)` | `{ left, right }` for one entry: the one function every reader resolves an entry through. |
| `vertexWidthFallbackOf(stroke)` | What a missing entry reads as: the width, 1 when unset, or `NaN` on a `{ px }` stroke. |
| `vertexWidthFromSides(left, right)` | A number when the sides are equal, a pair otherwise. |
| `blendVertexWidths(a, b, t, fallback)` | The entry part of the way between two, each side on its own; a side neither sets stays unset. |
| `scaleVertexWidth(entry, k)` | The entry with every length multiplied. |
| `widestHalfWidth(width, vertexWidths)` | The farthest any edge sits from the path. A nib only narrows a stroke, so this bounds one with a nib too. |

A `StrokeNib` makes the stroke as wide as `width` moving across the nib and `ratio` of that moving along
it. `angle` is the nib's edge in radians, counterclockwise from +x on a y-down screen. `ratio` is clamped
to 0..1, and `NaN` reads as 1, a round nib. A nib multiplies `vertexWidths` where both are set.

### Markers

A marker is stroke style: `markerStart`, `markerMid`, and `markerEnd` each hold a `MarkerRef`, which is a
`MarkerKey` or `{ key, size?, opacity?, drawing? }`.

- **`markerStart`** sits at the first vertex of each open subpath and points back along the line.
  **`markerEnd`** sits at the last. A closed subpath takes neither.
- **`markerMid`** sits at every interior authored vertex, on the bisector of the incoming and outgoing
  directions, and never insets the stroke.
- **`size`** is the length of one marker unit, a `ScreenLength`. Omitted, one unit is the resolved stroke
  width. Given, it replaces the stroke width; it does not multiply it.
- **`opacity`** multiplies the opacity of the paints the marker has of its own. A part in the line's paint takes the
  line's opacity alone.
- **The line stops short of the head** by the head's `inset`, a property of the shape and not a setting
  on the stroke.

A key names an entry in the marker registry. `KitMarkerKey` is the built-in set, and `MarkerKey` is open
on the string so a registered key typechecks.

A reference with a `drawing` carries its marker with it, as an imported SVG's own `<marker>` does. The drawing is
used whatever the registry holds under the key, and it is saved, copied, undone, and sent to a worker with the
stroke. A `MarkerDrawing` is plain data, in marker units:

| Field | Default | Meaning |
|---|---|---|
| `d` | | The geometry as SVG path data, its anchor at the origin, pointing +x. |
| `fillRule` | `'nonzero'` | Or `'evenodd'`. |
| `fill` | `'line'` | A `MarkerPaint`. |
| `outline` | None | `{ width, paint? }`. |
| `inset` | `0` | How far back along the line the stroke stops. |
| `orient` | `'auto'` | `'auto'` follows the line; a number is a fixed angle in radians. |

## Color

`@weasel-js/paint` holds the kit's color math. A color in a paint is a string; these read and write them.

| Family | Functions |
|---|---|
| Parsing | `parseColor(input)` returns `[r, g, b, a]` in 0..1 and throws on what it cannot read; `tryParseColor` returns `null` there. `parseColorBytes` returns 0..255. `parsesAsColor(value)` asks whether a string is a CSS color at all. |
| Hex | `parseHexBytes`, `byteHex`, `hexToRgbBytes`, `opaqueHexOfBytes`, `normalizeHex(input, form?)`, `tryNormalizeHex`, `hexToRgba`, `rgbaToHex` |
| Hex alpha | `toHex8`, `hexAlpha`, `withAlpha01`, `mergeAlphaFromPrev` |
| Spaces | `srgbU8ToOklab`, `srgbFloatToOklab`, `oklabToSrgbU8`, `linearSrgbToOklab`, `oklabToLinearSrgb`, `oklabToOklch`, `oklchToOklab`, `srgbToLinear`, `linearToSrgb`, `hslToSrgb`, `srgbToHsl`, `oklchDegToHex`, `hexToOklchDeg` |
| Blending | `lerpOklab`, `lerpOklch`, `lerpColorArray(from, to, t, space = 'rgb')`, `interpolateSrgb(from, to, t, space = 'oklch', hue = 'shorter')`, `lerpHueDeg`, `wrapDeg` |
| Mixing | `mixRgba(a, b, p, space = 'oklch', hue = 'shorter')`, `mixOklab`, `mixRgbaWeighted(members, space?, hue?)` |
| Ramps | `rampColor(from, to, t, options?)`, `colorRamp(from, to, steps, options?)`, `colorSampler(ramp)`, `sampleColorRamp(ramp, t)`, `placedStops(stops)`, `rampBlend(ramp)`, `colorRampKey(ramp)`, `isEase(value)`, `plainEase(ease)`, `colorRampCss(ramp, to = 'right')`, `chromaAt(L, curve)`, `plainSamples(ramp, blend, span?, steps?)`, `hexBlend(space)`, `straightBlend(space)`, `lendColor(from, to)`, `straightSamples(from, to, space)`, `rampBreaks(stops)`, `rampSamples`, `rampSpans(ramp, corners?)`, `sampledCssStops` |
| Contrast | `relativeLuminance`, `luminanceContrast`, `contrastRatio(foreground, background)`, `wcagLevels(ratio, largeText)`, `contrastLineColor(background, strength)` |
| Palettes | `resolvePaletteColor`, `resolvePaletteColors`, `paletteColorAt`, `colorLiteralToHex`, `colorLiteralToCss`, `cssColorNotation`, `cssColorLiteral`, `hexToColorLiteral`, `sequenceItemAt` |

- **What `parseColor` reads.** Hex in its four lengths; `rgb()` and `hsl()` in comma and space syntax;
  the CSS named colors and `transparent`; `color(srgb …)` and `color(srgb-linear …)`; and `oklab()` and
  `oklch()`, chroma-clipped into sRGB. It does not read `lab()`, `lch()`, other `color()` spaces,
  `currentColor`, or system colors.
- **Parsed tuples are cached and shared**, which is why they are read-only. Failures are cached too.
- **Blending.** `ColorSpace` is `'rgb'`, `'srgb-linear'`, `'hsl'`, `'oklab'`, or `'oklch'`, spelled as CSS
  `color-mix()` spells them but for `'rgb'`, which is its `srgb`. Every blend runs at float precision.
  `COLOR_SPACES` lists them, `isColorSpace` narrows to one, and `isPolar(space)` says which have a hue.
  `HueInterpolation` is `'shorter'` or `'longer'`, for the polar spaces only.
- **OKLCh hue is in radians** in the conversion functions and in degrees in `OklchDeg`, `oklchDegToHex`,
  and `hexToOklchDeg`.
- **One gamut mapping.** An out-of-gamut color comes back chroma-clipped at constant OKLab lightness.
- **Mixing is premultiplied**, as CSS does it: a transparent side lends its opacity and none of its color.
- **`contrastRatio`** is WCAG 2.x, 1 to 21. A translucent foreground is laid over the background first.

A ramp's `ColorRampOptions` are `space` (default `'oklch'`), `hue` (default `'shorter'`), and `chroma`, a
`ChromaCurve`: an OKLCH chroma envelope over lightness that replaces each sample's chroma after the
interpolation.

A `ColorRamp` is `{ stops, interpolate?, hue? }`, a gradient paint less its geometry, so any gradient paint can be
passed as one. A stop is a `GradStop` or a bare color, which is placed evenly between its neighbors, as is a stop
whose `offset` is not finite. `interpolate` defaults to `'rgb'` and `hue` to `'shorter'`.

- **`colorSampler(ramp)`** parses the colors once and returns a function from a place to straight RGBA in 0..1.
  It throws on a color `parseColor` cannot read, naming it. `sampleColorRamp(ramp, t)` is one read, in hex.
- **`placedStops(stops)`** is a ramp's stops as a gradient paint holds them: each with a color and an offset, in order.
- **`rampBlend(ramp)`** is the space and hue direction a ramp draws in, as `{ space, hue }`, whatever untyped data holds:
  a space there is none of blends through OKLab. `isEase(value)` says whether an `ease` can be drawn; one that cannot is read
  as none. `plainEase(ease)` is an easing's own numbers in plain arrays, as every reader here takes it, with outputs held to
  ±10,000. An easing object is read once, so one changed in place keeps the easing it had.
- **`rampSamples(at, samples, breaks?, span?)`** reads a ramp at even steps from `span[0]` to `span[1]`, and at each of
  `breaks` from both sides, for a target that blends plainly between the samples. `rampBreaks(stops)` is where a ramp jumps or
  turns: at each stop, and along each `ease`.
- **`rampSpans(ramp, corners = true)`** is the ramp from 0 to 1 cut wherever it may jump, as spans with `from`, `to`, and `at(f)`.
  One that is `even` is a plain premultiplied blend of its two ends. The renderer draws gradients from these.
- **`plainSamples(ramp, blend, span?, steps?)`** is `rampSamples` for such a target, with more samples wherever its blend
  would stray, so it draws the ramp to within about two 8-bit levels. The way between two stops gets a limited number of
  samples, so an `ease` that turns many times, or overshoots far in a polar space, can stray further. One that turns back
  more than 256 times is drawn by even samples alone, and loses its finer turns. `blend` is what the target draws between two samples:
  `hexBlend(space)` for hex stops in CSS, or `straightBlend(space)` for a target that blends color and alpha each on its own,
  as SVG and PDF do. `lendColor(from, to)` gives a fully transparent end the other's color, as such a target needs.
  `straightSamples(from, to, space)` goes the other way: what such a target draws, as samples the kit blends alike.
- **`colorRampCss(ramp, to)`** writes a `linear-gradient()` the browser blends, so a `var()` color follows its
  theme. CSS has no easing between stops, so a ramp with an `ease` is written as many stops along each segment,
  and a segment with a `var()` in it as `color-mix()`es.

A `Palette` is `{ entries }`, each `PaletteEntry` a `name` with one `color` or a lazy sequence `colors`.
A `ColorSource` is a `ColorLiteral` (`{ space, coords, alpha? }`), a `ColorRef` (`{ ref, index? }`), or a
`ColorFn` computing one. `resolvePaletteColor(palette, source, external?)` resolves a ref against the
palette first and then `external`. It answers `null` for a name nothing answers, an index past a
sequence's end, or a chain that returns to a ref it is already resolving. A palette with two entries of
one name throws.

## A stroke as geometry

`@weasel-js/stroke` turns a `Path` and a `Stroke` into geometry. It knows nothing of a scene, a renderer,
or React.

### The ribbon

```ts
const mesh = tessellateStroke(path, stroke, opts?);
```

`tessellateStroke` builds the triangle-mesh ribbon of a stroked path, with caps, joins, dashes, per-vertex
widths, and the nib. Its `StrokeOptions`:

| Option | Meaning |
|---|---|
| `flattenTolerance` | How closely curves are followed. |
| `startInset`, `endInset` | How far each open subpath is shortened at its start and end, as an `InsetLength`: a number in the ribbon's space, or a `MeasuredLength` (`{ length, metric }`) in a space of its own. Marker insets arrive here, resolved by the caller. |
| `metric` | Build the ribbon in this `StrokeMetric`'s space and map it back out. Width and dash are then lengths in that space; `vertexWidths` stay world widths. |

- **Alignment.** A centered stroke is built in place, and so is a rect's inner or outer stroke of a single
  width, from the rect shifted by half the width. Any other inner or outer stroke comes back as a centered
  ribbon that the caller cuts to its side of the path. `ribbonAligns(path, stroke, metric?)` says which,
  and `alignedRibbonStroke(stroke)` is the stroke that ribbon is cut from: centered and twice as wide.
- **`widthHasInk(width)`** is whether a ribbon of that width has vertices to give: positive and finite.
- **`strokeAtScale(stroke, scale)`** resolves every `{ px }` length at a uniform view scale: the width,
  each marker size, and on a `{ px }` width its dashes.

`splitForDash(pl, pattern, phase = 0)` splits a polyline into the "on" runs of a dash pattern, and
`dashRunLength(path)` is the length a pattern runs along a path. `populatePolylineWidths`,
`widestStrokeWidth`, and `nibWidthScale` are the width pieces the tessellator is built from.

### Screen-pixel strokes under a stretching view

A `{ px }` stroke is exact on screen only when its ribbon is offset in a space that measures lengths the
way the screen does. Under a view that only pans, rotates, and zooms uniformly, world space already does.
Under one that stretches, the transform's linear part splits into a uniform scale, a rotation, and a
symmetric unit-determinant stretch `P`. The ribbon is offset after `P` and mapped back through its
inverse.

| Name | What it is |
|---|---|
| `StrokeMetric` | `P` as `{ p, q, r }`, the matrix `[[p, q], [q, r]]` with `pr − q² = 1`. |
| `strokeMetricOf(a, b, c, d)` | Splits a linear map into `{ scale, metric }`. `metric` is `null` for a similarity; `scale` is 0 for a singular map. |
| `ScreenSpace` | `{ metric, pxPerUnit }`: a space a screen-sized part of a stroke is built in. |
| `StrokeSpaces` | `{ ribbon?, start?, mid?, end? }`: where each part of a stroke is built. An absent part is built in world. |
| `metricKey`, `screenSpaceKey`, `sameMetric` | Cache-key fragments and equality. |
| `polylineIntoMetric`, `polylineOutOfMetric`, `coordsOutOfMetric` | Map points through `P` or back, in place. |
| `worldWidthInMetric`, `worldWidthInMetricAlongWorld` | What one world unit of width across a line measures in the metric's space. |
| `metricKeepsRects`, `rectIntoMetric` | Whether `P` keeps a rect axis-aligned, and the rect there. |
| `trimInSpace` | Trims a run's ends where each inset is measured, and carries it into the ribbon's space. |

`P` depends only on the lengths the transform induces, so a view that pans or zooms uniformly keeps the
same metric and a ribbon cache keeps hitting.

### The marker registry

Markers are keyed by string, because a key is what sits in `stroke.markerEnd`. The registry is a
[reflectable store](03-registries.md#a-reflectable-store).

| Function | What it does |
|---|---|
| `registerMarker(entry)` | Registers a marker and returns a disposer. Re-registering an id is an override; disposing it uncovers what it displaced. |
| `getMarker(key)` | The entry, or `undefined`. |
| `markerOf(ref)` | What a `MarkerRef` draws: its own drawing's entry, else the one registered under its key, or `undefined`. |
| `markerFromDrawing(key, drawing)` | The entry that draws a `MarkerDrawing`, the same one for as long as the drawing lives. Registers nothing. |
| `listMarkers()` | Every entry, built-ins first, in registration order. |
| `markerRegistry` | The registry's `Reflection`. |
| `markerGeneration()` | A counter bumped whenever the set changes, for caches of marker geometry. |

A `MarkerEntry`:

| Field | Default | Meaning |
|---|---|---|
| `id` | | The key. It becomes the `id` of the emitted SVG `<marker>`, so it must be a valid XML name, with no colons. A consumer's key should carry a prefix. |
| `path(ctx)` | | Geometry with its anchor at the origin, pointing +x, in units of `ctx.size`. A `MarkerCtx` is `{ size, stroke, tolerance? }`. |
| `fill` | `'line'` | A `MarkerPaint`: a `Paint`, `'line'` for the stroke's own paint, or `'none'`. |
| `outline` | `false` | `{ width, paint? }` in the path's units. |
| `inset` | `0` | How far back along the line the stroke stops, in units of `ctx.size`. |
| `orient` | `'auto'` | `'auto'` follows the line; a number is a fixed angle in radians. |
| `reads` | | The stroke fields `path` reads besides the size. Declared, a head is reused across stroke objects whose listed fields are equal; omitted, only for the same stroke object. |
| `toSvg(id, entry)` | | Emits the `<marker>` def, for `@weasel-js/svg`. |

`BUILTIN_MARKERS` seeds the registry:

| Key | Inset | Drawn as |
|---|---|---|
| `arrow` | 3 | Filled |
| `arrow-open` | 0.5 | Outline, open at the back |
| `arrow-concave` | 2 | Filled |
| `triangle-hollow` | 4.25 | Outline |
| `diamond` | 2 | Filled |
| `diamond-hollow` | 4.25 | Outline |
| `circle` | 1 | Filled |
| `square` | 2 | Filled |
| `bar` | 0 | Outline |
| `dot` | 0 | Filled, centered on its vertex |
| `crow-one`, `crow-many`, `crow-one-many` | 0 | Outline |
| `crow-zero-one` | 8 | Outline |
| `crow-zero-many` | 10 | Outline |

### Placing heads

| Function | What it answers |
|---|---|
| `markerKeyOf(ref)` | The key a `MarkerRef` names. |
| `resolveMarkerSize(ref, strokeWidth, scale = 1)` | One marker unit in world units: the stroke width, or the ref's `size` resolved. |
| `markerInset(ref, strokeWidth, scale = 1)` | How far back the ribbon stops. Zero for an absent marker or an unregistered key; it never throws. |
| `strokeInsets(stroke, strokeWidth)` | `{ start, end }`. `markerMid` never insets. |
| `markerSites(pl, want, fromClosed?, insets?)` | Where each requested marker sits on a polyline and the angle it points at, as `MarkerSite[]` (`{ x, y, angle, role }`). |
| `markerPlacements(path, stroke, strokeWidth, flattenTolerance, spaces?, polylines?)` | Where every head goes, as `MarkerPlacement[]`, without building any. |
| `markerHeads(path, stroke, strokeWidth, flattenTolerance, spaces?)` | Every head placed but unpainted, as `MarkerHead[]` (`{ entry, path, size, space? }`). |
| `markerShape(entry, size, stroke, tolerance?)` | One head's geometry at its anchor, flattened. |
| `markerPlacementMap(placement)` | A placement as the affine map `[a, b, c, d, tx, ty]`. |
| `markerPolylines(path, stroke, strokeWidth, flattenTolerance)` | The flattening heads sit on. |
| `markerReach(stroke)` | How far the stroke's markers can paint from their vertex, as `{ world, px }`. Culling and a path node's grab reach measure through it. |
| `markerReadsKey(entry, stroke)` | A key for the stroke fields an entry reads, or `null` when it does not say. |

- **Mid sites fall only on authored vertices**, never on flattened curve samples.
- **A head the line stops short of is seated on the shortened line**: its back on the cut end and its
  axis along the line there, so a curving shaft enters the head square.
- **Under a trim, heads sit on the visible runs.**

### Trim as geometry

| Function | What it does |
|---|---|
| `resolveTrim(table, trim)` | The stretch a trim draws, as pen-order lengths, or `null` when it draws nothing. Positions clamp to the path. |
| `trimSpan(path, trim)` | Where a trim cuts a path, as curve positions resolved once by exact arc length. |
| `trimmedPath(path, trim)` | The part of the path the trim strokes, curves split and not flattened, as a `TrimmedPath`: `{ path, dashPhases, fromClosed }`. The input path itself when there is no trim. |
| `trimmedRuns(cut, opts?)` | A `TrimmedPath` as the strokes a writer states separately. `dashed` splits where dash phases differ, and `byClosed` where subpaths differ in coming from a closed one. |
| `trimPathEnds(path, start, end)` | One open subpath cut back from each end by exact arc length: the shaft under heads the line stops short of. `null` when the insets eat the whole line. |
| `clipRibbon(path, stroke, opts?)` | A ribbon built once for every trim, each vertex carrying its arc length along its subpath, for a shader to clip. `stroke.trim` is not read. |
| `clipWindow(ribbon, path, trim, seam = 0)` | What one trim draws of that ribbon: up to three `ranges` of its triangles, each with the window of lengths it is clipped to, plus the geometry of each cut end. |

With `clipRibbon`, animating a trim changes a uniform and not the mesh. Lengths start again at each
subpath, so a short subpath far along a path is clipped as exactly as the first. Inside a turn that ribbon covers
twice what `tessellateStroke`'s covers once, which only an opaque stroke cannot show. A closed subpath is
built twice, closed and opened at its seam, and `CLIP_OPEN`, `CLIP_WHOLE`, and `CLIP_CUT` tag each vertex
with which it is.

### The ink as a path

| Function | What it answers |
|---|---|
| `strokeToPath(path, stroke, opts?)` | The region the stroke covers, as a path to fill: width, cap, join, miter limit, dash, alignment, per-vertex widths, and marker heads included. Curves are flattened, so the result holds only M, L, and Z. |
| `offsetPath(path, distance, opts?)` | The outline of the region the path fills, grown by `distance` or shrunk by a negative one. Every subpath counts as closed. |
| `nearestStrokeEdge(path, stroke, x, y, opts?)` | The edge of the stroke that passes nearest a point, as a `StrokeEdgeHit`, or `null`. What an editor that drags a stroke's edge hit-tests against. |

`StrokeToPathOptions` are `scale` (screen pixels per world unit, default 1), `flattenTolerance`, `frame`
(the matrix taking the frame the stroke is drawn in to the path's coordinates), `metric`, and `markers`:
`'all'` (the default) or `'line'`, only the heads painted in the line's own paint. A stroke with no width
answers an empty path.

`OffsetPathOptions` are `join` (default `'miter'`), `miterLimit` (default 4), `tolerance` (default 0.1),
and `refit` (default true), which refits the flattened outline as cubics.

A `StrokeEdgeHit` carries the point on the path (`x`, `y`), the unit normal toward the edge (`nx`, `ny`),
the `side`, how far each edge sits from the path there (`left`, `right`), the `gap` from the query point
to the edge (negative inside the ink), the `factor` a stored half-width is multiplied by, and the `corner`
anchor when the hit lies on a cut corner. Joins and markers are not considered.

## Paint kinds

`@weasel-js/paint-kinds` is the registry that makes `Paint` open: a [paint kind](../../glossary.md#paint-kind)
is one entry in it. [Solid](#paint-as-data), the three [gradients](#gradients), the tile
[patterns](#patterns), `image`, and `texture` are registered at module load. `mesh-gradient` loads on first
use, or at once when `@weasel-js/paint-kinds/mesh` is imported.

### An entry

A `PaintKindEntry` is the renderer's `PaintDrawKind` (the draw slots: `id`, `bind`, `toLocalUnits`,
`toBoundsUnits`, and the shader programs `bind` names) and what an editor and a serializer read. An entry with half of a "both or neither" pair does
not typecheck:

| Slot | Required | Meaning |
|---|---|---|
| `label` | Yes | The kind's name in an editor. |
| `seed(fromColor)` | Yes | A paint of this kind seeded from a color: what an editor writes when a solid is switched to this kind. |
| `colorOf(paint)` | Yes | The single color the paint shows, or `undefined`. |
| `icon` | | The glyph in an editor's kind bar. Without one the kind is named by its `label`. |
| `family` | | A `PaintKindFamily` (`{ id, label, icon? }`). Kinds sharing a family show as one segment. |
| `Editor` | | A component taking `PaintKindEditorProps`: `value`, `onChange`, `onInput?`, `onCancel?`. |
| `stopsOf(paint)`, `fromStops(ramp)` | Both or neither | The stop list the paint reads as, and a paint in `bounds` units built from a `ColorRamp`. The ramp's stops may be bare colors, which `placedStops` gives offsets. Carrying both is what makes a kind a gradient. |
| `toSvg(id, fill)` | | The `<defs>` entry backing a `url(#id)` reference. |

A built-in kind has no draw slots: its render slot is a branch in the GL renderer, and its serialize slot
lives in `@weasel-js/svg`. `patternFamily` is the family the tiles, `image`, and `texture` are offered
under, and a consumer's pattern kind joins it by naming it.

### Registering and reading

| Function | What it does |
|---|---|
| `registerPaintKind(entry, options?)` | Registers the kind here and its draw half with the renderer, and returns a disposer. Re-registering an id is an override. `fallback` marks an engine default. Throws when only one of `stopsOf` and `fromStops` is supplied. |
| `registerPaintKindLoader(id, load, options?)` | Declares a kind loaded the first time something looks it up or lists the kinds. |
| `getPaintKind(kind)` | The entry, or `undefined`. `undefined` reads as `'solid'`. A miss on a kind with a loader starts the load. |
| `paintKindOf(paint)` | The entry for a paint. |
| `listPaintKinds()` | Every registered kind, built-ins first, each where it was first registered or declared. The same array until the registry changes. |
| `listGradientKinds()` | The kinds carrying `stopsOf` and `fromStops`, in the same order. |
| `withPaintKind(paint, kind)` | The paint retargeted to another gradient kind, or `undefined` when either side is not one. |
| `seedTile(kind, color)` | A tile paint seeded from a color, in `bounds` units. |
| `paintKindRegistry` | The registry's `Reflection`. |

- **A lazily loaded kind is unregistered until it lands.** The renderer draws nothing for its paints, and
  every other reader treats it as unknown. Listing the kinds starts every declared load. The renderer's
  `warmPaintKinds` loads ahead of the first frame.
- **A loaded kind takes its place where it was declared**, not where it lands.
- **`withPaintKind`** between two built-in stop gradients is `withGradientKind`, which carries the
  geometry. Any other pair goes through the stop list, keeping `interpolate` and `opacity`, and is lossy
  wherever the kinds hold different information.

`@weasel-js/paint-kinds/react` has `usePaintKinds()`, `useGradientKinds()`, and `usePaintKind(kind)`, which
re-render the caller whenever a kind is registered or removed.

### Why `Paint` stays a closed union

Opening `Paint`'s discriminant would widen every built-in member and break the narrowing the kit's own
branches depend on. A registered kind declares its own interface and passes a value through
`asPaint(paint)`, which types it as a `Paint`. The kit reads only `kind` and hands the whole object back
to that kind's slots. `PaintKind` is the discriminant as a type that is open on the string.

### SVG

- **`nativeSvgKind(kind)`** is whether SVG has its own paint server for the kind: solids, linear and
  radial gradients, tiles, and images. Any other kind, `texture` included, is written in weasel's
  namespace with a fallback color, and so is an override of a native kind that writes its own `toSvg`.
- **`nativeSvgSpace(space)`** is whether a gradient blending through `space` blends the same in every SVG
  renderer: only `'rgb'`.
- **`tileShapeXml(shape)`**, **`tilePreviewSvg(spec, background?)`**, and
  **`tilePreviewCssUrl(spec, background?)`** write a tile as SVG markup, a standalone document, and a CSS
  `url()` for a swatch.

## Read from

`packages/paint/src/index.ts`, `paint.ts`, `patternPaint.ts`, `patternTransform.ts`, `resolvePaint.ts`,
`commandPaint.ts`, `strokeTrim.ts`, `vertexWidth.ts`, `texture.ts`, `isPaint.ts`, `paintKey.ts`,
`paintDefaults.ts`, `paintValue.ts`, `alignedStrokeRect.ts`, `gradient.ts`, `palette.ts`, `ramp.ts`,
`chromaCurve.ts`, and the doc comments of `color.ts`, `colorSpaces.ts`, `hsl.ts`, `hue.ts`, `mix.ts`,
`contrast.ts`, `hex.ts`, `hexAlpha.ts`, `cssColor.ts`, `lerpPaint.ts`, and `paintPreview.ts`;
`packages/stroke/src/index.ts`, `strokeMarkers.ts`, `strokeMarkerShapes.ts`, `markerInset.ts`, and the
exported signatures and doc comments of `tessellate/stroke.ts`, `tessellate/metric.ts`,
`tessellate/insets.ts`, `tessellate/dash.ts`, `tessellate/vertexWidths.ts`, `tessellate/nib.ts`,
`markerSites.ts`, `markerHeads.ts`, `strokeEdge.ts`, `strokeToPath.ts`, `offsetPath.ts`,
`strokeAtScale.ts`, `alignedRibbonStroke.ts`, and `trim/*.ts`; `packages/paint-kinds/src/index.ts`,
`paintKindEntry.ts`, `paintKinds.ts`, `meshKind.ts`, `mesh.ts`, `react.ts`, `usePaintKinds.ts`,
`svgNative.ts`, and `tileSvg.ts`; and `PaintDrawKind` in `packages/renderer/src/paintKindTypes.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: the function bodies of the color modules, the
tessellator's internals (`tessellate/ribbon.ts`, `expandPolyline.ts`, `innerJoins.ts`), and the built-in
markers' geometry.
