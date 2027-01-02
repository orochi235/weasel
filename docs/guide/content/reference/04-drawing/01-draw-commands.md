---
packages: [renderer]
---

# 4.1 Draw commands

A **draw command** is one instruction to the renderer: fill and stroke a path, draw some text, draw a
bitmap, and so on. A frame is a `DrawCommand[]`, and a group command nests more of them, so what a frame
draws is a tree of plain objects. Every type and function here comes from `@weasel-js/renderer`, which has
no React in it and knows nothing about a scene. `@weasel-js/core` re-exports the command types,
`SPRITE_STRIDE`, `frameRect`, `cullDrawCommands`, `viewToMat3`, `MAX_PICK_ID`, and the text builders from
its root, so a consumer of core rarely imports the renderer directly.

The `Paint` and `Stroke` types themselves are [§2.2](../02-foundations/02-paint-and-stroke.md), and the
paint a command takes is its [Paint a draw command takes](../02-foundations/02-paint-and-stroke.md#paint-a-draw-command-takes).
`WeaselRenderer`, batching, reading ids, shader programs, textures, and effects registration are
[§4.2](02-the-renderer.md). Who returns commands is
[§4.5](05-render-layers-and-slots.md) and [§4.6](06-painters.md); images,
shaders, and effects on nodes are [§4.9](09-images-shaders-and-effects-on-nodes.md); baked tiles
and caching beyond a command's shape are [§4.12](12-large-scenes.md). Commands for a scene
without a canvas are [§4.10](10-rendering-off-screen.md#to-draw-commands).

## The kinds

```ts
type DrawCommand =
  | PathDrawCommand | GroupDrawCommand | TextDrawCommand | TextLayerDrawCommand
  | ImageDrawCommand | SpritesDrawCommand | TileDrawCommand | ShaderDrawCommand;
```

| `kind` | Type | Draws |
|---|---|---|
| `'path'` | `PathDrawCommand` | A path, filled, stroked, or both. Every shape that is not text, an image, or a custom shader. |
| `'group'` | `GroupDrawCommand` | Its `children`, under a shared transform, alpha, color matrix, and clip. Set `keepPaintFrame` to place geometry while keeping local paints in the enclosing frame. |
| `'text'` | `TextDrawCommand` | Styled runs, laid out on the CPU every frame. |
| `'text-layer'` | `TextLayerDrawCommand` | Many text commands uploaded to the GPU once and redrawn from there. |
| `'image'` | `ImageDrawCommand` | One `ImageBitmap`, stretched over a rect. |
| `'sprites'` | `SpritesDrawCommand` | Many quads sampling one bitmap, packed in a `Float32Array`. |
| `'tile'` | `TileDrawCommand` | A tile the renderer baked. |
| `'shader'` | `ShaderDrawCommand` | A quad shaded by a registered fragment shader. |

### Coordinate spaces

- **The top-level list is in screen space**: CSS pixels of the drawing surface, from its top-left. A render's
  `screen` option (`RenderOptions.screen`) names a different screen space when the surface is part of a
  larger drawing, such as a tile or an export's raster.
- **A group's `transform` maps its children into the group's own parent's space.** The renderer composes it as
  `mat3.multiply(parent, transform)`, so transforms nest. A `GlMat3` is nine numbers, column-major
  ([§2.1](../02-foundations/01-geometry.md)).
- **World-space content is a group whose transform is `viewToMat3(view)`.** That is how core's world layers
  wrap their commands. The `viewMatrix` argument of `render(commands, viewMatrix?, opts?)` does not move any
  command: only `units: 'world'` paint reads it, and such paint falls back to screen space without it.
- **Image, tile, sprite, and text coordinates are in the enclosing group's space**, which is screen space only
  at the top level.
- **A shader quad's `bounds` are screen-space CSS pixels whatever the transform.** It is the one command a
  group transform does not move.

### What a group passes down

| Field | Down the stack |
|---|---|
| `transform` | Composes with the enclosing groups'. |
| `alpha` | Multiplies. |
| `colorMatrix` | Composes, multiplicatively. |
| `clip` | Intersects: a child cannot paint outside an ancestor's clip. |
| `pickId` | Inherited when absent. |
| `effects`, `isolate`, `composite`, `retain` | Do not accumulate. Each makes, or reuses, a buffer for this group alone. |

## Commands are data

Nothing freezes a command, but the renderer and its helpers key caches on object identity, so a command must
not be changed once it has been drawn. Hand over a new object instead.

- **Path meshes are cached by `Path` identity and flatten tolerance.** A path mutated in place draws its old
  mesh. Two paths with the same coordinates are two cache entries.
- **A `retain` group redraws when `children` is a different array**, and composites its kept pixels when it
  is the same one. So `children` must not be mutated once drawn.
- **A text layer is kept by the identity of `texts`.** Neither the array nor the text commands in it may be
  mutated once drawn, but for a text refilled through `textCommandFromRunsInto`, below.
- **Helpers return the same object when nothing changed.** `commandFill` and `commandStroke` return their
  input when the paint needed no resolving (the renderer's stroke caches key on the stroke object), and
  `cullDrawCommands` returns its input list, and each untouched group, as they were. Culling copies a group
  whose children it trims and never edits one.
- **The one exception is deliberate:** `textCommandFromRunsInto` refills an earlier text command in place, for
  text rewritten every frame. Call `evictRunsForRefill(cmd.runs)` (from `@weasel-js/text`) first. A text layer or
  a `retain` group holding the command draws its new text on the next frame.

## Path

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `'path'` | | |
| `path` | `Path` | | The geometry ([§2.1](../02-foundations/01-geometry.md)). |
| `fill` | `CommandFill` | none | The fill, its paint already resolved. `commandFill` or `commandPaint` makes one from a node's. |
| `stroke` | `CommandStroke` | none | The stroke. Its `paint` takes what `fill`'s does. A stroke with marker heads draws them. |
| `vertexColors` | `number[]` | none | RGBA per path anchor, floats in 0..1, `4 × countPathAnchors(path)` long, interpolated by arc length between anchors. |

**`vertexColors` needs a `fill`.** The renderer takes the per-vertex path only for a command with a fill,
which supplies the opacity. A solid fill's color multiplies the vertex colors, so `{ paint: { color: '#fff' } }`
leaves them as given; a gradient or pattern fill contributes only its opacity.

## Group

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `'group'` | | |
| `children` | `DrawCommand[]` | | Drawn in order. |
| `transform` | `GlMat3` | identity | Maps the children into the parent's space. |
| `alpha` | `number` | 1 | Multiplies every child's alpha. |
| `colorMatrix` | `Float32Array \| readonly number[]` | identity | A 4×5 matrix, row-major, 20 numbers: `out = M₄ₓ₄ · in + bias`, on straight RGBA in 0..1. |
| `clip` | `Path` | none | The children paint only inside it. On a group with `effects`, `isolate`, or its own `composite`, it cuts the finished surface instead. |
| `effects` | `readonly Effect[]` | none | Full-screen passes over this group's own pixels, in order, before it is composited. |
| `isolate` | `boolean` | `false` | Draw the children into a buffer of their own and composite it once. |
| `composite` | `CompositeOp | BlendFactors` | `'source-over'` | How the group's finished surface joins what is already drawn. |
| `retain` | `string` | none | Keep this group's pixels in a texture under this id and composite it on later frames. |
| `pickId` | `number` | inherited | The id this group's pixels carry into an id frame. See [Pick ids](#pick-ids). |

- **Clips nest at most 7 deep in one render target.** Each clip is rasterized into the stencil buffer before
  the children draw, and the renderer throws past the seventh level. A group with `effects`, `isolate`, or its
  own `composite` draws its children into a target of their own, which starts a new count for them; the
  group's own clip counts against its parent's target.
- **`effects` make a render-target boundary.** The children draw into a buffer of their own, each effect
  reads the previous one's output, and the result is composited back under the group's `transform`,
  `alpha`, `colorMatrix`, its own `clip`, and the clip around it. A blur there blurs this group and nothing
  around it, and reads what the children painted outside the group's `clip`, as a CSS filter runs before
  `clip-path`; to hide that from it, put the clip on a child group. An
  empty or absent list allocates nothing. An effect is a `program` handle, optional `uniforms`, and a
  `reach` in device pixels; registering one is §4.2.
- **`isolate` changes what `alpha` and `colorMatrix` mean.** They apply to the finished surface, so
  overlapping children no longer show through each other as they do when each is faded alone. It costs a
  device-resolution buffer and a full-screen composite.
- **A `composite` other than `'source-over'` isolates the group**, and its composite covers the whole target
  inside the enclosing clip. So an operator that scales the destination by zero or by the source's alpha
  (`'source-in'`, `'source-out'`, `'destination-in'`, `'destination-atop'`, and `'copy'`) also clears everything the group left
  empty, and one reading the destination's alpha sees a context created with `alpha: false` as opaque.

| `CompositeOp` |
|---|
| `'source-over'`, `'source-in'`, `'source-out'`, `'source-atop'`, `'destination-over'`, `'destination-in'`, `'destination-out'`, `'destination-atop'`, `'xor'`, `'lighter'`, `'copy'` |

`BlendFactors` is `{ source, destination }`, each a `BlendFactor`: `'zero'`, `'one'`, `'source-alpha'`,
`'one-minus-source-alpha'`, `'destination-alpha'`, or `'one-minus-destination-alpha'`, on premultiplied color.

`IDENTITY_COLOR_MATRIX` is the identity as a `Float32Array`. `composeColorMatrix(outer, inner, out)` writes
`outer ∘ inner` (inner first) into `out`, and `applyColorMatrix(m, r, g, b, a)` runs one straight color through
a matrix with each channel clamped to 0..1.

### Retained groups

A group with `retain` keeps its pixels and composites them as one quad until something it was drawn under
changes: a different `children` array, the enclosing transform, alpha, color matrix, or clips, the frame's
view matrix, the drawing size, or a font, texture, paint kind, or program the renderer serves. A pan by a
whole number of device pixels moves the kept surface instead of redrawing it. The source's guidance is that
it pays for a group of a few hundred commands or more that holds still; below that, drawing is cheaper.

`retain` is ignored, and the group drawn as usual, inside another retained group, where it or anything in it
composites with something other than `'source-over'`, or where it holds a custom shader that reads
device-pixel components of `gl_FragCoord` without directly subtracting `u_fragOrigin` from each read. The surface is freed at the end of any frame that does not draw its id,
and the renderer's `retainBudget` caps what all of them hold. The budget and the statistics are §4.2;
caching strategy is §4.12.

### Pick ids

`pickId` exists only on a group. Wrap a command in a group to give it one.

- **The value is an integer from 1 to `MAX_PICK_ID`** (`0xffffff`, three bytes of one texel), or 0 to claim
  its pixels for nothing and hide the ids beneath. An id frame throws a `RangeError` for anything else.
- **Absent inherits the enclosing group's.** Paint with no id above it carries none and, drawn `'source-over'`,
  leaves the ids beneath as they were, so chrome drawn over a node does not hide it.
- **A `composite` that erases the drawing beneath erases its ids too,** whether or not the group carries one. An
  operator that clears what the group left empty does so outside the group's own paint as well.
- **A pixel holds the id of the last thing carrying one to paint it** with at least the frame's `minAlpha`
  (default `1 / 255`). Effects claim what they paint: a blur claims the pixels it spreads into, with the id its
  children left there, else its own group's.
- **A custom shader claims what it paints** where it is a WGSL `fragment()`, or GLSL with one `main` and a single
  `vec4` output. Any other, a whole WGSL module included, writes no id and leaves the ids beneath it in the
  target it draws into. Inside a group with a buffer of its own (`effects`, `isolate`, or its own
  `composite`), that group's composite claims the pixels it painted with the group's id, if it has one.
- **An ordinary frame ignores it.** Reading ids back (`renderIds`, `renderIdsAsync`, the `exclude` set) is §4.2.

## Text

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `'text'` | | |
| `x`, `y` | `number` | | The text's origin, in the group's space. |
| `runs` | `ResolvedRun[]` | | The styled runs, resolved ([§7.1](../07-text/01-runs-and-styles.md)). |
| `style` | `TextStyle` | | Node-level defaults that do not belong on a run, such as `lineHeight`. |
| `maxWidth` | `number` | never wraps | Wrap width. |
| `align` | `TextAlign` | `style.align`, else `'left'` | `'left'`, `'center'`, `'right'`, `'start'`, `'end'`, or `'justify'`. |
| `direction` | `TextDirection | 'auto'` | `style.direction`, else `'auto'` | What `'start'` and `'end'` resolve against, and the base direction for bidi reordering. |
| `justify` | `boolean` | `false` | Spread each wrapped line across `width`; `align` then sets only the lines it does not spread. |
| `width` | `number` | `maxWidth` | The box width `align` resolves within, from `x`. With neither, `x` is the line's left edge, midpoint, or right edge. |
| `height` | `number` | none | Box height for vertical alignment. |
| `verticalAlign` | `TextVerticalAlign` | `'top'` | `'top'`, `'center'`, or `'bottom'`: shifts the laid-out block within `[y, y + height]`. Needs `height`. |
| `inkCells` | `InkCells` | every cell | The cells that put ink down, for drawing some of a text's glyphs where the whole text has them. See [Paint](../07-text/02-layout-and-paint.md#paint). |

### Building a text command

Build a text command with one of these rather than by hand: each resolves the style and runs the same way,
and a hand-built command is one field away from a different layout. `scale` is the view scale a `{ px }`
`fontSize` or `letterSpacing` resolves against (for a world-space layer, the mean of the view's two axes). It
is applied here, not at draw time, because a screen-pixel size moves the glyph advances and so the wrap points.

| Function | Builds |
|---|---|
| `textCommand(x, y, text, style?, maxWidth?, height?, verticalAlign?, paint?, width?, scale = 1)` | One unstyled string as a single run. Returns `DrawCommand`. |
| `textCommandFromRuns(x, y, runs, style?, maxWidth?, height?, verticalAlign?, paint?, width?, scale = 1)` | `StyledRun`s, for text with no pose. `style` supplies the defaults each run inherits. |
| `textCommandFromRunsInto(cmd, …same…)` | The same, refilled into `cmd`, an earlier result the caller owns. See [Commands are data](#commands-are-data). |
| `textCommandFromPose(pose, scale = 1)` | A text node's command. Its wrap width, alignment box, and runs come from `textPoseLayoutInput`, so it lays out into exactly the lines `layoutTextPose` reports, and each run's paint is resolved against the pose box. |

`paint` is a node's `data.fill` and `data.stroke`; a caller with no node states its color on the run instead.
Layout and fonts are [§7.2](../07-text/02-layout-and-paint.md) and
[§7.3](../07-text/03-fonts.md).

### Text layer

`TextLayerDrawCommand` is `{ kind: 'text-layer', texts: readonly TextDrawCommand[] }`. It draws exactly what
drawing each text in turn would, but uploads every glyph once as one instance and draws in a call or two a
frame however the transform above it moves. The source recommends it for a few thousand glyphs or more that
hold still, such as a code view or a log.

- **It is kept by the identity of `texts`** and uploaded again when a glyph it shows becomes available or
  `textCommandFromRunsInto` refills one of its texts. It is freed at the end of any frame that does not draw it.
- **Some text falls back to an ordinary text command, every frame:** one with an underline, strikethrough, or
  overline, a stroke, a fill that is not a solid color, a color glyph, or a glyph large enough on screen to be
  drawn from its outline (the renderer's `textOutlineMinScreenSize`) in a face that has one.

## Image

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `'image'` | | |
| `image` | `ImageBitmap` | | Premultiplied or straight; both draw the same. |
| `x`, `y`, `width`, `height` | `number` | | The destination rect, in the group's space. The image is stretched to fit and never tiles; for tiling use a pattern paint on a path. |
| `opacity` | `number` | 1 | |
| `sampling` | `'linear' | 'nearest'` | `'linear'` | Magnification filter. `'nearest'` shows device pixels as hard squares, which anything magnifying a readback needs. |
| `source` | `Rect` | the whole bitmap | Sub-rectangle to sample, in bitmap pixels from the top-left. |
| `flipX`, `flipY` | `boolean` | `false` | Mirror the sampled region within the destination; the quad covers the same pixels. |

- **`source` is not range-checked.** Past the bitmap's edge it samples outside 0..1, which edge clamping
  smears. With `'linear'` sampling the filter reaches half a texel beyond `source`, so an atlas frame needs a
  gutter or `'nearest'`. A draw with `source` never samples mipmaps.
- **A closed bitmap draws nothing.** It reads as 0×0; the image cache closes what it drops, so a command kept
  past that is skipped rather than throwing.

`frameRect(sheet, index)` gives the `source` rect of frame `index` in a uniform grid, row-major from 0 at the
top-left. A `SpriteSheet` is `{ frameWidth, frameHeight, columns, margin?, spacing? }`; `margin` is the empty
border around the grid and `spacing` the gutter between cells, both default 0, as Tiled and Aseprite export
them. `index` does not wrap: past the last cell it returns a rect below the sheet. It throws a `RangeError` for
a `columns` that is not a positive whole number or an `index` that is not a whole number from 0.

## Sprites

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `'sprites'` | | |
| `image` | `ImageBitmap` | | The one bitmap every sprite samples. |
| `sampling` | `'linear' | 'nearest'` | `'linear'` | For the whole run. |
| `sprites` | `Float32Array` | | `SPRITE_STRIDE` (9) floats per sprite. |

| Offset | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| Float | `dx` | `dy` | `dw` | `dh` | `sx` | `sy` | `sw` | `sh` | `opacity` |

The destination is in the group's space and the source in bitmap pixels, as an image's `source`. The source point `sx, sy` lands at `dx, dy`. A negative `sw` or `sh` starts at the far edge of the cell.
For example, mirror a cell at x = 16 with width 8 using `sx = 24, sw = -8`. A trailing partial sprite is ignored. The sprites are one
run: they share the texture, the filter, and whatever transform, alpha, color matrix, and clip are live, so
anything that varies per sprite has to be in the array. Sprites never sample mipmaps, so a whole bitmap drawn at half size or smaller can alias. Packing also avoids
walking an object per quad; the source puts the point where that matters past a few thousand sprites.

## Tile

| Field | Type | Default | Meaning |
|---|---|---|---|
| `kind` | `'tile'` | | |
| `tile` | `TileTexture` | | A tile `WeaselRenderer.tiles.bake` returned: opaque, `{ kind: 'tile-texture', size }`, with `size` in texels a side. |
| `x`, `y`, `width`, `height` | `number` | | The destination rect, in the group's space. |
| `source` | `Rect` | the whole tile | The part to sample, in texels from its top-left. Always bilinear. |
| `opacity` | `number` | 1 | |

A tile that was released or lost to a context loss draws nothing. Baking is §4.12.

## Shader quad

| Field | Type | Meaning |
|---|---|---|
| `kind` | `'shader'` | |
| `program` | `ShaderProgramHandle` | The handle `registerProgram()` returned: `{ readonly id: string }`. |
| `uniforms` | `Record<string, ShaderUniform>` | Values by the names the fragment shader declares. |
| `bounds` | `Rect` | Screen-space CSS pixels. The kit's vertex shader covers this rect and nothing outside it. |

- **The kit sets `u_bounds`, `u_view`, `u_proj`, `u_screenToLocal`, `u_worldOrigin`, `u_worldPhase`, and, where the shader
  declares it, `u_fragOrigin`.** Do not put those in `uniforms`. The kit's GLSL vertex shader declares all but
  `u_fragOrigin` `highp`, and a program links only where both stages agree, so a fragment shader reading one
  writes `uniform highp vec4 u_bounds;` or sets `precision highp float;`.
- **No setup on the canvas.** Each renderer compiles the program the first time it draws one.
- **The kit applies group alpha and color matrices** to WGSL `fragment()` and GLSL fragment shaders it can wrap. Full WGSL modules and GLSL shaders the kit cannot wrap apply them themselves.
- **A `ShaderUniform`** is a `number`, a tuple of two to four numbers, a `readonly number[]`, a `Float32Array`
  (length 9 or 16 is a matrix, column-major), a `Float64Array`, an `Int32Array`, a `Uint32Array`, or a
  `TextureHandle`. A flat array keyed by an array uniform's bare name fills it from slot 0. Writing the
  program is §4.2.

## Resolving paint against a box

A node's paint may be in `'bounds'` units or name a tile or an image, and a command can carry neither. These
three turn a node's paint into a command's, against `box`, the rect the node is painted in.

| Function | Returns | `null` when |
|---|---|---|
| `commandPaint(paint, box)` | `CommandPaint`: `'bounds'` geometry mapped onto `box` as `'local'`, and a tile kind or an image swapped for a registered texture. | A tile cannot rasterize. |
| `commandFill(fill, box)` | `CommandFill`, its paint through `commandPaint`. | The fill has no paint, or the paint cannot resolve. |
| `commandStroke(stroke, box)` | `CommandStroke`, the same for a stroke. | The stroke has no paint or the paint cannot resolve, unless it carries a marker: then it comes back with no paint, to draw its heads alone. |

- **A `'bounds'` radial gradient's radius scales by the box's normalized diagonal**, `√(w² + h²) / √2`, which
  is `w` for a square. The renderer's radial gradient is circular, so a non-square box gets a proportionate
  circle, not SVG's ellipse.
- **A registered paint kind maps its own units** through its entry's `toLocalUnits`.
- **The two steps are exported on their own:** `paintToLocalUnits(paint, box)` does the units half and
  returns a `PosedPaint`; `paintToBoundsUnits(paint, box)` is its inverse, and returns the paint untouched for
  a zero-width or zero-height box. `resolvePaintPattern(paint)` does the texture half.

## Marker heads as commands

The renderer draws a path command's marker heads itself, from its stroke. These return the same heads as
commands. A head whose fill and outline both resolve to no paint is dropped. Both take the stroke
`resolveStrokeLengths(transform, cmd)` returns, a `ResolvedCommandStroke`, with its `spaces` and its width as
`strokeWidth`: a marker `size: { px }` has to be resolved against the transform it is drawn under, which these
functions do not have, so an unresolved one is a type error.

| Function | Returns |
|---|---|
| `markerDrawCommands(path, stroke, strokeWidth, flattenTolerance, spaces?)` | `(PathDrawCommand | GroupDrawCommand)[]`. A head’s own paint turns with its group. Draws in the stroke’s paint are placed paths. |
| `placedMarkerCommands(path, stroke, strokeWidth, flattenTolerance, spaces?, paints = 'all')` | `(PathDrawCommand | GroupDrawCommand)[]`. A head in its own paint is its unplaced shape in a group that places it, so the paint turns with the head; one in the line's paint is the placed shape. `paints: 'own'` gives only the heads with a fill or an outline in a paint of their own (`headDrawnApart` in `@weasel-js/stroke`), each whole and fill before outline, its line-paint draws included: the heads `strokeToPath` leaves out of a stroke passed through `withoutHeadsApart`. |

## Drop shadows

`dropShadowCommand(box, radius, shadow, color)` returns a group that fills the shadow a rounded rect casts,
measured as CSS `box-shadow` measures one. `DropShadow` is `{ x, y, blur, spread? }`: the offset, the width of
the falloff (0 is a hard edge), and how far the shadow grows past the box. No blur pass runs: a blurred shadow
is up to seven nested rounded rects whose overlap builds the falloff.

| Function | Returns |
|---|---|
| `dropShadowLayers(box, radius, shadow, colorAlpha = 1)` | `{ paths, alphas }`, outermost first. Filling each path at its own alpha in a color of `colorAlpha` reaches that alpha inside the shadow. The `alpha` field beside them is deprecated. |
| `spreadRadius(radius, by)` | The corner radius after growing a box by `by`, as CSS spreads a shadow: a corner sharper than the growth stays sharper. |

## Culling

```ts
cullDrawCommands(cmds: DrawCommand[], transform: GlMat3, rect: Rect, dpr: number, lookup?: ProgramLookup): DrawCommand[]
```

Returns `cmds` without the commands that cannot put a pixel inside `rect`. `transform` maps the commands'
space to screen space (`viewToMat3(view)` for a world-space list) and `dpr` is device pixels per screen pixel.
It returns `cmds` itself when nothing was dropped.

- **Without `lookup` a custom shader reaches anywhere.** Only a renderer knows which source it draws a program
  from while a replacement compiles or after one failed, so a group with `effects` or `retain` holding a shader
  is kept unless its own clip is off `rect`.
- **It is conservative.** A command goes only when a bound enclosing everything it can paint misses `rect`,
  grown by 1 screen pixel for antialiasing. A path is bounded by its control hull plus the farthest its stroke
  reaches, miter spikes, square caps, and marker heads included; an image, tile, or sprite run by its quads; a
  text command or text layer by its laid-out glyphs, wherever they overflow to. Each bound goes through the accumulated transform as the box of its
  corners, so rotation only enlarges it. A bound with a NaN side keeps the command.
- **Always kept:** text with a face still loading, shader quads, and a group with its own `composite`, which changes the
  destination even where it drew nothing.
- **Kept or dropped whole:** a group with `effects`, by its children's bound grown by `effectsReach` and cut
  by its clip (one whose effects do not say how far they reach is always kept), and a `retain` group, by its
  children's bound, so a trimmed `children` array never forces its surface to redraw.
- **Other clips are ignored**, which can only keep more. A group whose children all go is dropped.

| Function | Answers |
|---|---|
| `boundsMissRect(bounds, transform, rect)` | The same test for a caller holding a box rather than a command: whether `bounds`, through `transform`, cannot reach `rect`. Same slack and NaN rule. |
| `commandsBounds(commands, transform, page, scale = 1)` | The rect `commands` can paint, in whole units of the space `transform` maps into, within a `page` of `{ width, height }` from that space's origin; zero-sized where nothing lands on it. |
| `commandsBox(commands)` | The box `commands` can paint, as a `Rect` in the space they are drawn in, or `null` where they paint nothing or nothing bounds them. |
| `strokeReachAt(stroke, scale, least = scale)` | How far a stroke reaches past its geometry at a known world-to-screen `scale`; `least` is the scale along the axis the transform shrinks most. For a painter bounding its own output. |

## Read from

`packages/renderer/src/` (`DrawCommand.ts`, `index.ts`, `draw.ts`, `cullDrawCommands.ts`, `paintedBounds.ts`,
`textBounds.ts`, `textCommand.ts`, `textLayout.ts`, `spriteSheet.ts`, `markerCommands.ts`, `dropShadow.ts`,
`paintToLocalUnits.ts`, `patterns/commandPaint.ts`, `patterns/resolveSpec.ts`, `rendererTypes.ts`,
`WeaselRenderer.ts`, `shaders/idOutput.ts`, `shaders/registerProgram.ts`, `effects/types.ts`,
`effects/compositeOp.ts`, `state/colorMatrix.ts`, `state/GroupState.ts`, `retain/TileTextures.ts`,
`retain/contentBounds.ts`, `cache/cache.ts`, `draw/image.ts`, `draw/closedBitmap.ts`, `draw/clip.ts`),
`packages/renderer/README.md`, `packages/renderer/package.json`, `packages/paint/src/commandPaint.ts`,
`packages/text/src/textStyle.ts`, `packages/text/src/measure/verticalAlign.ts`, and
`packages/core/src/barrel/renderer.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: `resolveStrokeLengths` and its `StrokeCommand`
types, the `Effect` fields `screenAnchored` and how a retained group treats them, the `spaces` argument of the
marker functions (`StrokeSpaces`, owned by `@weasel-js/stroke`), and which names `@weasel-js/core/renderer`
re-exports beside core's root.
