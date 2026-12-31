# 39. The renderer

Every frame so far ended the same way: the canvas collected its layers' draw commands and handed the list to the
renderer (Chapter 4). This chapter follows the list past that point, into the draw calls a GPU runs, and covers the
renderer's own extension points: effects that run over a group's pixels, shader programs of your own, and paint
kinds the renderer draws itself. Its example leaves Stoat for a small app of its own: Stoat's first document on one
canvas, its pages casting a soft shadow made by an effect, over a background drawn by a shader. Chapter 40 picks
Stoat up again where Chapter 36 left it.

```weasel-embed
chapter: 39
height: 450
```

Drag "Shadow softness" and the shadow under the page widens as you go. Drag "Dot spacing" and the dots behind the
pages spread apart. Scroll to pan and hold Cmd (Ctrl off a Mac) as you scroll to zoom: the dots move and grow with
the document, and the shadow keeps its size on screen. Switch your system to dark mode, and the background and the
shadow take the dark theme's colors.

## One class, two backends

The **renderer** is one class, `WeaselRenderer`, from `@weasel-js/renderer`. It takes draw commands and turns them
into pixels, over WebGL 2 or WebGPU. It knows nothing about scenes, views, or React: `new WeaselRenderer({ canvas,
width, height, dpr })` opens a WebGL 2 context on a canvas, and `renderer.render(commands)` draws one frame. A
`<SceneCanvas>` builds and drives one for you, so an app seldom constructs it. Chapter 40 renders with no canvas on
screen.

What the renderer draws from is split in two. Shader programs, textures, effects, and paint kinds are registered in
**module-level registries**, once, anywhere, before or after any renderer exists. Each renderer compiles and
uploads what it needs from them the first time a frame asks, and keeps that for itself. So the example registers
its shaders when its modules load, and a canvas needs no setup to draw them.

| | WebGL 2 | WebGPU |
|---|---|---|
| Shader language | GLSL ES 3.0 | WGSL |
| A program with no source in that language | Draws nothing, and the console says so once | The same |
| Reading pixels back | At once or as a promise | Only as a promise |
| After a lost context or device | Rebuilds when the browser restores the context | Draws nothing until it is rebuilt on a new device |

A canvas picks its backend with its `backend` prop: `'webgl2'`, `'webgpu'`, or `'auto'`, which paints with WebGPU
where a device is available and every program registered so far has WGSL, and with WebGL 2 otherwise. Unset, it is
the nearest `CanvasBackendProvider`'s value, else `'webgl2'`. The canvas reads it once, when it builds its first
renderer, and `canvasPaintsWith(canvas)` answers which backend it chose. The example leaves the prop unset and
paints with WebGL 2. Its programs carry WGSL too, so with `backend="auto"` the same canvas would paint them with
WebGPU where the browser has it. [Backends](reference/04-drawing/02-the-renderer.md#backends) has the rest.

## From commands to draw calls

A path command reaches the GPU as triangles. The renderer **tessellates** it: it flattens each curve into line
segments that stray from the curve by at most the renderer's `flattenTolerance`, half a device pixel unless set
otherwise, and cuts the outline into a triangle mesh. The mesh is cached on the path object and the tolerance. That
is one reason for Chapter 4's rule that a command never changes once drawn: the renderer would draw the cached mesh
of what the path used to be.

Drawing each mesh with a call of its own would cost a call per box, so the renderer **batches**. A **run** is the
vertices staged for one draw call. Each vertex carries its own color, the texture it samples, and how it paints, so
neighbors of different kinds share a run, and transforms are applied to the vertices on the CPU so they do not end
one. A command that cannot join closes the run, which is drawn then. Chapter 36's frame panel counts the draw calls
each layer costs, and `renderer.lastFrameStats().drawCalls` counts a frame's.

| Joins the run | Closes it |
|---|---|
| Solid fills, gradients, patterns, images, sprites, and text below the outline tier | A seventeenth texture, since a run holds 16 |
| A group's transform, and up to 8 pairs of alpha and color matrix | A ninth pair |
| A rect clip that stays axis-aligned, cut on the CPU, and a convex clip, tested per fragment on a target with one sample a pixel | Any other clip, drawn into the stencil, which divides what is inside it from what is outside |
| A short mesh | A mesh of more than 96 vertices with no run open, or 1024 with one |
| | A fill that draws through the stencil itself, a shader command, a paint kind of your own, a text layer, and a group with a buffer of its own |

The last row is the price of every extension point in this chapter: each draws alone. One shader command covering
the canvas, as the example's background is, costs one draw call; a thousand cost a thousand.
[Batching](reference/04-drawing/02-the-renderer.md#batching) has the exact rules.

## Text and images in the batch

Text below the outline tier is drawn as quads. Each glyph of a baked atlas or the canvas tier (Chapter 26) is a
rectangle sampling the distance field on its atlas page, and the page is one of the run's textures, so a paragraph
of labels in one face joins the run with the boxes around it. A glyph painted from its outline is a mesh like any
path. For a few thousand glyphs that hold still, such as a log, a `text-layer` command uploads every glyph once and
draws them in a call or two however the view moves.

An image command is a quad sampling a texture. Each renderer uploads a bitmap the first time it draws it and keeps
it premultiplied, and consecutive images of one bitmap share a run. By default a renderer builds an image's
mipmaps the first time it draws the whole image at half size or smaller, so a zoomed-out picture does not shimmer.
Where an image node's bitmap comes from, the image cache keyed by its `src`, is [Images, shaders, and effects on
nodes](reference/04-drawing/09-images-shaders-and-effects-on-nodes.md).

## Groups

A group command wraps children in what they share. Some of its fields ride on the vertices, and some make the
group draw into a buffer of its own first:

| Field | What it does | What it costs |
|---|---|---|
| `transform` | Maps the children into the parent's space. | Nothing: applied on the CPU. |
| `alpha`, `colorMatrix` | Fade the children, and remap their colors. | A slot of the run's 8. |
| `clip` | Paints the children only inside a path. | Nothing for a clip the batch can carry, as above; else the stencil, nested at most 7 deep. |
| `effects`, `isolate`, `composite`, `retain` | Passes over the group's pixels, a fade of the finished group, a blend other than painting over, and pixels kept between frames. | A buffer of its own, drawn into and then composited. |

A **color matrix** is 20 numbers, four rows of five, applied to straight RGBA in 0..1: each output channel is its
row's weights against red, green, blue, and alpha, plus the fifth number as a bias. Nested matrices compose, and
every command beneath meets the product, a shader's output included. `IDENTITY_COLOR_MATRIX` is the identity and
`composeColorMatrix(outer, inner, out)` multiplies two. The site's `ColorMatrixDemo` shows a few. The example leaves
color matrices out: nothing it draws needs remapping. [Color
matrices](reference/04-drawing/09-images-shaders-and-effects-on-nodes.md#color-matrices) has the rules for alpha
and clamping.

## Effects

An **effect** is a full-screen pass over a group's own pixels. A group naming effects draws its children into a
pooled buffer, runs each pass over the previous one's output, and composites the result where the group would have
drawn, under its transform, alpha, and color matrix. A blur there blurs the group and nothing around it, which a
CSS `filter` on the canvas cannot do. The kit ships `blur({ radius })`, two passes, `vignette({ amount, feather })`,
and `dilate({ radius })`. Each returns a list, so a group spreads them: `effects: [...blur({ radius: 4 }),
...vignette({ amount: 0.6 })]`. A render layer's `effects` field puts the same list on the group its commands are
already wrapped in, and the site's `EffectsDemo` blurs a layer that way while the layer above it stays sharp.

`registerEffect(id, source, options?)` registers a pass of your own and returns its handle. The source is a
fragment shader, in GLSL, WGSL, or both; the kit supplies the vertex stage. In GLSL it reads `v_uv` and the
`u_source` sampler, may declare `u_resolution`, `u_texel` (one texel's step), and `u_windowOrigin`, and writes
premultiplied color, as everything the renderer blends does. The example's shadow pass reads how much of the group
covers a point shifted by the offset, averaged over a grid of taps, and puts the shadow's color under what is
there:

```ts
--8<-- "stoat/src/steps/39-renderer/shadow.ts:shadow-glsl"
```

The WGSL version, in the same file, supplies a function `effect(in: EffectVaryings) -> vec4f` that the kit's
prelude calls, reads the source as `source`, and keeps its own uniforms in a struct at group 1. An effect is
registered with `registerEffect`, never `registerProgram`: the vertex stage a program gets would sample the source
upside down. The `{ replace: true }` option lets a hot reload that runs the module again with edited source take
the id over, where registering different source under a used id throws.

An `Effect` is the handle, its own `uniforms`, and a **reach**: how far, in device pixels, the pass can carry a
pixel from where the group drew it. The renderer sizes the buffer to what the group paints grown by the reach, so a
pass with no reach runs over the whole drawing buffer. An effect's numbers are in the buffer's device pixels, so the
example scales its CSS lengths by the pixel ratio:

```ts
--8<-- "stoat/src/steps/39-renderer/shadow.ts:shadow-effect"
```

The paper layer is Chapter 3's with an `effects` field. The field takes a list, or a function of the view and the
size being drawn, read every frame; the example's is a function because the pass needs `dims.dpr`. The shadow keeps
its size on screen when you zoom because it is measured in pixels, not world units.

The engine also has a shadow that needs no pass. `dropShadowCommand(box, radius, shadow, color)` fills up to seven
nested rounded rects whose overlap makes the falloff, and costs a few fills. The example uses an effect because an
effect is what this chapter teaches. [Effects](reference/04-drawing/02-the-renderer.md#effects) has the kit's
uniforms and the built-ins' parameters.

## Shader programs

A **shader command** is `{ kind: 'shader', program, bounds, uniforms }`: a rectangle shaded by a program of your
own. `program` is a handle `registerProgram(id, source, options?)` returned, and `bounds` are screen pixels
whatever the transform around the command: it is the one command a group's transform does not move. Core has no
shader node kind. A painter returns the command for a node, or a render layer returns it, as the example's
background layer does.

A program's source is GLSL, WGSL, or both, and each language gives a fragment stage and, optionally, a vertex stage.
Leave the vertex stage out, as the source recommends, and the kit's covers `bounds` and hands the fragment stage
`v_uv` (0 to 1 across the bounds), `v_screen`, `v_world`, and `v_worldLocal`. `v_world` is the world point under the
pixel, through the groups around the command, which for a world-space layer is the view. Far from the origin it is as
coarse as any 32-bit float that size. A repeating pattern sets the command’s `worldPeriod` and reads
`u_worldPhase + v_worldLocal`, reducing the origin before it reaches the shader. A pattern also has to say what it draws once a pixel covers more than a cell of it: a derivative
of anything wrapped to a cell jumps between neighboring pixels in different cells, so the dots measure a pixel's
footprint from the unwrapped point and, as it nears the spacing, fade to the grid's average coverage. Zoomed to 10% at
a spacing of 8, a pixel spans more than a period, and the ground shows one even tint that holds still as you pan,
where it would otherwise show a moving false pattern. The example's dots:

```ts
--8<-- "stoat/src/steps/39-renderer/background.ts:background-glsl"
```

The WGSL version supplies `fn fragment(in: Varyings) -> vec4f`, reads the kit's uniforms from `kit`, and declares
its own as one struct at group 1:

```ts
--8<-- "stoat/src/steps/39-renderer/background.ts:background-wgsl"
```

**Uniforms** are the values a command hands its program by name. A number is a `float`, a tuple of two to four numbers
a vector, a `Float32Array` of 9 or 16 a matrix, and a handle from `registerTexture(image)` a sampler, so a program can
read a picture. The kit sets its own, such as `u_bounds` and `u_worldPhase`, on every draw: a program may declare one
to read it, as the dots read `u_worldPhase`, and a command must not pass one. A name the program does not declare
warns once. Uniforms are part of the command, so a new value is a new command, and the program is compiled once
whatever its uniforms are:

```ts
--8<-- "stoat/src/steps/39-renderer/background.ts:premultiplied"
```

Each renderer compiles a program the first time a frame draws it. A canvas's `shaders` prop compiles the ones it
names before that frame instead, which the example uses for its background. A program that fails to compile logs
once and draws nothing; `renderer.registerProgram(handle)` compiles one ahead and throws a `ShaderCompileError`
with the driver's log. The site's `CustomShaderDemo` animates its uniforms from a clock and samples a registered
texture. The example leaves both out. [Shader programs](reference/04-drawing/02-the-renderer.md#shader-programs)
has the rules for `gl_FragCoord`, which moves with whatever buffer a draw lands in.

## Paint kinds

Chapter 4's paints are data: a fill names a kind, such as `'solid'` or `'linear-gradient'`, and its parameters. The
built-in kinds are branches inside the renderer and join the batch. A **paint kind** of your own is a paint the
renderer draws through a program of its own, registered with `registerPaintKind` from `@weasel-js/paint-kinds`,
which hands the renderer its draw half. The draw half's `bind` answers, for one fill, the program and the uniforms
to draw it with. A registered kind never joins a run.

The engine's own example is the **mesh gradient**, `{ kind: 'mesh-gradient', patches }`: curved four-sided patches
with a color at each corner, PDF's shading types 6 and 7. `seedMeshPatch(color)` makes a one-patch mesh.
`@weasel-js/paint-kinds` declares it with a loader, so its code arrives the first time something looks the kind up,
and until then its paints draw nothing. Each renderer bakes a mesh into a texture sized from the pixels it covers
rather than evaluating it per fragment, and keys the bake on the paint object, so a mesh paint must not change once
drawn. The site's `PaintKindsDemo` lists every kind and fills a shape with each. The example leaves paint kinds out.
[Paint draw kinds](reference/04-drawing/02-the-renderer.md#paint-draw-kinds) has the slots of a draw half and the mesh
gradient's functions.

## Context loss

A browser can take a WebGL context away: when a driver resets, or when the page holds more contexts than the
browser allows. The renderer prevents the default so the context can come back, draws nothing while it is gone, and
rebuilds when it returns. Its own programs and caches are made again, textures upload again when next drawn, and
each program you registered compiles again from the registry, which a loss never touches. So the example does
nothing about it: its shadow and its dots come back with the first frame drawn after the restore. What a renderer
kept between frames, effect buffers and retained pixels, is freed rather than rebuilt, and the next frame draws it
afresh. A lost WebGPU device does not come back; the renderer draws nothing until it is built again on a new one.
`renderer.isContextLost()` answers either way. [Context loss](reference/04-drawing/02-the-renderer.md#context-loss)
lists what is rebuilt.

## Testing a renderer

A test that asks what the renderer did, rather than what it drew, needs no GPU. `createGLRecorder()`, from
`@weasel-js/renderer/testing/glRecorder`, is a WebGL 2 stand-in that records every call: hand its `gl` to `new
WeaselRenderer({ gl, width, height, dpr })`, render, and read `calls`. `createUploadTracker(recorder)`, from
`@weasel-js/renderer/testing/vertexUploads`, reads the vertices back out. A recorder sees calls and never a pixel. It
reports every compile as a success and answers every uniform lookup, so a program whose uniform the driver dropped
looks the same as one that works. A test that pins what the user sees reads pixels from a real context in a browser,
as the example's test does.

## The example

| File | Holds |
|---|---|
| `Shading.tsx` | The theme and the kit's providers, the scene, the colors read from the theme, the sliders, and the canvas with its two layers. |
| `shadow.ts` | The shadow pass in GLSL and WGSL, its registration, the `Effect` built from the sliders, and the paper layer that names it. |
| `background.ts` | The dots program in GLSL and WGSL, its registration, its uniforms, and the layer holding its command. |
| `Shading.css` | The layout, in the theme's tokens. |

From step 36 it imports, unchanged, `createFirstScene` from `document.ts`, Stoat's preset with its painters, box
tool, and labels from `preset.ts`, the glyphs from `icons.ts`, and the theme from `theme.ts`. The canvas stacks
the background under the paper and the paper under the scene:

```tsx
--8<-- "stoat/src/steps/39-renderer/Shading.tsx:shading-canvas"
```

```tsx
--8<-- "stoat/src/steps/39-renderer/Shading.tsx:scene-canvas"
```

A canvas paints values, not the cascade, so the colors come from the theme through Chapter 31's `useColorHex`: the
workspace's ground, `border-strong` for the dots, and the theme's `shadow` color, which is fainter in light mode
than in dark. A change of mode builds the two layers again with the new values, and nothing is compiled again.

## Testing the step

```tsx
--8<-- "stoat/src/steps/39-renderer/Shading.browser.test.tsx"
```

The test reads the theme's colors the way the example does, then reads pixels with `pixelAt` at world points mapped
through the view the example opens at. The first test finds the background's ground midway between four dots and
the dot color at a dot's center, as the program's uniforms and formula put them. The second finds pixels three
units past the page's right and bottom edges darker than the ground, and pixels ten units past its left and top
edges untouched. The third draws the background alone at a spacing of 8 and 10% zoom, far from the page, and finds
every probe at the dots' average coverage, before and after a pan of less than a period. It runs in a real browser because the shadow and the background are shaders, which only a GPU
context runs.
