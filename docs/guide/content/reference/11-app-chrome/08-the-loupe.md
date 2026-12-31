---
packages: [loupe]
---

# 11.8 The loupe

A loupe is a magnifier over a surface: a lens that shows the content around an aim point, enlarged by a factor,
either re-rendered sharp (`'vector'`) or as the actual pixels the surface presented (`'pixel'`), and that reports the
color under its aim. `@weasel-js/loupe` holds the model of one with no surface attached: the aim, what it follows,
the factor, the mode, the color, and the pick. A **painter** draws a lens on one kind of surface and answers the
questions the model asks of it, through `LoupeSurface`. The painters ship with their surfaces: `@weasel-js/hud` draws
one on a WebGL canvas, and `@weasel-js/labkit` draws its own over a lab. The package also holds the sampling a lens
and an eyedropper share, and the actions every painter's lens aims through.

| Import | Carries |
|---|---|
| `@weasel-js/loupe` | Everything on this page but the painters. It has no subpaths. |

The package is tier `other`. Its dependencies are `@weasel-js/geom`, `@weasel-js/paint`, `@weasel-js/registry`, and
`@weasel-js/routing`; it has no peers, and `@weasel-js/core` is a development dependency only. Its own code imports
no React and no `@weasel-js/core`. Its actions import `@weasel-js/routing`'s root, which [§1.2](../01-orientation/02-packages.md)'s map marks as needing
React and a browser, so the map marks loupe the same way. Only the canvas source touches the browser, and only when
called: it makes an `OffscreenCanvas` where one exists and falls back to `document.createElement('canvas')`. The
model, the aim, the geometry, the sampler, and the eyedropper model need no DOM.

Neighbors: the HUD a lens is drawn on, and its window widget, are [§11.6](06-widgets-on-the-canvas.md); the
eyedropper as a style tool and core's `colorAt` dep are [§6.4](../06-editing/04-style.md#the-eyedropper); labs and
their loupes are [§13.2](../13-app-frames/02-labs.md). Views a lens becomes, and `addView`, are
[§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md); the layer sampler the HUD lens reads colors with is
[§4.10](../04-drawing/10-rendering-off-screen.md). Actions, bindings, and the dispatcher are
[§5.3](../05-input/03-actions.md), [§5.5](../05-input/05-bindings.md), and [§5.6](../05-input/06-the-dispatcher.md).

## The model

`createLoupeModel(opts: LoupeModelOptions): LoupeModel` builds the state of one magnifier over `opts.surface`. Points
are in the surface's own CSS px throughout (`LoupePoint`, `{ x, y }`).

| Option | Type | Default | Meaning |
|---|---|---|---|
| `surface` | `LoupeSurface` | required | What the model asks of the painter (below). |
| `mode` | `LoupeMode` | `'vector'` | `'vector'` re-renders the source through a zoomed view; `'pixel'` blows up the pixels the surface presented. |
| `aimMode` | `LoupeAimMode` | `'follow'` | What the aim follows. A model made `'pinned'` pins its first aim, the origin. |
| `factor` | `number` | `8` | Magnification, clamped to `minFactor` and `maxFactor`. |
| `minFactor`, `maxFactor` | `number` | unbounded | Bounds `factor` and `setFactor` clamp to. Read on each clamp, so a getter works. |
| `onColorChange` | `(hex: string | null) => void` | none | The color under the aim changed. `null` over a point the surface answers `null` for. |
| `onPick` | `(hex: string) => void` | none | A pick landed on a color. Where it goes is the consumer's. |
| `onDispose` | `() => void` | none | Called once when the model tears itself down. |

The factor follows the rule a view's zoom does: whatever is not a finite number of at least `ZOOM_FLOOR` (`1e-9`)
becomes `ZOOM_FLOOR`, before and after the clamp (`normalizeZoom`).

| `LoupeModel` member | Meaning |
|---|---|
| `mode`, `aimMode`, `factor` | Read-only state. |
| `aim` | Where the lens is aimed: the last aim it took, where its pin stands now, or under Glass the lens's center. |
| `color` | Hex under the aim. `null` before an aim is sampled and where the surface answers `null`. |
| `pin` | The content point the pin holds, in the space `surface.content` answers in (its surface point without one); `null` while not pinned. |
| `setMode(mode)`, `setFactor(factor)` | Change and call `surface.changed()`; a value equal to the current one does nothing. |
| `aimAt(p)` | Aim at `p`. Ignored unless the aim mode is `'follow'`, while the lens is hidden or covers `p`, and once disposed. |
| `setAimMode(mode)` | Switch what the aim follows, leaving the aim where it stands. |
| `pinAt(p)` | Pin the content under `p`. Ignored where `aimAt` would ignore `p`, the aim mode aside. |
| `holdPin(c)` | Pin content point `c`, one `pin` gave. Ignored only once the model has ended: it takes the pin even where `pinAt` would refuse the point, and samples its color once the lens is shown and the pin is uncovered or the surface `samplesUnder` it. |
| `pick(p?)` | Sample what the lens shows at `p`, a point inside it, and report it to `onPick`. Omitted, it picks at the aim. Answers the hex or `null`. Leaves the aim alone. |
| `colorAt(p?)` | Read the same color as `pick(p?)` without calling `onPick`. |
| `sourceAt(p)` | The surface point whose color the surface presents at `p`: `p` where the lens does not cover it, the point the lens magnifies there where it does, `null` where that point is under the lens too, or where the lens covers `p` with its own frame. |
| `resample()` | Sample the aim again because the pixels under it changed. While the lens is hidden it reports `null` once and forgets the color. |
| `dispose()` | Tear down: unsubscribe from frames and call `onDispose`. One-way. |

### Rules

- **The freeze rule.** An aim over the lens itself is ignored, so the pointer can reach a stationary lens's border
  without moving what it shows. A lens that follows the pointer never covers it and answers `covers` with `false`.
- **The lens is part of the picture.** `pick(p)` answers `null` for a `p` that is not `inLens`, while the lens is
  hidden, and where the point it maps to lies under the lens, so the lens's own chrome is never picked as artwork.
  A surface whose `samplesUnder` answers true for that point has the content there, and is sampled.
  The mapping uses the rect `lens()` returns, with its `shows` and `factor` where given.
- **When `color` settles.** A framed surface samples the initial Glass or pinned aim, a changed aim, or a forgotten
  readout on the next visible frame that can sample the point. A Follow loupe starts without a sample. Without frames,
  the model samples immediately if it can, or on the next call that can read the aim. Use `resample()` when the
  pixels change under a still aim.
- **A surface answers at once.** `surface.sample` returning a promise throws a `TypeError`; an asynchronous sampler
  belongs to `createEyedropperModel`.
- **Disposal follows the surface.** Once `surface.gone()` answers true, the next call into the model, or the next
  landed frame, disposes it. A disposed model ignores every call: `pick` answers `null`, and `sourceAt` answers `p`.

### `LoupeSurface`

| Member | Signature | Meaning |
|---|---|---|
| `lens` | `() => (LoupeRect & { shows?: LoupePoint; factor?: number }) | null` | The lens's rectangle, or `null` while it has none. `shows` is the surface point at its middle and `factor` what it magnifies that by, for a lens placed away from its aim; each defaults to the aim and the model's factor. |
| `inLens` | `(p: LoupePoint) => boolean` | Whether the lens shows something at `p`: its real outline, without the corners of a round lens's rectangle or the frame round it. |
| `covers` | `(p: LoupePoint) => boolean` | Whether the lens itself covers `p`. |
| `sample` | `(p: LoupePoint) => string | null` | Hex at `p`, or `null` where nothing is drawn or the surface cannot say. |
| `samplesUnder?` | `(p: LoupePoint) => boolean` | Whether `sample` answers for the content at a point the lens covers, as a surface that draws the content again can. The aim is then sampled and picked under the lens too. Omitted, a covered point has no color. |
| `hidden` | `() => boolean` | The lens is off screen. Aims are ignored meanwhile. |
| `gone` | `() => boolean` | The lens is gone for good. |
| `changed` | `() => void` | Something the painter draws from has changed. |
| `subscribeFrame?` | `(fn: () => void) => () => void` | Run `fn` after each landed frame. Implement it when `sample` reads pixels that show a new aim only after a paint, such as a framebuffer read back. |
| `content?` | `LoupeContent` | The content behind the surface's camera: `worldAt(p)`, the content point under `p`, and its inverse, `pointFor(w)`. A pin is held as a content point, so it stays on its content as the camera moves; without `content` it holds its surface point. |

### Aim modes

`LoupeAimMode` is what the aim follows.

| Mode | The aim |
|---|---|
| `'follow'` | Takes every `aimAt`: the pointer's. |
| `'pinned'` | Holds a content point still, ignoring `aimAt`, until pinned elsewhere or set to follow. |
| `'glass'` | The lens's own center, so the lens shows what it sits over and moves with it. With no lens up, it stays where it last stood. |

Switching mode leaves the aim where it stands: a pin takes the content under it, Follow follows on from it, and
leaving Glass keeps the last center.

## Factors and zoom stops

| Name | Value | Meaning |
|---|---|---|
| `LOUPE_FACTOR_MIN` | `1` | The least factor a lens's zoom control reaches. |
| `LOUPE_FACTOR_MAX` | `64` | The greatest. |
| `LOUPE_FACTOR_STOPS` | `[1, 2, 4, 8, 16, 32, 64]` | Every power of two between them: where a zoom control stops and zoom keys step. |
| `nearestStopIndex(stops, factor)` | `number` | The index of the stop nearest `factor`, measured in doublings, so 3× is nearer 4× than 2×. Throws a `RangeError` on an empty `stops`. |
| `LOUPE_WHEEL_RATE` | `0.002` | How fast the wheel walks the magnification. |

The model does not apply these bounds itself; a painter passes them as `minFactor` and `maxFactor`, or as its
control's stops.

## Geometry

Rectangles are `LoupeRect` (geom's `Rect`), in the surface's CSS px. `LoupeSize` is one number for a round or square
lens, or `{ width, height }`.

| Function | Signature | Answers |
|---|---|---|
| `loupeExtent` | `(size: LoupeSize) => { width; height }` | `size` as a width and a height. |
| `loupeInnerView` | `(target: LoupePoint, outer: View, rect: LoupeRect, factor: number) => View` | The view a lens renders through: `outer`'s scale times `factor`, placed so world point `target` sits at the center of a viewport the size of `rect`. |
| `loupeSourcePoint` | `(p, rect, aim, factor) => LoupePoint` | Where on the outer surface the lens point `p` looks: the inverse of `loupeInnerView`, in screen CSS px. It needs no `View`, since the outer scale cancels. |
| `placeBand` | `(args: PlaceBandArgs) => BandPlacement` | A lens showing all of `args.band`, below. |
| `sourceRegion` | `(aim, factor, size, box, backing) => { sx; sy; sw; sh }` | The rectangle of a canvas's backing store, in device px, that a lens of `size` magnifying `factor` about `aim` shows. `box` is where the canvas sits, in the same CSS px as `aim`; the scale is measured per axis. |

`placeBand({ band, factor, maxWidth, maxHeight? })` magnifies `band` by `factor`, or by less where the lens would be
wider than `maxWidth` or taller than `maxHeight`, and never below `ZOOM_FLOOR`. The lens is drawn over the band,
moved only as far as staying on the host needs. `BandPlacement` is `{ center, shows, width, height, factor }`:
`center` is where the lens is drawn and `shows` the band's center, which the lens shows at its middle.

### Reticles and leaders

A **reticle** marks on the content what a lens shows; a **leader** is the line joining the two. `LoupeShape` is
`'circle'` (the ellipse a box holds) or `'square'` (the box), and `LoupeOutline` is `{ box, shape }`.

| Function | Answers |
|---|---|
| `centerOf(box)` | The middle of `box`. |
| `boxAround(at, width, height)` | A `width` by `height` box centered on `at`. |
| `patchAt(lens, factor, at)` | The patch a lens of box `lens` shows at `factor`, centered on `at`: the lens's size divided by `factor`, so a reticle covers exactly what the lens magnifies. |
| `rimReach(o, ux, uy)` | How far from its center `o`'s rim lies along the unit direction `(ux, uy)`. |
| `outlinesOverlap(a, b)` | Whether two outlines overlap as drawn, edges touching included: a circle is the ellipse its box holds. |
| `leaderBetween(from, to)` | The segment between the two centers, trimmed to each rim, or `null` while they overlap or share a center. |

## Actions

The loupe's input is a set of `Action` descriptors a gesture dispatcher routes. Each creator takes an input object
whose members are read on every invocation, so one stable object serves a registration's whole life.

| Id | Label | Default binding | Scope | Declines while | Does |
|---|---|---|---|---|---|
| `loupe.aim` (`LOUPE_AIM_ID`) | Aim (loupe) | hover, `held: 'optional'`, any modifiers | none | never | `aimAt(clientX, clientY, held)`. |
| `loupe.leave` (`LOUPE_LEAVE_ID`) | Put away (loupe) | hover `motion: 'leave'`, any modifiers | none | never | `leave()`. |
| `loupe.peek` (`LOUPE_PEEK_ID`) | Peek (loupe) | the held `peekKey` (`heldKeySpec`), `over: true` | `hotkey` | never | Ongoing: `setPeeking(true)` at start, `false` at end. |
| `loupe.magnify` (`LOUPE_MAGNIFY_ID`) | Magnify (loupe) | wheel, any modifiers | `hotkey` | the lens is down (`shown()` false) | `magnifyBy(deltaY)`. |
| `loupe.pick` (`LOUPE_PICK_ID`) | Pick color (eyedropper) | click, any modifiers | `hotkey` | the eyedropper is off (`dropping()` false) | `pick` with the click's client point, or `null`. |
| `loupe.toggle` (`LOUPE_TOGGLE_ID`) | Loupe | key `F2` between gestures | none | never | `setShown(!shown())`; `active` is `shown()`. |
| `loupe.copy` (`LOUPE_COPY_ID`) | Copy loupe color | none | none | `color()` is `null` | Writes the color; calls `refused(hex)` when `write` answers false. |

Each binding's `opts.id` is the action id plus a suffix (`loupe.aim.hover`, `loupe.peek.held`, `loupe.toggle.key`).
A declining action answers `'not-applicable'` from `enabled`, so the dispatcher falls through: the wheel goes to a
camera's zoom while the lens is down, and a click to the active tool while the eyedropper is off.

| Creator | Returns |
|---|---|
| `createLoupeActions(input: LoupeInputApi, peekKey: string | null)` | `[aim, leave, peek, magnify, pick]`; with `peekKey` `null`, `[aim, leave, magnify, pick]`. `peekKey` is a `KeyboardEvent.key`. |
| `createLoupeAimActions(input: LoupeAimInput)` | `[aim, leave]`. |
| `createLoupePickAction(input: LoupePickInput)` | `loupe.pick`. |
| `createLoupeToggleAction(input: LoupeToggleInput, key = 'F2')` | `loupe.toggle`; `key` `null` gives it no binding. |
| `createLoupeCopyAction(input: LoupeCopyInput)` | `loupe.copy`. |

| Input | Members |
|---|---|
| `LoupeAimInput` | `aimAt(clientX, clientY, held)`, `leave()`. Points are client px; a painter converts them. |
| `LoupeInputApi` | `LoupeAimInput`'s, plus `shown()`, `setPeeking(on)`, `magnifyBy(deltaY)`, `dropping()`, and `pickAtPointer(client?)`, which picks where the pointer last was when the click carries no point. |
| `LoupePickInput` | `dropping()`, `pick(client | null)`. |
| `LoupeToggleInput` | `shown()`, `setShown(shown)`. |
| `LoupeCopyInput` | `color()`, `write(hex): boolean | Promise<boolean>`, `refused?(hex)`. |

`loupe.toggle` and `loupe.copy` compute `active` and `enabled` when they register, for chrome drawn from the action
registry, so a host registers a fresh one each time the lens shows or hides or its color comes and goes. Importing
the package adds `loupe.aim` (`LoupeAimParams`: `clientX`, `clientY`, `held`), `loupe.magnify` (`deltaY`), and
`loupe.pick` (`clientX`, `clientY`) to routing's `ActionParamSchema`.

## Sampling

### `createSampler`

`createSampler(sources: readonly PixelSource[] | (() => readonly PixelSource[])): Sampler` answers what color a
picture is at a point, over a stack of sources listed **bottom first**. A function is read on every sample, so the
stack may change.

| Name | Shape | Meaning |
|---|---|---|
| `PixelSource.pixel` | `(p: LoupePoint) => MaybePromise<ArrayLike<number> | null>` | The RGBA bytes this layer drew at `p`, or `null` where it drew nothing or cannot say. Straight alpha unless `premultiplied`. |
| `PixelSource.premultiplied?` | `boolean` | The bytes are premultiplied, as a WebGL readback's are. |
| `Sampler.rgba` | `(p) => MaybePromise<Rgba | null>` | What a viewer sees at `p` with nothing behind the stack, straight alpha; `null` where every layer is transparent. |
| `Sampler.sample` | `(p) => MaybePromise<string | null>` | `rgba` as `#rrggbb` (paint's `opaqueHexOfBytes`), alpha dropped. |
| `Rgba` | `readonly [r, g, b, a]` | Bytes 0 to 255. |
| `MaybePromise<T>` | `T | Promise<T>` | A value now, or later. |

It reads from the top down and composites translucent layers source-over, and stops once the layers read are
opaque (coverage of at least `1 − 0.5/255`), so the sources beneath are never read. It answers at once while every
source it reads does, and with a promise from the first source that answers with one, such as a WebGPU readback.
`compositeOver(stack, premultiplied?)` is the same compositing over bytes already in hand, listed **top first**,
with `premultiplied` naming each layer's alpha.

### Canvas sources

`createCanvasSource(target: SourceCanvas | SourceContext, options?: CanvasSourceOptions): CanvasSource` makes any
canvas readable: 2D, WebGL, or WebGL2, on the page or an `OffscreenCanvas`, drawn by anyone. It never calls
`getContext` on the canvas it reads, since that would create a context with the wrong attributes for whoever draws
it.

A WebGL canvas made without `preserveDrawingBuffer` is cleared once the browser composites it. Its source is
**captured**: whoever draws the canvas calls `capture()` right after drawing, in the same task, and the source copies
the frame. Passing the WebGL context rather than the canvas makes such a source captured from the start; a bare
canvas is read directly until `capture()` is first called on it.

| Option | Default | Meaning |
|---|---|---|
| `requestRedraw` | none | Called when a reader starts and a captured source has no current frame: draw again and capture. Needed by a captured canvas that does not redraw every frame. |
| `box` | none | Where the canvas sits on the magnified surface, in its CSS px. Omitted, a reader measures it. |

| `CanvasSource` member | Meaning |
|---|---|
| `canvas`, `box` | What it was made over. |
| `captured` | Frames reach readers only through `capture()`. |
| `capture()` | Copy the frame just drawn. Copies only while a reader holds the source, so it is free otherwise. A zero-size canvas drops the last copy. |
| `frame()` | The pixels to read now: the last capture, or the canvas itself when it keeps its own. `null` while a captured source has no current frame, which includes whenever no reader holds it. |
| `pixel(p)` | RGBA of the backing-store pixel at `p`, in device px, or `null` off the frame, with no frame, or from a canvas tainted by another origin's image. |
| `retain()` | Start reading; returns the release. A captured source has frames only while held, and the first reader marks the last copy stale and calls `requestRedraw`. |
| `subscribeFrame(fn)` | Run `fn` after each capture lands; returns the unsubscribe. |

A source warns once in the console when a captured source is read while nothing holds it, when it is read for two
seconds with no capture landing, and when a tainted canvas answers `null`.

`canvasPixelSource(source: CanvasSource, box: () => Rect | null): PixelSource` makes a canvas source one layer of a
sampler's stack: a surface point lands on the frame's pixel laid over `box`, scaled per axis by the frame's
intrinsic size (`imageSizeOf(image)`, the size `drawImage` reads an image, a video, or a canvas at). It reads nothing
while `box` answers `null` or has no area, and it does not hold `source`, so whatever samples a captured source calls
`retain()` for as long as it reads.

### The eyedropper model

`createEyedropperModel(opts: EyedropperModelOptions): EyedropperModel` is a color picker over a surface that draws
nothing: the consumer feeds it points and shows `color` as it likes.

| Option | Meaning |
|---|---|
| `sample` | `(p: LoupePoint) => MaybePromise<string | null>`: a sampler's `sample`, or anything answering the same. Required. |
| `loupe?` | A `LoupeModel` on the same surface. `hover` aims it, and the eyedropper samples `loupe.sourceAt(p)`, so over a stationary lens it reads what the lens magnifies there, using the loupe's own `colorAt(p)` when the magnified artwork lies under the lens and the surface can read it. |
| `onColorChange?` | The color under the pointer changed; `null` over nothing, after `leave`, or when a read failed. |
| `onPick?` | A pick landed on a color. |

| Member | Meaning |
|---|---|
| `color` | The color under the last hover, `null` before one. |
| `hover(p)` | Aim the loupe at `p` and sample it. An asynchronous answer arriving after a later hover began is dropped, so `color` is always the latest point's. A `sample` that throws reports `null` and rethrows. |
| `leave()` | Drop any pending hover and report `null`. |
| `pick(p)` | Sample `p` and report a color to `onPick`; answers the hex, `null`, or a promise of either. |
| `dispose()` | Stop. Every later call does nothing. |

A loupe can share the eyedropper's sampler only while every source reads at once, as a canvas source does; with a
WebGPU readback in the stack, the eyedropper takes the sampler alone.

## Painters

### The HUD's lens

`createLoupe(opts: LoupeOptions): LoupeHandle`, from `@weasel-js/hud`, is a lens in a HUD window over a WebGL canvas.
The window itself is [§11.6](06-widgets-on-the-canvas.md#window); `useLoupe` keeps one to settings from React
([§11.6](06-widgets-on-the-canvas.md#react)). Its options:

| Option | Default | Meaning |
|---|---|---|
| `hud` | required | The HUD the window and its controls join. |
| `canvas` | required | The `HTMLCanvasElement` pixel mode reads back from. |
| `requestRedraw` | required | Ask the canvas to paint. |
| `input` | `canvas` | The element aim points are measured against: the one the canvas's dispatcher listens on. |
| `region` | `views.getSurfaceRect`, else the whole canvas | The rect of `canvas` the magnified picture occupies. |
| `contentVersion` | `views.getPaintedVersion` | Read on each landed frame; when it moves, the lens reads its picture and color again under a still aim. |
| `camera` | the view the lens last drew through | The canvas's camera, read live, which a pin holds its world point through. |
| `mode`, `aimMode`, `factor` | the model's | Passed to `createLoupeModel`. |
| `shape` | `'round'` | `'round'` or `'rect'`, the window's shape. |
| `controls` | `true` | Ring the lens with a zoom, a Vector and Pixel switch, and a pin. |
| `zoomStops` | `LOUPE_FACTOR_STOPS` | The factors the zoom stops at, ascending. |
| `icons`, `modeIcons`, `pinIcon` | none | Icons for the mode switch and the pin; without `pinIcon` a plain needle is drawn. |
| `onModeChange`, `onFactorChange`, `onAimModeChange` | none | The lens's own controls changed the value. |
| `bounds` | round `48, 48, 200 × 200`; rect `24, 24, 220 × 200` | Where the window starts. |
| `title`, `titlebar` | `'Loupe'`, `true` | For a `'rect'` lens. |
| `onColorChange`, `onPick` | none | Passed to the model. |
| `onClose` | none | The close box was pressed. The window does not hide itself. |
| `background` | the theme's `--wzl-surface` | Painted behind the magnified content in both modes. |
| `source` | none | Layers vector mode re-renders. Required without `views`; with them, narrows the lens to those of these layers, by id, that the view under it paints. |
| `views` | none | The canvas as a host for views (`addView`, `getSurfaceRect`, and optionally `getPaintedVersion` and `viewAt`). The lens becomes a view on it. |
| `interactive` | `false` | With `views`: input inside the lens reaches what it shows, so a press selects the magnified node and a drag moves it by the travel divided by the factor. |

What it draws, and what it reads from the model:

- **Vector mode** reads `aim` and `factor`. With `views`, the lens is a view added with `paint: false`, whose camera
  is `loupeInnerView` about the world point under the aim, in the view `viewAt` finds there (a `<CanvasView>` panel's
  camera, or the canvas's). Without, it draws `source` through a `createViewportLayer` made each frame.
- **Pixel mode** reads back the framebuffer around `aim`, `width × dpr / factor` device px across, on a landed frame,
  and draws it over the backdrop with `sampling: 'nearest'`.
- **When it reads.** Each landed frame it is visible on, the lens compares everything its reads depend on with what
  the last read was for, and reads the picture and the color again where any of it moved: the mode, aim, and factor;
  the lens's size, and whether it covers its aim; the pane's rect and the canvas's size and density; the content
  version; and the cameras of the canvas and of the view under the aim.
- **See-through.** While the window moves, or while `color` is `null`, the picture is drawn at alpha 0.35.
- **Its surface.** `lens` is the window's `contentRect`, `inLens` the lens's shape in it, `covers` the window's hit test, `samplesUnder` true in vector mode and under Glass, `hidden` and `gone` the window's, and
  frames are the HUD's `subscribeFrame`; `content` goes through `camera`.
- **Color.** In vector mode with `source`, and wherever a vector lens covers its own aim, as under Glass, core's
  `createLayerSampler` draws the lens's last picture again at the aim, so chrome painted over the canvas never
  answers. Otherwise, and where that cannot be drawn, a `createSampler` over the premultiplied framebuffer reads it,
  chrome and all, except under the lens.
- **Picks.** `pick(p)` and a click answer for the picture on show, whatever has been set since it was drawn: vector
  mode samples its commands at `p`, with or without `source`, and pixel mode its bitmap. Neither falls back to the
  framebuffer.
- **Aim.** The lens registers with its HUD, whose contribution carries `loupe.aim` and `loupe.leave`. A press that
  begins where an `interactive` lens covers the point freezes the aim until it ends, since the lens's camera follows
  the aim.
- **Controls** show while the pointer is within 32 px of the ring or the window is moving. The zoom sets the factor
  to the stop nearest the pointer; the pin, dragged onto the canvas, pins the aim where it lands, and a click on the
  docked pin switches between pinned and following. A drag of either goes on however far from the ring it is taken,
  and puts the factor or the aim back if it is canceled or the lens is hidden or disposed during it.

| `LoupeHandle` member | Meaning |
|---|---|
| `window` | The `WindowWidget`. |
| `mode`, `aimMode`, `factor`, `aim`, `color` | The model's. |
| `setMode`, `setFactor`, `setAimMode`, `pinAt`, `aimAt` | The model's. |
| `pick(p?)` | The color the lens shows at `p`, reported to `onPick`; without `p`, the model's pick at the aim. |
| `refresh()` | Paint, and on the frame that lands read the picture and the color again: for a change no `contentVersion` reports. |
| `dispose()` | Dispose the model and the window. Disposing the window, or removing it from the HUD, does the same. |

### labkit's lenses

labkit draws two kinds of lens over a lab, under `@weasel-js/labkit/loupe` and `@weasel-js/labkit/loupe/lite`.
Labs themselves are [§13.2](../13-app-frames/02-labs.md).

| Surface | What it draws | What it takes from this package |
|---|---|---|
| `<LiteLoupe>` and `useLoupe` (`loupe/lite`) | One hover lens over a host element, drawn over the host rather than into it, through a `LensSource` in its slot. | A `createLoupeModel` whose surface `covers` nothing, whose `lens` is the placement (`center`, `shows`, `factor`), whose `inLens` is the bubble as drawn, and which is hidden while the lens is down; `createLoupeActions` registered by `<LoupeGestures>`; a `createEyedropperModel` for picks outside the lens. The wheel sets `factor × exp(−deltaY × rate)`, `rate` the kit setting `loupe.wheelRate`, default `LOUPE_WHEEL_RATE`. |
| `<LabLoupe>` and `<LensOverlay>` (`loupe`) | Lenses as nodes of a lens scene, many at once, each a body, a reticle, and a leader. | No model. The reticle's box is `patchAt`, the leader `leaderBetween`, the reticle's aim a `LoupeAimMode`, and the zoom keys step `LOUPE_FACTOR_STOPS` between `LOUPE_FACTOR_MIN` and `LOUPE_FACTOR_MAX`. |
| `createPixelSource`, `createStackSource` | A canvas's pixels, or a `<CanvasStack>`'s layers. | `createSampler` over `canvasPixelSource` layers for their color. The pixel source also crops with `sourceRegion` and reads its canvas through `createCanvasSource`. |
| `createSceneSource` | A bare core scene through a zoomed view. | `loupeInnerView`. |
| The trial's eyedropper | A click picks what the lab's loupe shows. | `createLoupePickAction`. |

A lite lens fills what its options leave unset from `LOUPE_DEFAULTS`: `factor` `6`, `minFactor` `2`, `maxFactor`
`32`, `mode` `'vector'`, `diameter` `200`, `shape` `'circle'`, `hollow` `false`, and `peekKey` `'Alt'`.

### Draw's eyedropper

WeaselDraw's lens is the HUD's, through `useLoupe`, with `createLoupeToggleAction` and `createLoupeCopyAction`
registered beside it. Its eyedropper tool is editing's `useEyedropperTool`, which does not use this package's
sampler: it reads core's `colorAt` dep, which `<SceneCanvas sampleLayers>` gives the same layers the loupe
re-renders, so both read the same picture ([§6.4](../06-editing/04-style.md#the-colorat-dep)).

## Read from

`packages/loupe`: `package.json`, `README.md`, and `src/index.ts`, `model.ts`, `aim.ts`, `zoomStops.ts`,
`geometry.ts`, `reticle.ts`, `actions.ts`, `actionParamSchema.ts`, `sampler.ts`, `canvasSource.ts`, and
`eyedropper.ts`. `packages/hud/src`: `index.ts`, `react/index.ts`, `react/useLoupe.ts` (its settings and events), and
`loupe/createLoupe.ts`, `aimInput.ts`, `readKey.ts`, `loupeColors.ts`, `loupeRoutes.ts`, `pixelReadback.ts`,
`vectorLens.ts`, and `lensControls.ts`, with the heads of `zoomTrack.ts`, `modeSwitch.ts`, `pinHandle.ts`, and
`rimTracks.ts`. `packages/labkit`: `package.json` (its exports), and `src/loupe/index.ts`, `lite/index.ts`,
`lite/hostLoupe.ts`, `lite/useLoupe.ts`, `lite/types.ts`, `sources/stackSource.ts`, `sources/pixelSource.ts`, and
`src/trial/dropperPick.ts`, with every import of `@weasel-js/loupe` under `src`. `packages/geom/src/view.ts`
(`normalizeZoom`, `ZOOM_FLOOR`), `packages/paint/src/hex.ts` (`opaqueHexOfBytes`). `apps/draw/src/LoupeProvider.tsx`
and `Workspace.tsx`; `packages/core/src/canvas/SceneCanvas/SceneCanvas/useSceneColorAt.ts`. `scripts/check-package-needs.mjs` and
the root `README.md`'s package table, for what §1.2's map marks (2026-12-13).

Not yet covered here, and still to be read from the source: the HUD lens controls' drawing and hit areas
(`zoomTrack.ts`, `modeSwitch.ts`, `pinHandle.ts`, `pinDraw.ts`, `rimTracks.ts` past their heads); labkit's lens
scene, lens actions and keymap, regions, and source contract (`lens/`, `regions/`, `sources/lensSource.ts`), which
belong with §13.2.
