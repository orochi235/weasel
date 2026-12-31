---
packages: [renderer, core, dither]
---

# 4.9 Images, shaders, and effects on nodes

This page covers what a node can draw beyond a filled and stroked path: a bitmap, a run of sprites, a quad
shaded by a program of your own, a group whose pixels pass through a color matrix or a chain of full-screen
effects, a path whose color varies per anchor, and a dither to one-bit ink. The command shapes themselves are
[§4.1](01-draw-commands.md); this page covers how images load and repaint, what an image node's data holds,
the built-in effects and how a group runs them, vertex colors on nodes, and the `dither` package.

| Import path | What it holds | React |
|---|---|---|
| `@weasel-js/renderer` | The image cache (`getImageBitmap` and the rest), `bitmapSrc`, `releaseImageSource`, `frameRect`, `SPRITE_STRIDE`, `registerEffect`, `blur`, `vignette`, `dilate`, `effectsReach`, `composeColorMatrix`, `applyColorMatrix`, and the composite predicates | No |
| `@weasel-js/core` | The `kit:image` painter, and re-exports: `bitmapSrc`, `getImageBitmap`, `holdImageBitmaps`, `imageStatus`, `isBitmapSrc`, `isVectorImageSrc`, `releaseImage`, `retryImage`, `setImageCacheBudget`, `subscribeImageReady`, `subscribeTileReady`, `frameRect`, `SPRITE_STRIDE`, `blur`, `vignette`, `registerEffect`, `createPathLayer`, and the `PaintOverrides` type | The painter and the re-exports are plain functions |
| `@weasel-js/core/renderer` | More of the renderer again, `registerProgram`, `registerTexture`, `releaseImageSource`, and `IDENTITY_COLOR_MATRIX` among them; not `dilate` | No |
| `@weasel-js/dither` | `ditherPixels`, `maskToRgba`, `protectMask`, `protectRects`, `dither`, `deviceGrid`, `createProtectTexture`. Depends on `@weasel-js/geom` and `@weasel-js/renderer`; no peers | No |

Nothing on this page needs React. A `<SceneCanvas>` repaints when an image lands with no setup; outside
one, `subscribeImageReady` says when to repaint.

Registering shader programs, textures, and effects, the GLSL and WGSL contracts, and the renderer's
`imageMinification` option are [§4.2](02-the-renderer.md). Painters, `NodePaintCtx`, and where `kit:image`
sits among the built-in painters are [§4.6](06-painters.md). A render layer's `effects` and `LayerGroup` are
[§4.5](05-render-layers-and-slots.md#layer-groups-and-effects). Pattern and image paints are
[§2.2](../02-foundations/02-paint-and-stroke.md#patterns). Waiting for images before an export or a headless
render (`warmRender`, `resolveImage`) is [§4.10](10-rendering-off-screen.md). Animating vertex colors is
[§8.5](../08-motion/05-animating-a-scene.md); output devices and their dot grids are
[§9.6](../09-data-in-and-out/06-print-and-one-bit-output.md). Files dropped or pasted as images are
[§5.20](../05-input/20-content-arriving.md).

## Image nodes

An image node is any node with a rect pose whose `data.image.src` is a non-empty string. The built-in
`kit:image` painter claims it (`snapsToBox`) and draws it as one image command filling the pose box.

```ts
interface ImageNodeData {
  image: {
    src: string;
    previous?: string;
    opacity?: number;
    source?: Rect;
    flipX?: boolean;
    flipY?: boolean;
  };
}
```

| Field | Default | Meaning |
|---|---|---|
| `src` | required | Any browser-loadable image string: a URL, a `blob:` URL, a `data:image/…;base64,…` URI, or a `bitmapSrc` name. |
| `previous` | none | A `src` drawn in this one's place while it decodes, so swapping a picture does not flash the placeholder. Read only once it has decoded and only while `src` has not failed; never loaded on its own account. |
| `opacity` | 1 | The image command's `opacity`. |
| `source` | the whole bitmap | The part drawn into the pose rect, as **fractions** of the bitmap's width and height from its top-left, so it means the same before the bitmap decodes and after `src` is swapped for another resolution. The painter scales it to bitmap pixels. |
| `flipX`, `flipY` | `false` | Mirror the drawn region within the pose rect; the rect does not move. |

**The decoded bitmap is never in node data.** Data holds only the `src` string, so `scene.toJSON()` round-trips
it and the clipboard can carry it. The bitmap lives in the image cache, keyed by `src`.

**What the painter draws:**

| State | Draws |
|---|---|
| The bitmap is ready | The image command. |
| Loading, with `previous` ready | `previous`'s bitmap. |
| Loading | A 1-unit gray (`#bbbbbb`) outline of the pose rect, so the node stays visible and selectable. |
| Failed | The outline in `#d08a8a` with a diagonal slash. |
| `ctx.resolveImage` is set | Whatever it returns; `undefined` draws the gray outline, never the failed one. The global cache is not read. |

The painter's bounds are the pose box grown by the placeholder's 1-unit stroke, and its silhouette is the
pose rect.

### Late loading and the repaint

Painters are synchronous and decoding is not. `getImageBitmap(src)` answers the bitmap when it is ready, and
otherwise answers `undefined` and starts one de-duplicated load. When any load lands or fails,
`subscribeImageReady` listeners fire. Every canvas surface subscribes and requests a redraw, so the frame that
asked draws the placeholder and the next draws the image. No promise crosses into the paint path.

A render with no next frame, such as an export or a headless render, waits on `imageLoadsSettled()` instead;
`warmRender` does that ([§4.10](10-rendering-off-screen.md#loading-first)).

### SVG sources

`isVectorImageSrc(src)` is true for a `data:image/svg+xml` URI or a URL whose path ends in `.svg` or `.svgz`. A
`blob:` URL carries no type and counts as raster. A vector source has no one right raster, so the painter
passes `getImageBitmap` the size it is about to draw in device pixels (pose size times `ctx.pixelScale`,
divided by the `source` fraction), and the cache rasterizes again:

- **In power-of-two steps,** up as soon as the drawn size passes the current raster, down only once the raster
  is four times larger than needed.
- **Capped** by the smallest `MAX_TEXTURE_SIZE` among live renderers (4096 when none is live) and by
  4096 × 4096 pixels.
- **One raster in flight per `src`.** The old raster is returned until the new one lands, then its textures
  are freed and it is closed. A size that fails is not asked for again; the previous raster keeps painting.
- **The first raster** is the SVG's declared size, or 300 × 150 when it has none, under the same caps.

Rasterizing an SVG needs a window: the loader draws it from an `<img>` through a canvas. A raster source
decodes through an `<img>` where there is one and through `fetch` and `createImageBitmap` where there is not,
as in a worker.

## The image cache

The cache is process-global, keyed by `src` across every scene on the page, and owns every bitmap it loads or
adopts.

| Function | Does |
|---|---|
| `getImageBitmap(src, drawnAt?)` | The bitmap, or `undefined` and a load started. `drawnAt` (`ImageRasterSize`, device pixels) matters only for a vector source. |
| `imageStatus(src)` | `'idle'` (never asked), `'loading'`, `'ready'`, or `'error'`. |
| `imagePending(src)` | Whether a load, or a vector re-raster, is in flight. |
| `imageLoadsSettled()` | Settles once every load in flight at the call has landed, failed, or been abandoned by a release or an adopted bitmap, re-rasters included, with how many it waited for. Never rejects. |
| `subscribeImageReady(cb)` | Calls `cb` after any load lands or fails. Returns the unsubscribe. |
| `retryImage(src)` | Loads a failed `src` again, or lets a loaded SVG ask again for a size its re-raster failed at. Does nothing in any other state; a failure otherwise lasts for the page's life. |
| `releaseImage(src)` | Closes the bitmap, frees every renderer's textures for it (an image pattern's included), drops a decoded SVG, and abandons a load in flight. A later read loads it again. |
| `setImageCacheBudget(bytes)` | Sets the decoded RGBA the cache aims to hold and returns the previous value. Default 256 MB; `Infinity` never drops. Takes effect when the next image lands. |
| `holdImageBitmaps()` | Keeps every bitmap the cache drops open until the returned release is called. Release is idempotent. |
| `setImageLoader(fn)`, `imageLoader()` | Replace how a `src` becomes a bitmap (`ImageLoader`, `(src, size?) => Promise<ImageBitmap | LoadedImage>`), or read the current one. A `LoadedImage`, `{ bitmap, natural }`, says what size the source declares where the bitmap may be another. `null` restores `loadImageBitmap`, the default, which a replacement can fall back on. |
| `imageReadsDuring(fn)` | Runs `fn` and answers `{ value, srcs }`: every `src` it asked `getImageBitmap` for, once each, in order. Calls nest. |
| `releaseImageSource(key)` | Frees the texture every live renderer holds for `key` (a bitmap). For an owner replacing a source it will never draw again; a later draw uploads it again. |

- **The budget is a target.** When a bitmap lands past it, the least recently read images go first, sparing any
  a live renderer drew in its latest frame and any read since the previous bitmap landed. A scene showing more
  than the budget stays over it rather than reloading every frame.
- **A bitmap taken from the cache is valid only until the cache drops it,** which can happen whenever a load
  lands. A painter reads it again each frame. A command kept past a drop holds a closed bitmap and draws
  nothing. Work holding commands across an `await` (a PDF export) takes `holdImageBitmaps()` around itself:
  dropping then still frees the textures and the budget at once, and only the close waits.
- **A failed load stays `'error'`** so a broken `src` does not reload on every frame.

### Bitmaps made at runtime

`bitmapSrc(bitmap)` names an `ImageBitmap` the page made itself, such as a canvas snapshot or a video frame,
as a `src` an image node draws with no load. `isBitmapSrc(src)` recognizes one.

- **The same bitmap always gets the same name,** and textures are keyed on the bitmap, so handing a node the
  same one again changes no data and uploads nothing. New pixels are a new bitmap and a new name.
- **The cache holds it weakly and never drops it for the budget.** Its maker keeps it alive while it is drawn
  and owns closing it. `releaseImage(name)` frees its textures at once and retires the name, which never loads.
- **A name carries a token of the realm that minted it.** A render worker drawing a page's bitmap sends the name
  to its loader like any `src`; `adoptBitmapSrc(src, bitmap)` hands the cache a bitmap for a name another realm
  minted, which the cache then owns and may drop. Adopting a name minted in the same realm, or any other `src`, throws.

## Sprites

Many like marks sampling one bitmap draw as a `SpritesDrawCommand`: one run, packed as `SPRITE_STRIDE` (9)
floats per sprite in a `Float32Array`. The layout and its rules are
[§4.1](01-draw-commands.md#sprites).

- **A run never samples mipmaps,** whatever the renderer's `imageMinification`, since a mipmap would blend each
  cell with its neighbors. Neither does an image command with a `source`.
- **Consecutive image commands on the same bitmap batch together,** so a run of image commands costs one draw;
  the sprites command saves the object per quad, which the source puts past a few thousand sprites.

`frameRect(sheet, index)` turns a frame number into the `source` rect of a uniform `SpriteSheet` grid
([§4.1](01-draw-commands.md#image)). It does not wrap: an animation wraps its own index,
`frameRect(sheet, tick % count)`.

## Shader quads on nodes

Core has no shader node kind. A painter or a render layer returns a `kind: 'shader'` command, whose `program`
is a handle from the module-level `registerProgram` and whose `bounds` are screen-space CSS pixels
([§4.1](01-draw-commands.md#shader-quad)). Nothing is set up on the canvas: each renderer compiles the program
the first time it draws one.

| `uniforms` value | Uploaded as |
|---|---|
| `TextureHandle` (from `registerTexture`) | A sampler. An unregistered handle warns in development and binds none. |
| `Float32Array` or `Float64Array` of 9 or 16 | `mat3` or `mat4`, column-major. Other lengths throw in development. |
| `Int32Array`, `Uint32Array` of 1 to 4 | `int` to `ivec4`, `uint` to `uvec4`. |
| Tuple of 2, 3, or 4 numbers | `vec2`, `vec3`, `vec4`. |
| `number` | `float`. |
| Flat array keyed by an array uniform's bare name | Fills the array from slot 0. Partial elements throw in development. Extra elements are dropped with a development warning at the linked active length on WebGL or the declared length on WebGPU. |
| Any of the above keyed by a member path (`lights[1].pos`, `params.scale`, `ripples[0].weights[2]`) | That member of a struct, or of one element of an array of structs, each value in the member's own type. A final index writes from that slot to the array's end. Both backends answer to the same paths, as GL names an active uniform. An array of multi-member structs cannot be written as a whole under its bare name: that warns in development, naming the per-member form. |

- **A name the program does not declare warns once** per program and name. A uniform the shader never reads is
  removed by the driver and so warns too.
- **The kit's uniforms are set every draw:** `u_bounds`, `u_proj`, `u_view` (the enclosing groups' transform),
  `u_fragOrigin`, `u_screenToLocal`, and `u_worldOrigin`, `u_worldPhase`. `u_worldOrigin` stays 0 until the world point under
  the bounds' corner is 8192 units or more from the origin, where it rebases so `v_worldLocal` keeps float32
  precision. A transform with no inverse sends zeros for both.
- **The enclosing clip applies.** The kit maps group alpha and color matrices for WGSL `fragment()` and GLSL fragment shaders it can wrap. Full WGSL modules and GLSL shaders the kit cannot wrap apply those operations themselves.

## Color matrices

A group's `colorMatrix` is 20 numbers, row-major 4×5, on straight RGBA in 0..1: each output channel is a row's
four weights against `r, g, b, a` plus its bias in column 5 ([§4.1](01-draw-commands.md#group)).

| Name | What it is |
|---|---|
| `IDENTITY_COLOR_MATRIX` | The identity, a `Float32Array`. |
| `composeColorMatrix(outer, inner, out)` | Writes `outer ∘ inner` (inner first) into `out` and returns it. `out` may alias either input. |
| `applyColorMatrix(m, r, g, b, a)` | One straight color through `m`, each channel clamped to 0..1. Group alpha is not part of it. |

- **Nested matrices compose,** outer after inner, and the product applies to paths, text, images, sprites, vertex colors, and shaders whose output the kit maps.
- **The result is clamped per fragment.** A matrix moving a channel out of 0..1 clips there.
- **A bias tints only pixels the group paints.** Under `effects` or `isolate` the matrix runs once on the
  finished surface, after un-premultiplying, and pixels the group left empty stay empty.

## Group effects

A group's `effects` run full-screen passes over the group's own pixels before it is composited back
([§4.1](01-draw-commands.md#group)). The built-ins and `registerEffect` are tabled in
[§4.2](02-the-renderer.md#effects).

| Built-in | Program id | `reach` |
|---|---|---|
| `blur({ radius })` | `weasel:blur`, twice (horizontal, then vertical) | `ceil(abs(radius))` per pass |
| `vignette({ amount, feather = 0.6 })` | `weasel:vignette` | unset: it depends on the buffer's corners |
| `dilate({ radius })` | `weasel:dilate` | `ceil(radius + 1)` |
| `dither(options)` (`@weasel-js/dither`) | `weasel:dither` | 0 on the screen grid, else the dot pitch rounded up |

- **Blur's `radius` is the outermost of nine taps,** in device pixels, not a standard deviation: a large radius
  is a wider blur of the same kernel, not a smoother one.
- **`vignette` darkens all four premultiplied channels,** so it fades toward transparent black over a
  transparent canvas. A `feather` of 0 or less cuts a hard edge.
- **`dilate` takes each channel's maximum** within the radius, as a round pen, clamped to 0..`DILATE_MAX_RADIUS`;
  a radius that is not finite draws as a copy.

**How a group runs them.** The children draw into a pooled offscreen buffer, each pass reads the previous
one's output, and the last is composited back under the group's `transform`, `alpha`, `colorMatrix`, and
`composite`, inside the group's own `clip` and the clip that encloses it. An effect so reads what the children
painted outside the group's `clip`; a clip on a child group hides it.

- **The buffer covers what the group paints grown by `effectsReach`,** within the target it joins grown by as
  much. Content past the edge of the drawing buffer inside that reach is drawn, so a blur near the edge reads
  what lies beyond it. An effect with no `reach` runs over the whole drawing buffer, and so does every group
  running it.
- **Three things are not inherited inside:** the enclosing clip (it applies at the composite, and clip depth
  starts again at 0, so nested clips get a fresh budget of 7), alpha and the color matrix (applied once at the
  composite, so an effect reads unfaded pixels), and the renderer's scissor.
- **Pick ids survive.** In an id frame the buffer carries ids beside color, and an effect claims the pixels it
  spreads into ([§4.1](01-draw-commands.md#pick-ids)).
- **An effect with `screenAnchored`,** such as a Bayer dither, reads where each pixel lies in the buffer, so a
  retained group running one is drawn again on a pan rather than moved.

| Composite predicate | Answers |
|---|---|
| `isOwnComposite(composite)` | Whether it is anything but the ordinary `source-over` blend. `undefined` is not. |
| `leavesUncovered(composite)` | Whether the destination is left as it was where the source is empty, so what it changes lies inside what the group draws. |
| `readsBackdrop(commands)` | Whether any group in `commands`, at any depth, has its own composite and so reads the pixels drawn before it. Kept per array. |

A name that is no `CompositeOp` throws a `RangeError` listing the valid ones.

## Vertex colors

A path can carry one RGBA color per anchor, interpolated by arc length between anchors: `vertexColors` on a
path command for its fill, and `vertexColors` on its stroke for the ribbon. Each is a flat `number[]` of
floats in 0..1, `4 × countPathAnchors(path)` long (a rect path has 4 anchors). Each is multiplied by the
paint's solid color, so white leaves them as given; a gradient or pattern paint contributes only its opacity.

| Where | Fill colors | Stroke colors |
|---|---|---|
| Path command | `vertexColors`, drawn only with a `fill` | `stroke.vertexColors` |
| Node data (`kit:path`, `kit:path-pose`, `kit:derived`) | `data.vertexColors`, dropped when the node's fill resolves to none | `data.stroke.vertexColors` |
| `createPathLayer` | `getVertexColors(node)` | `getStrokeVertexColors(node)` |

- **`createPathLayer` checks the length.** A mismatched array is dropped with a development warning, once per
  node and channel. A valid array with no fill or stroke from the hooks gets a white placeholder fill, or a
  white 1-unit stroke, so the colors draw.
- **An anchor edit carries them.** When an edit adds or removes anchors, the node's fill and stroke
  colors are renumbered with the path, a new anchor taking the blend of the two it came between.
- **An inner- or outer-aligned stroke with vertex colors** is cut by the stencil rather than on the CPU.

**Animated colors.** A `PaintOverrides` (`colorOverrides`, an animator's `ColorOverrideRegistry`) handed to a
canvas reaches a node's painter as `NodePaintCtx.vertexColors(channel, base)`, where `channel` is `'fill'` or
`'stroke'` and `base` the colors the painter would draw. The kit's path painters (`kit:path`,
`kit:path-pose`, `kit:derived`, `kit:shape`) apply it to their first command, outside their paint memo; an
answer whose length does not match the path's anchors is ignored. A node nothing overrides passes through
untouched, and picking never reads overrides. `createPathLayer` takes the same registries. The registries and
their timing are [§8.5](../08-motion/05-animating-a-scene.md).

## Dithering (`dither`)

`@weasel-js/dither` turns pixels into one-bit ink two ways: on the CPU for the pixels an export produces, and as
an effect that shows the dither live on the canvas.

| `DitherMethod` | CPU (`ditherPixels`) | Live (`dither`) |
|---|---|---|
| `'threshold'` | Yes | Yes |
| `'bayer'` | Yes | Yes |
| `'floyd-steinberg'` | Yes | No: throws, error diffusion runs on the CPU only |
| `'atkinson'` | Yes | No: throws |

Gray is Rec. 601 luma, 0–255, taken after compositing over `background`. A pixel is ink when its gray is below
the cutoff: `threshold` itself, or under Bayer `(m + 0.5) × 16 + (threshold − 128)` for the 4×4 matrix entry
`m` at that dot. Atkinson spreads 6/8 of the error. A NaN `threshold` throws a `RangeError` in both.

### On the CPU

`ditherPixels(image, options?)` takes an `RgbaImage` (`{ width, height, data }`, top-down straight RGBA, what
`renderSceneToPixels` returns) and returns a `Uint8Array`, one byte per pixel, 1 for ink.

| `DitherPixelsOptions` | Default | Meaning |
|---|---|---|
| `method` | `'threshold'` | A `DitherMethod`. |
| `threshold` | 128 | Gray below it is ink. |
| `background` | `[255, 255, 255]` | `Rgb` that transparency composites over. |
| `protect` | none | One byte per pixel, nonzero protected: quantized at plain `threshold`, and error diffusion neither enters nor leaves it. |

It throws a `RangeError` for a `data` or `protect` of the wrong length, a size that is not a whole number of
pixels, or an unknown method. A zero-pixel image returns an empty array.

| Helper | Returns |
|---|---|
| `maskToRgba(mask, width, height, colors?)` | The mask as straight RGBA, `Uint8ClampedArray`: `colors.ink` (default opaque black) where set, `colors.blank` (default transparent) elsewhere. |
| `protectMask(rects, width, height)` | A per-pixel protect mask from rects in pixel space, rounded outward to whole pixels and clipped to the image. |
| `protectRects(items, protectedRect, grid)` | Rects in dot space (one unit per dot, from `grid.origin`), the pixel space of an export rendered at the grid's resolution. `protectedRect(item)` answers a document rect, which may be larger than the item (a barcode's quiet zone), or `false` or `null` to leave it to the dither. |

### Live

`dither(options?)` returns `Effect[]` for a group's `effects` or a `LayerGroup`'s.

| `DitherOptions` | Default | Meaning |
|---|---|---|
| `method` | `'threshold'` | `'threshold'` or `'bayer'`. |
| `threshold` | 128 | As above. |
| `background` | white | As above. |
| `ink` | `[0, 0, 0, 255]` | `Rgba` painted for ink. |
| `blank` | `[0, 0, 0, 0]` | `Rgba` painted elsewhere. |
| `grid` | `'screen'` | `'screen'`, one dot per device pixel, or a `DeviceGrid` from `deviceGrid`. |
| `protect` | none | `{ texture, width, height }` in dot space, as `createProtectTexture` returns. Throws on the screen grid. |

`deviceGrid(grid, view, dpr)` places an `OutputGrid` (`{ pitch, origin }` in document units) in device pixels
of the drawing buffer: `pitch × view.scale × dpr` per axis, and the origin measured from the view's top-left.
A flipped axis gives a negative pitch, which keeps dot 0 at the grid's document origin. In a layer group's
effects thunk, `dpr` is `dims.dpr`; in a node's draw it is
`ctx.pixelScale / max(|view.scale.x|, |view.scale.y|)`.

```ts
const layerGroup = {
  id: 'print',
  layers: ['scene'],
  effects: (view, dims) => dither({ method: 'bayer', grid: deviceGrid(grid, view, dims.dpr) }),
};
```

- **A dot at least a device pixel wide** takes the mean of its footprint over at most 4×4 taps and quantizes
  once, so every pixel of the dot agrees. Taps past the buffer read as transparent.
- **The live result matches `ditherPixels` exactly** when a dot is a whole number of device pixels, up to 4, and
  the grid's origin lands on a whole pixel.
- **A dot narrower than a device pixel cannot be shown:** each pixel quantizes alone, on the Bayer cell of its
  own device pixel.
- **Bayer, or any output grid, makes the effect `screenAnchored`.**

`createProtectTexture(mask, width, height)` uploads a dot-space protect mask as a registered texture and
resolves to a `ProtectTexture`: `texture`, `width`, `height`, and `dispose()`, which unregisters the texture and
closes its bitmap. The caller disposes it when the mask changes or the view goes. Inside a protected dot the
live dither uses plain `threshold`.

Keeping marks such as barcode modules on whole dots in the document itself, through core's `quantize` rule
and `OUTPUT_GRID_KEY`, is [§3.12](../03-the-scene/12-changing-a-scene.md#quantizing).

## Read from

`packages/renderer/src/` (`index.ts`, `DrawCommand.ts`, `spriteSheet.ts`, `images/README.md`,
`images/imageCache.ts`, `images/imageLoader.ts`, `images/imageReads.ts`, `images/bitmapHolds.ts`,
`images/bitmapNames.ts`, `cache/GLImageCache.ts`, `rendererTypes.ts`, `draw/image.ts`, `draw/customShader.ts`,
`draw/vertexColors.ts`, `draw/pathPaint.ts`, `draw/groupEffects.ts`, `draw/effects.ts`, `effects/types.ts`,
`effects/builtins.ts`, `effects/composite.ts`, `effects/compositeOp.ts`, `effects/effectPrelude.ts`,
`effects/EffectTargets.ts`, `state/colorMatrix.ts`, `patterns/commandPaint.ts`), `packages/renderer/package.json`;
`packages/core/src/` (`canvas/nodeShapes/imagePainter.ts`, `canvas/nodeShapes/nodePaint.ts`,
`canvas/nodeShapes/pathPainter.ts`, `canvas/nodeShapes/pathPosePainter.ts`, `canvas/nodeShapes/derivedPainter.ts`,
`canvas/shapeTrait/nodeShapeTypes.ts`, `canvas/nodeDraw/paintOverrides.ts`, `canvas/frame/useLateContentRedraw.ts`, `canvas/headless/warmRender.ts`,
`domains/paths/pathLayer.ts`, `domains/paths/anchorData.ts`, `barrel/canvas.ts`, `barrel/renderer.ts`,
`import-shims/renderer.ts`); `packages/geom/src/outputGrid.ts`, `packages/geom/src/paths/anchors.ts`,
`packages/geom/src/paths/anchorValues.ts`; and `packages/dither/` (`README.md`, `package.json`, `src/index.ts`,
`src/types.ts`, `src/ditherPixels.ts`, `src/diffuse.ts`, `src/gray.ts`, `src/maskToRgba.ts`,
`src/protectMask.ts`, `src/protectRects.ts`, `src/shared.ts`, `src/gpu/dither.ts`, `src/gpu/deviceGrid.ts`,
`src/gpu/frag.ts`, `src/gpu/createProtectTexture.ts`) (2026-12-12).

Not yet covered here, and still to be read from the source: how a render worker asks its page for SVG and
`bitmapSrc` images (`canvas/renderWorker/wire/workerImages.ts`, §4.3), the render diagnostics that report a missing
image or shader program (`canvas/headless/renderDiagnostics.ts`, §4.10), and the WGSL sources of the built-in effects
and the dither (`gpu/webgpu/wgsl/effects.ts`, `DITHER_WGSL`).
