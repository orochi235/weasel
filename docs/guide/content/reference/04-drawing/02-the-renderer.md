---
packages: [renderer, core]
---

# 4.2 The renderer

The **renderer** turns a list of [draw commands](01-draw-commands.md) into pixels. It is one class,
`WeaselRenderer`, over WebGL 2 or WebGPU, and the module-level registries it draws from: shader programs,
textures, effects, and paint draw kinds. It knows nothing about a scene and has no React in it. Everything
here comes from `@weasel-js/renderer` unless a subpath is named: `@weasel-js/renderer/mesh` (the mesh
gradient), `@weasel-js/renderer/patterns-builtin` (the named tiles), and `@weasel-js/renderer/testing/glRecorder`
and `@weasel-js/renderer/testing/vertexUploads` (test doubles). `@weasel-js/renderer/test-seams` holds reset
functions for other packages' tests and is not consumer surface. The only React on this page is core's
`CanvasBackendProvider`.

The command types, `commandPaint`, and culling are [§4.1](01-draw-commands.md). Paint kinds as values are
[§2.2](../02-foundations/02-paint-and-stroke.md#paint-kinds); this page covers how the renderer draws them.
`<SceneCanvas>` and every canvas prop but `backend` are [§4.3](03-canvases.md), and when a
frame draws is [§4.4](04-the-paint-loop.md). How nodes use programs, textures, effects, and
images is [§4.9](09-images-shaders-and-effects-on-nodes.md). Rendering a scene without a
canvas, headless included, is [§4.10](10-rendering-off-screen.md). Retained groups as a caching strategy, and
baked tiles, are [§4.12](12-large-scenes.md).

## Global and per-renderer state

| Held | Where | Lifetime |
|---|---|---|
| Program sources (`registerProgram`, `registerEffect`) | Module-level `programSourceRegistry` | The module's, unless registered through `programSourceRegistry.register`, which returns a release. |
| Textures (`registerTexture`) | Module-level `textureRegistry` | Until `unregisterTexture`. |
| Paint draw kinds | Module-level `paintDrawKindRegistry` | Until the disposer `registerPaintDrawKind` returned runs. |
| Compiled programs | Each renderer | Compiled on the first frame that draws with each, or by `renderer.registerProgram(handle)` or `renderer.registerPaintKindPrograms(kind)`. |
| Uploaded textures, image textures, path meshes, gradient ramps, mesh bakes | Each renderer | Until evicted, the renderer is disposed, or its context is lost. |
| Retained surfaces, effect buffers, baked tiles | Each renderer | Freed by `dispose` and by a context loss. |
| The WebGL device over one `WebGL2RenderingContext` | Shared by every renderer on that context, counted | Each renderer's `dispose` releases its share; the context itself is never touched. |
| The WebGPU device | The page's one, from `requestRendererDevice` | Until it is lost. |

So registering is done once, anywhere, before or after renderers exist; a renderer picks up a new source on
its next frame.

## `WeaselRenderer`

```ts
const renderer = new WeaselRenderer({ canvas, width: 800, height: 600, dpr: devicePixelRatio });
renderer.render(commands);
```

### `WeaselRendererOptions`

Supply at least one of `gpu`, `gl`, or `canvas`.

| Option | Type | Default | Meaning |
|---|---|---|---|
| `gpu` | `WebGPUSurface` | none | Build on WebGPU: `{ device, canvas, context?, antialias? }`. Wins over `gl` and `canvas`. `antialias` (default `true`) draws the canvas 4× multisampled. |
| `gl` | `WebGL2RenderingContext` | none | A context to draw with. It must have a stencil buffer. |
| `canvas` | `HTMLCanvasElement | OffscreenCanvas` | none | Open a WebGL 2 context on it when `gl` is absent, with `RENDERER_CONTEXT_ATTRIBUTES` (`stencil: true`, `preserveDrawingBuffer: true`). With `gl` too, it must be that context's own canvas. |
| `width`, `height` | `number` | required | Drawing size in CSS pixels. |
| `dpr` | `number` | required | Device pixels per CSS pixel. |
| `imageMinification` | `ImageMinification` | `'auto'` | `'auto'` builds an image's mipmaps the first time a frame draws the whole of it at half size or smaller; `'mipmap'` at upload; `'linear'` never. A draw with `source`, and a sprites run, never sample mipmaps. |
| `flattenTolerance` | `FlattenTolerance` | `{ px: DEFAULT_FLATTEN_TOLERANCE_PX }` (0.5) | How far a flattened curve may stray: a number in the path's own units, or `{ px }` in device pixels, which follows each path's transform. |
| `retainBudget` | `number` | `DEFAULT_RETAIN_BUDGET` (384 MiB) | Bytes retained groups may hold between frames, 4 a device pixel. A group that would pass it is drawn straight through. 0 retains nothing. |
| `bakeBudget` | `number` | 16 | Dynamic glyphs baked synchronously per render. The headless path passes `Infinity`. |
| `textOutlineMinScreenSize` | `number` | `OUTLINE_MIN_SCREEN_PX` (48) | On-screen glyph size in CSS pixels at or above which a face registered with outlines draws from them instead of a distance field. `Infinity` promotes nothing by size; 0 uses outlines wherever they exist. |

The renderer sets the canvas's drawing buffer to `width × dpr` by `height × dpr` and never its CSS size.

**The constructor throws** when it is given neither `gl` nor `canvas`, when `canvas` is not `gl`'s own canvas,
when WebGL 2 is unavailable, when the context has no stencil buffer (clips and even-odd fills need one), and
when a WebGPU canvas will not open a `'webgpu'` context.

### Methods

| Member | Does |
|---|---|
| `render(commands, viewMatrix?, opts?)` | Draws one frame. `viewMatrix` is the frame's world→screen transform: pass it whenever the frame has a view. Without it `units: 'world'` paint is measured in screen space, and a retained group holding such paint is drawn again through a pan. `RenderOptions` is `{ spans?, screen? }`: `spans` are `RenderSpan`s (`{ id, start, end }`, top-level command indexes, in order, not overlapping) accounted separately; `screen` names the frame's screen space ([§4.1](01-draw-commands.md#coordinate-spaces)). |
| `lastFrameStats()` | `RenderStats` of the last `render`: `drawCalls`, `ms` (CPU time issuing them; GPU time is not measured), `spans` (`RenderSpanStats`: `id`, `drawCalls`, `ms`), and `retained`. |
| `renderIds(commands, viewMatrix?, opts?)` | See [Reading ids](#reading-ids). |
| `renderIdsAsync(commands, viewMatrix?, opts?)` | The same, as a promise. |
| `readPixels(rect)` | `Promise<Uint8Array>`: the canvas's pixels in `rect` as the last frame left them, RGBA, premultiplied, rows top-down. |
| `readPixelsSync(rect)` | The same at once. Throws on WebGPU. |
| `registerProgram(handle)` | Starts compiling a registered program before its first draw. Missing registrations or source for the backend throw immediately. GLSL compilation failures throw `ShaderCompileError`; WGSL compilation failures are logged asynchronously. |
| `registerProgramAsync(handle)` | `registerProgram`, resolving once the program has compiled and rejecting with its `ShaderCompileError` on either backend. On WebGPU a replacement of a program already drawn also waits for the GPU's answer on every pipeline the old one draws with; a first registration resolves on the shader module alone. |
| `registerPaintKindPrograms(kind)` | Compiles the programs a registered paint kind draws with, its own and those it lists, before its first draw. Resolves once they have compiled, and rejects with a failed compile or for a kind that is not registered. |
| `programsReady()` | Whether every program started compiling has finished, asked without waiting. A frame drawn sooner waits for the compile on WebGL only; on WebGPU a draw whose pipeline the GPU then refuses is missing from the frame. Await `registerProgramAsync` to know a program draws. |
| `setTarget(target)`, `getTarget()` | Confine the renderer to a rect of a buffer it shares, from the next `render`. `null` removes the offset and the scissor: the renderer draws at its configured size from the buffer's bottom-left, and its clear covers the whole buffer. Only `resize` changes the size. On WebGPU the renderer still presents the whole canvas, replacing anything else on it. |
| `resize({ width, height, dpr })` | New drawing size; resizes the canvas's buffer. |
| `setFlattenTolerance(t)`, `setRetainBudget(bytes)` | Change the option; `undefined` restores the default. |
| `setImageMinification(mode)` | The same, and frees every image texture, each re-uploading when next drawn. |
| `backend` | `RendererBackend`: `'webgl2'` or `'webgpu'`. |
| `isContextLost()` | See [Context loss](#context-loss). |
| `tiles` | `RendererTiles`: baking `TileDrawCommand` tiles. §4.12. |
| `dispose()` | Frees every GPU resource the renderer made and detaches its listeners. Idempotent. A WebGL context is left alone; a WebGPU canvas context, even one passed in `gpu.context`, is unconfigured and must be configured again before other use (a new renderer does that itself). |

- **`readPixels` takes device pixels.** `rect` must be whole numbers inside the canvas; anything else throws a
  `RangeError`.
- **On a WebGL context you made without `preserveDrawingBuffer: true`, read before the browser presents the
  frame.** A later read can answer transparent black. Core's `CANVAS_CONTEXT_ATTRIBUTES` has the settings to
  open one with, and a context the renderer opens itself preserves its buffer.
- **`RenderTarget`** is `{ origin, clear? }`. `origin` is the top-left in CSS pixels from the buffer's top-left;
  the size is the renderer's own. `clear` (default `true`) clears color and stencil inside the rect first. Pass
  `false` only when the caller clears the whole buffer for every renderer sharing it: a frame that clears
  neither inherits a neighbor's stencil bits, and even-odd fills fill their holes.
- **`RetainedStats`** counts the frame's retained groups `composited` from kept pixels, `redrawn`, and
  `declined` (drawn straight through), and the `bytes` held once the frame ended. What `retain` does is
  [§4.1](01-draw-commands.md#retained-groups).
- **A disposed renderer ignores** `render`, `registerProgram`, and `setImageMinification`, and its id frames are
  empty.

### `warmPrograms`

`warmPrograms()` starts compiling, on a WebGL 2 context of its own, the programs a first frame of shapes and
text draws with, so a renderer made soon after finds them compiled or compiling. It runs once per page; later
calls do nothing, as does a call without WebGL 2 or `KHR_parallel_shader_compile`. The context is let go when
every program has finished. Core's canvases call it when they first render, unless their backend is
`'webgpu'`.

## Backends

`RendererBackend` is `'webgl2' | 'webgpu'`. There is no 2D-canvas backend.

| | WebGL 2 | WebGPU |
|---|---|---|
| Built from | `gl` or `canvas` | `gpu: { device, canvas }` |
| Shader language | GLSL ES 3.0 | WGSL |
| A program with no source in this language | Draws nothing; the console says so once. | The same. |
| `renderIds`, `readPixelsSync` | Work. | Throw; use `renderIdsAsync` and `readPixels`. |
| Context loss | Restored when the browser restores the context. | A lost device does not come back. |
| Canvas format | The context's | `rgba8unorm`, premultiplied alpha |

`requestRendererDevice()` resolves to the page's one `GPUDevice`, requested on the first call and shared by
every later one, or `null` where WebGPU is unavailable. A failed request warns and resolves `null`. A lost
device, a failed request, and an answer of no adapter are forgotten, so the next call asks again. The device is
requested with the adapter's own `maxTextureDimension2D`, not WebGPU's default of 8192.

### A canvas's backend

Core's canvases take a `backend` prop of type `CanvasBackend`: `'webgl2'`, `'webgpu'`, or `'auto'`. It is read
once, when the canvas builds its first renderer. Unset, it is the nearest `CanvasBackendProvider`'s value, else
`'webgl2'`.

- **`'auto'`** paints with WebGPU where a device is available and every program registered so far has WGSL,
  and with WebGL 2 otherwise.
- **`'webgpu'` where there is no device paints nothing.**
- **A tile of a shared canvas always paints with WebGL 2.** A WebGPU renderer presents its whole buffer, which
  would erase the others, so a canvas already painting with WebGPU paints no tile.

`canvasPaintsWith(canvas)` answers which backend a canvas chose, or `undefined` before its first renderer.

## Batching

Neighboring commands that can share a draw call are drawn as one. A **run** is the vertices staged for one
draw; something that cannot join it closes it, and the run is drawn then.

- **Every built-in paint kind joins a run**: solid fills, gradients, patterns, image quads, sprites, and text
  below the outline tier, interleaved. Each vertex carries its own color, its texture slot, and its paint mode.
- **Transforms do not break a run.** The transform is applied to the vertices on the CPU.
- **A run holds 16 texture slots.** Slot 0 is a white texel every solid samples, and the gradient ramp atlas, when
  a run uses it, holds the last. A texture past that starts a new run. The same bitmap at two `sampling`s in one
  run takes two flushes.
- **A run holds 8 color-matrix and alpha pairs**; a vertex names its own.
- **A clip the batch can carry does not break the run.** A rect clip that stays axis-aligned is cut on the CPU. A
  convex clip of at most 8 straight edges is tested per fragment when drawing to a canvas with one sample a pixel, and
  cut on the CPU on every other target: a multisampled canvas, a retained surface, or an effect's buffer. Any other
  clip is drawn into the stencil, and what is inside it cannot share a draw with what is outside. So is a convex clip
  nested past what a run holds: 8 edges tested per fragment, or 16 cut on the CPU, over all the clips it is inside.
- **These draw alone:** an even-odd fill too costly to resolve (it draws through the stencil itself), a mesh of more than 96 vertices with
  no run open or 1024 with one open, a shader quad, a registered paint kind, a text layer, and a group drawing
  into a buffer of its own (effects, `isolate`, a `composite`, `retain`).
- **A run is drawn at most 32768 vertices at a time**; a longer one is drawn in pieces, in order.
- **In an id frame, a run closes wherever the `pickId` changes.**

A run's draw call counts toward the span that closed it.

## Reading ids

`renderIds(commands, viewMatrix?, opts?)` draws `commands` as `render` would, into a buffer of the
renderer's own, and returns which `GroupDrawCommand.pickId` each device pixel carries (§4.1's
[Pick ids](01-draw-commands.md#pick-ids)). The canvas, `lastFrameStats`, and retained surfaces are left as
they were; a retained group is drawn straight through. It is a second frame because the canvas is
multisampled, which would average an id at every edge.

| `RenderIdsOptions` | Default | Meaning |
|---|---|---|
| `rect` | the whole drawing | The part to read, in CSS pixels, covering every device pixel it touches. Only commands that can reach it are drawn, so a small rect is a cheap frame. |
| `minAlpha` | `1 / 255` | The least alpha, 0 to 1, a fragment claims its pixel with. For opaque paint at full group opacity, 0.5 approximates pixel-center coverage. Paint and group opacity also affect fragment alpha. Outside 0..1 throws a `RangeError`. |
| `exclude` | none | Groups whose `pickId` is in this set are left out, children and all. |
| `drawnPrograms` | `false` | Draw with the shader programs the last `render` drew with, not a source re-registered since. Reading the ids of the frame on screen wants it; core's canvas reads set it. |
| `screen` | | As `RenderOptions.screen`. |

The `IdBuffer` it returns is `{ x, y, width, height, data }`: its top-left in device pixels from the drawing's
top-left, and a `Uint32Array` of top-down rows, 0 where nothing carrying an id painted. It is empty where the
context is lost or the renderer disposed.

`renderIdsAsync` returns the same as a promise, on both backends; `renderIds` throws on WebGPU.
`idMask(buffer, include)` returns one byte per pixel, 1 where `include` (a set, or a predicate) takes the id.

## Shader programs

| Function | Does |
|---|---|
| `registerProgram(id, source, options?)` | Registers a program's source and returns its `ShaderProgramHandle`, `{ id }`. Nothing compiles here. |
| `programSourceRegistry` | The registry itself. Its `register` returns a release, which `registerProgram` does not. |
| `getProgramSource(id)` | The source registered under `id`, or `null`. A paint kind's programs are its own, and are not found here. |

`ProgramSource` is `{ glsl?: ShaderSource; wgsl?: ShaderSource }` with at least one present, and
`ShaderSource` is `{ vert?, frag }`. Leaving out `vert` uses the kit's vertex shader, which is the
recommended form. A source with neither language throws.

- **Output is premultiplied**: `vec4(rgb * a, a)`. The renderer blends `ONE, ONE_MINUS_SRC_ALPHA`.
- **The kit's GLSL vertex shader provides** the varyings `v_uv`, `v_screen`, `v_world`, and `v_worldLocal`, and
  sets the uniforms listed in [Shader quad](01-draw-commands.md#shader-quad). Far from the origin `v_world` is
  as coarse as a float32 that size; `v_worldLocal` is measured from `u_worldOrigin`, near the bounds. A periodic shader sets the command’s
  `worldPeriod` and adds `u_worldPhase` to `v_worldLocal`. The local coordinate
  stays exact.
- **`gl_FragCoord` counts from whatever buffer the draw lands in**: a renderer confined to part of a canvas,
  a group's effects, and a retained surface each move it. Declare `uniform vec2 u_fragOrigin;` and read
  `gl_FragCoord.xy - u_fragOrigin`, the device pixel from the bottom-left of the renderer's own buffer. A
  retained group holding a program that reads device-pixel components of `gl_FragCoord` without directly subtracting the origin from each read is drawn straight through.
- **Uniform values** are `ShaderUniform`s ([§4.1](01-draw-commands.md#shader-quad)).

### Re-registering

- **The same source under the same id is no change.**
- **Different source throws `ExtensionConflictError`** unless `options.replace` is set, as hot reload sets it.
  Every renderer that compiled the old source recompiles on its next frame. If the new source fails, the
  renderer logs it once and keeps drawing the old one; on WebGPU, which reports a WGSL failure only after the
  frame, the program logs once and draws nothing from then on.
- **A released source** is dropped by every renderer on its next frame.

### Compile failures

A program compiles in each renderer the first time it is drawn. A failure is logged once and that command draws
nothing; a program asked for with no source registered warns and draws nothing. `renderer.registerProgram`
compiles ahead and throws instead, as `renderer.registerPaintKindPrograms` does for a paint kind's programs. `ShaderCompileError` carries `stage` (`'vertex'`, `'fragment'`, or
`'link'`) and the driver's `log`.

### Writing WGSL

A WGSL program supplies plain functions; the kit's prelude declares the types and the entry points that call
them. A `frag` containing a whole module with both `@vertex` and `@fragment` entry points is
compiled as is and takes no `vert`: passing one with it is an error, and the program does not compile. Other
sources must provide `fn fragment`.

| Program | Supplies | Reads |
|---|---|---|
| Shader (`registerProgram`) | `fn fragment(in: Varyings) -> vec4f`; optional `fn vertex(v: KitVertex) -> Varyings` | `in.position`, `uv`, `screen`, `world`, `worldLocal`; `kit.proj`, `bounds`, `view`, `screenToLocal`, `worldOrigin`, `fragOrigin` |
| Effect (`registerEffect`) | `fn effect(in: EffectVaryings) -> vec4f` | `in.position`, `uv`; `source` and `source_sampler`; `kit.resolution`, `texel`, `windowOrigin` |
| Paint kind (`programs` of a `PaintDrawKind`) | `fn fragment(in: PaintVaryings) -> vec4f`; optional `fn vertex(v: PaintVertex) -> PaintVaryings` | `in.position`, `screen`, `world`; `kit.proj`, `model`, `worldInv`, `origin` |

- The program's own uniforms are one struct at `@group(1) @binding(0)`, keyed by member name with the same
  values a GLSL program takes. A texture is a group-1 `texture_2d<f32>` named `x` beside a `sampler` named
  `x_sampler`.
- Every WGSL coordinate has a top-left origin, `fragOrigin` and an effect's `uv` included; GLSL keeps
  bottom-left.

## Textures

| Function | Does |
|---|---|
| `registerTexture(image)` | Registers an `HTMLImageElement` (fully loaded) or an `ImageBitmap` (premultiplied or straight) and returns a `TextureHandle`, `{ id }`. |
| `unregisterTexture(handle)` | Drops it; returns whether it was registered. A paint still using the handle draws nothing; a custom shader or an effect still runs, sampling transparent black. Both warn in development. A pattern tile's texture is rebuilt on its next lookup instead. |
| `getTexture(id)` | The `TextureEntry` (`{ source, size? }`), or `null`. |
| `textureRegistry` | The registry's `Reflection`. |

- **Each renderer uploads a texture lazily**, at its first draw, and holds it premultiplied whatever its source,
  so a shader sampling one reads `vec4(rgb * a, a)`.
- **Unregistering frees every renderer's copy at the top of its next frame.** A command still holding the
  handle draws nothing and warns, unless the id's owner rebuilds it, as a pattern's does. The image is the
  caller's to release.
- **A `TextureHandle` lives for the session.** A paint holding one cannot be saved ([§2.2](../02-foundations/02-paint-and-stroke.md#patterns)).

## Effects

An **effect** is a full-screen pass over a group's own pixels, named in `GroupDrawCommand.effects`
([§4.1](01-draw-commands.md#group)).

| `Effect` field | Meaning |
|---|---|
| `program` | The handle `registerEffect` returned. |
| `uniforms` | The effect's own; the kit's must not be passed. |
| `reach` | How far, in device pixels, the pass can carry a pixel, such as a blur's radius. Unset means bounded only by the buffer, and so is every group running it. |
| `screenAnchored` | The result depends on where in the buffer each pixel lies (it reads `u_windowOrigin`), so a retained group running it is redrawn on a pan rather than moved. |

`registerEffect(id, source, options?)` registers a fragment shader as an effect and returns its handle.
`EffectProgramSource` is `{ glsl?: string; wgsl?: string }`, at least one present; the kit supplies each vertex
stage. A source with neither throws. Do not register an effect through `registerProgram`: the custom-shader
vertex shader samples the source upside down.

- **The GLSL fragment shader reads** `v_uv` and `u_source`, and may declare `u_resolution`, `u_texel`, and
  `u_windowOrigin` (`EFFECT_KIT_UNIFORMS`). `u_source` is premultiplied, and so must the output be.
  `EFFECT_VERT_SRC` is the kit's vertex stage.
- **`effectsReach(effects)`** sums `reach`, and is `Infinity` when any pass leaves it unset.

| Built-in | Passes | Parameters |
|---|---|---|
| `blur({ radius })` | Two, horizontal then vertical | `radius` in device pixels, the outermost of nine taps; 0 is a copy; not finite draws as 0. |
| `vignette({ amount, feather? })` | One | `amount` 0..1, how dark the corners get; `feather` (default 0.6) how much of the radius the falloff takes. |
| `dilate({ radius })` | One | Grows what the group drew by `radius` device pixels, channel by channel, as a round pen. At most `DILATE_MAX_RADIUS` (32). |

Each returns `Effect[]`, so a group spreads them: `effects: [...blur({ radius: 4 }), ...vignette({ amount: 0.6 })]`.

## Paint draw kinds

A paint kind beyond the built-ins is drawn through its **draw half**, a `PaintDrawKind`. Solids, patterns, and
the three gradients are branches inside the renderer and never come through here. `@weasel-js/paint-kinds`'s
`registerPaintKind` registers the draw half for you ([§2.2](../02-foundations/02-paint-and-stroke.md#registering-and-reading));
these are the renderer's own functions.

| `PaintDrawKind` slot | Meaning |
|---|---|
| `id` | The `kind` a paint carries. |
| `bind(ctx, fill)` | Returns `PaintBinding`, `{ program, uniforms? }`, or `null` to decline. `program` is one the kind declares in `programs` or `registeredPrograms`. The renderer sends `u_proj`, `u_model`, and `u_origin` itself. |
| `toLocalUnits(fill, box)`, `toBoundsUnits(fill, box)` | Bounds frame to the frame the node is painted in, and back. Both or neither: `PaintUnitConversions` refuses one alone. |
| `programs` | Shader programs `bind` names, by id. They belong to this registration. |
| `registeredPrograms` | Ids of programs registered on their own with `registerProgram` that `bind` may also name. A binding naming a program in neither slot draws nothing, and development warns once. |
| `screenAnchored` | The fragment reads its screen position, so a retained group painting with it is redrawn on a pan. |

- **Output is premultiplied.** A program declaring `u_colorMatrix` (mat4) and `u_colorBias` (vec4) is handed
  the group's color matrix to apply to its straight color; one declaring neither draws unmapped, and
  development warns once.
- **A vertex stage may only add varyings.** GLSL or WGSL, it places each vertex where the kit's does,
  `u_proj * u_model * (a_position - u_origin)`: culling, stencils, retained surfaces, and picking all read the
  path. Geometry that moves belongs in the path, or in a `shader` command with its own vertex stage, which is
  never culled.
- **Paint from `v_world` through `spaceInverse`**, never from `a_position`: text below the outline tier paints
  a quad over its glyphs' box and masks it.
- **A declared program is the kind's own.** Another kind, an override of this one, and `registerProgram` may
  each hold other source under the same id. `bind`'s name is looked up in `programs`, then in
  `registeredPrograms`. `getProgramSource`, `<Canvas shaders>`, and a `shader` command never reach it;
  `renderer.registerPaintKindPrograms(kind)` compiles a kind's programs ahead of its first draw.
- **A registered kind never joins a batched run.**

`PaintBindContext` is what `bind` receives:

| Member | Meaning |
|---|---|
| `alpha` | The inherited group alpha, to multiply into the paint's own. |
| `spaceInverse(units, about?)` | `u_worldInv`: the inverse of the paint-space-to-geometry transform, measured from `about` so a paint far from the origin stays exact. `null` where an axis is flattened; then return `null`. |
| `spaceToDevice(units)` | Paint space to device pixels of the target, for sizing a bake. |
| `maxTextureSize` | The context's `MAX_TEXTURE_SIZE`. |
| `resources` | The `PaintResources` lifetime: one renderer on one live context. Key a texture cache on it and free in `resources.onRelease(release)`, which runs on dispose and on context restore. |
| `ramp(ramp)` | Writes a `ColorRamp`, which a gradient paint is, to the frame's shared ramp atlas and returns `{ texture, row }`. Read it with `rampColor(atlas, row, t)` of `RAMP_COLOR_GLSL`, or `rampColor(atlas, atlas_sampler, row, t)` of `RAMP_COLOR_WGSL`; it answers premultiplied color and takes no derivative. Pass `row` as it is, in a uniform or a flat varying. Not every row is a strip of color, so do not sample it yourself. Its `interpolate`, `hue`, and each stop's `ease` are in it. Throws naming a color it cannot read. |
| `createTexture(width, height, pixels)`, `deleteTexture(texture)` | A premultiplied RGBA8 `PaintTexture`, bilinear and clamped, alive until deleted. |

| Function | Does |
|---|---|
| `registerPaintDrawKind(entry, options?)` | Registers the draw half with its programs; returns a disposer. Re-registering an id overrides; disposing uncovers what it displaced, which draws with its own programs again. `fallback` marks an engine default. |
| `registerPaintDrawKindLoader(id, load, options?)` | Declares a kind loaded the first time it is looked up. Until it lands, its paints draw nothing. A second loader for an id overrides the first. |
| `warmPaintKinds(kinds?)` | Loads kinds ahead of the first frame; all loadable ones without a list. Rejects on a failed load or an id neither registered nor loadable. |
| `getPaintDrawKind(kind)` | The draw half, or `undefined`; `undefined` reads as `'solid'`. A miss on a kind with a loader starts the load. |
| `isPaintKindKnown(id)` | Registered, or declared with a loader. |
| `paintDrawKindRegistry` | The registry's `Reflection`. |

### The mesh gradient (`renderer/mesh`)

The `mesh-gradient` kind is curved quadrilateral patches with a color at each corner, Coons or tensor-product
(PDF's shading types 6 and 7). It uses only the public slots above. `meshDrawKind` is its draw half;
`@weasel-js/paint-kinds/mesh` registers it, and importing `@weasel-js/core/mesh` does so too.

- **`MeshGradientPaint`** is `{ kind: 'mesh-gradient', patches, units?, interpolate?, opacity? }`. A `MeshPatch`
  is `{ points, colors }`: twelve boundary points walking corner 0, its edge's two controls, corner 1, and so on,
  or sixteen with the tensor interior points; `colors` are the corners in the same order. `points` is typed as
  exactly one of those two tuples (`MeshPatchPoints`: `CoonsPatchPoints` or `TensorPatchPoints`), and
  `patchPoints(list)` turns a built or mapped list into one, throwing a `RangeError` on any other count.
- **A mesh paint must not change once drawn.** The renderer keys its bake on the paint object.
- **It is baked, not evaluated per fragment.** Each renderer rasterizes the patches into a texture sized from the
  device pixels the paint covers, the next power of two clamped to `MESH_BAKE_MIN` (32) and `MESH_BAKE_MAX`
  (2048) and to the context. Each renderer keeps at most 64 MiB or 256 bakes.

| Export | Does |
|---|---|
| `MESH_GRADIENT_KIND`, `isMeshGradientPaint(fill)` | The kind id, and a narrowing test. |
| `seedMeshPatch(color)` | A one-patch mesh over the unit box, its corners four shifts of `color`. |
| `meshFromStops(ramp)`, `meshStops(mesh)` | A `ColorRamp` as a horizontal mesh, and a mesh's stops. A mesh blends evenly and the shorter way around, whatever the ramp's `hue` and `ease` say. |
| `meshGradientXml(id, mesh)` | The `<defs>` entry, in weasel's own namespace. |
| `evalPatch(patch, u, v)`, `cornerWeights(u, v)`, `patchCorner(patch, i)`, `patchBounds(patch, steps = 8)` | Patch geometry. `patchBounds` throws a `RangeError` unless `steps` is a positive whole number. |
| `isTensorPatch(patch)`, `isValidPatch(value)` | Type guards: exactly sixteen points; twelve or sixteen finite points and four colors, for any value, so a document's patch narrows through it. |
| `bakeMesh(patches, space = 'rgb', size = MESH_BAKE_SIZE)`, `meshBounds(patches)`, `meshBakeSize(devicePx, maxTextureSize)` | The CPU bake (`BakedMesh`: `{ pixels, size, box }`), its box, and the size rule. A patch with no area is left out of the first two, and a fractional `size` rounds up. `MESH_BAKE_SIZE` is 256. |
| `meshHandles(mesh)`, `moveMeshHandle(mesh, handle, to)`, `meshHandlePoints(mesh, handle)`, `meshGuides(mesh)` | Editing: one `MeshHandle` per shared point, moved as one so a seam does not tear; a corner carries its controls. `moveMeshHandle` returns a new paint, and `meshHandlePoints` lists the points it writes. |

## Patterns

| Function | Does |
|---|---|
| `createTilePattern({ size, draw })` | Draws one square tile through `draw(ctx2d, size)` on an `OffscreenCanvas`, registers it with `registerTexture`, and returns the handle for a `{ kind: 'texture', texture }` paint. `size` rounds to whole pixels, at most 2048. `null` where no `OffscreenCanvas` 2D context can be had. |
| `resolvePatternSpec(spec)` | The texture for a `TilePatternSpec`, memoized on the fields that decide how it draws, so equal specs share one texture. The 256 most recently used stay rasterized; an evicted tile's handle still draws, rebuilt from its id. `null` where the tile can never rasterize (an unknown kind, no whole pixel, no `OffscreenCanvas`); a tile refused for now, with no 2D context to be had yet, still gives its handle, which draws nothing until a later try rasterizes it. |

A tile is rasterized once and resampled when zoomed; it does not rebuild for another pixel ratio.

`@weasel-js/renderer/patterns-builtin` has `hatch`, `crosshatch`, `dots`, and `chunks`, each taking its params
with a required `color` and returning a `TextureHandle`, and `tileGeometry`, `tileSize`, and `drawTileShapes`
for drawing a spec's tile yourself. Prefer the tile paint kinds (`{ kind: 'hatch', color }`): they serialize,
and a handle does not.

## Context loss

On WebGL 2 the renderer listens on the context's canvas for `webglcontextlost`, prevents its default so the
context can return, and rebuilds on `webglcontextrestored`. A context already lost when the renderer is built
counts as lost from the start.

| While lost | On restore |
|---|---|
| `isContextLost()` is `true`. `render` draws nothing and `renderIds` returns an empty buffer. The image cache stops answering for the lost context, so it pins no images. | Built-in programs, the mesh, texture, image, and gradient caches, and the batch are made again; textures re-upload when next drawn. |
| | Each compiled custom program is compiled again from the registry. A re-registered source that fails falls back to the one it was drawing; a program whose source is gone is dropped; one that failed before the loss is tried again. |
| | Paint kinds' `PaintResources` are released and a new lifetime opens. |
| | Effect buffers, retained surfaces, and baked tiles are freed, not rebuilt. `tiles.generation` moves, and a lost tile draws nothing. |

The module-level registries (program sources, textures, paint kinds, fonts) are untouched by a loss.

On WebGPU, `isContextLost()` asks the device. A lost device does not come back: the renderer draws nothing until
it is rebuilt on a new one, which `requestRendererDevice` then asks for.

## Testing a renderer

`@weasel-js/renderer/testing/glRecorder` is a WebGL 2 stand-in that records calls. It sees the call sequence,
never a pixel, and reports every compile and link as successful.

| Export | Does |
|---|---|
| `createGLRecorder(options?)` | A `GLRecorder`: `{ gl, calls, reset() }`. Each `GLCall` is `{ name, args, result }`, oldest first, typed arrays copied as recorded. |
| `GLRecorderOptions` | `drawingBufferWidth` (800), `drawingBufferHeight` (600), `contextAttributes` (`{ stencil: true }`). |
| `glProgramHandle`, `glUniformLocation` | The GL program and uniform locations behind a renderer program, to match against recorded calls. |
| `recordedPaintTextures(gl)` | A paint kind's `createTexture` and `deleteTexture` over a recorded context, to drive `bind` without a renderer. |

`@weasel-js/renderer/testing/vertexUploads` reads vertex geometry back out of a recorder.
`createUploadTracker(recorder)` returns an `UploadTracker` whose `uploads()` lists each `VertexUpload`
(`{ stride, data }`, `stride` in floats) since the last `reset`. Keep one tracker across frames: it remembers
each buffer's stride, which a ring slot records only once. It throws for a buffer written with no
`vertexAttribPointer` ever recorded.

## Read from

`packages/renderer/src/` (`index.ts`, `WeaselRenderer.ts`, `rendererTypes.ts`, `rendererParts.ts`,
`contextLoss.ts`, `contextResources.ts`, `readPixels.ts`, `warmPrograms.ts`, `paintKinds.ts`,
`paintKindTypes.ts`, `drawBatch.ts`, `batchStage.ts`, `batchClip.ts`, `batchHull.ts`, `drawStream.ts`,
`draw.ts`, `draw/batch.ts`, `draw/batchRun.ts`, `draw/flushBatch.ts`, `draw/idRender.ts`,
`draw/flattenTolerance.ts`, `draw/text.ts`, `shaders/registerProgram.ts`, `shaders/CustomPrograms.ts`,
`shaders/ShaderProgram.ts`, `shaders/batchFill.ts`, `textures/registerTexture.ts`, `effects/types.ts`,
`effects/builtins.ts`, `effects/effectPrelude.ts`, `patterns/index.ts`, `patterns/patterns-builtin.ts`,
`patterns/resolveSpec.ts`, `patterns/rasterizeTile.ts`, `patterns/README.md`, `meshPaint/`,
`gpu/webgl/openWebGL.ts`, `gpu/webgl/contextAttributes.ts`, `gpu/webgl/WebGLDevice.ts`,
`gpu/webgpu/openWebGPU.ts`, `gpu/webgpu/requestRendererDevice.ts`, `gpu/webgpu/deviceLoss.ts`,
`gpu/webgpu/wgsl/customPrelude.ts`, `gpu/webgpu/wgsl/effectPrelude.ts`, `gpu/webgpu/wgsl/paintPrelude.ts`,
`cache/GLImageCache.ts`, `retain/bakeTile.ts`, `testing/glRecorder.ts`, `testing/vertexUploads.ts`,
`testing/ownDrawPaint.ts`, `test-seams.ts`), `packages/renderer/README.md`, `packages/renderer/package.json`,
`packages/renderer/tsup.config.ts`, and `packages/core/src/canvas/` (`canvasBackend.ts`,
`canvasBackendContext.ts`, `canvasProps.ts`, `useCanvasRenderer.ts`) (2026-12-12).

Not yet covered here, and still to be read from the source: the `gpu/types` types the root re-exports
(`GpuDevice` and the rest), `releaseImageSource`, `tileExtent`, `isOwnComposite`,
`leavesUncovered`, and `readsBackdrop`, the image cache functions the root exports (`getImageBitmap` and the
rest, §4.9), the font functions it re-exports from `@weasel-js/font` (§7.3), and the members of
`RendererTiles` (§4.12).
