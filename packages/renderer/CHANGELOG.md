# @weasel-js/renderer

## 2.1.0

### Major Changes

- f45b6f9: `createTilePattern`'s `draw` callback is typed as getting the `OffscreenCanvasRenderingContext2D` it always got.
  
  This is breaking for code that annotates the callback or its parameter with the old `CanvasRenderingContext2D` type. `drawTileShapes` now takes either context.
  
  ```ts
  // before
  const draw = (oc: CanvasRenderingContext2D, size: number) => { /* … */ };
  // after
  const draw = (oc: OffscreenCanvasRenderingContext2D, size: number) => { /* … */ };
  createTilePattern({ size: 8, draw });
  ```
  
  <!-- entry: breaking fix api -->

### Minor Changes

- 83e2f66: An image texture's data takes `bitmapAlpha`, so WebGL can store a straight `ImageBitmap`'s texels exactly, as WebGPU does.
  
  `{ source, premultiply: false, bitmapAlpha: 'straight' }` for a bitmap made with `premultiplyAlpha: 'none'` keeps its color wherever alpha is low, such as a distance field in a font atlas. Without it WebGL still sends every bitmap through a 2D canvas, which rounds color under low alpha.
  
  <!-- entry: api fix -->
- 84d0a31: Converting a gradient whose stops lie outside 0 to 1 to a mesh keeps the colors the gradient shows at its edges.
  
  `meshFromStops` and a paint kind's `fromStops` take the ramp's color space as an optional second argument, which `withPaintKind` passes from the paint's `interpolate`.
  
  <!-- entry: fix visual api -->
- 7d42728: A registered paint kind can declare `screenAnchored: true` when its shader reads the screen position, so a retained group painting with it is drawn again through a pan rather than moved.
  
  ```ts
  registerPaintDrawKind({ id: 'app-stripes', screenAnchored: true, bind, programs });
  ```
  
  <!-- entry: api fix -->
- b16c3e1: A new canvas's first frame waits less on shader compiles, which run in the background where the browser offers `KHR_parallel_shader_compile`.
  
  A new renderer starts the programs a first frame of shapes and text draws with (the batch, its build for small text, and the path fill) at once, and returns without waiting for them; the first frame that draws with a program waits only for what is still compiling. `renderer.programsReady()` says, without waiting, whether everything started has finished, so a host can hold its first frame until then rather than block the main thread.
  
  For a backend of your own: `GpuDevice` gains `compilesInBackground`, `GpuProgram` gains `ready()` and `settle()`, and `GpuProgramOptions.attributes` names the attribute locations the source declares, answered before the link.
  
  <!-- entry: rank=5 perf api -->
- 9d33d66: The renderer bakes commands into tile textures it keeps, and a `tile` command draws one, joining the frame's image runs.
  
  `renderer.tiles.bake(commands, size)` draws commands given in a tile's own texel space into a new texture `size` texels a side and answers its `TileTexture`; `{ kind: 'tile', tile, x, y, width, height, source }` draws it bilinearly. `renderer.tiles.release(tile)` returns its texture to a pool, and `bytes`, `count` and `generation` (which moves when a context loss takes every tile) say what is held.
  
  <!-- entry: new api -->
- c6605d7: A `dilate({ radius })` effect grows what a group drew outward by `radius` device pixels, round and antialiased.
  
  Each pixel takes, channel by channel, the most of anything drawn within the radius, so one color grows into a halo of itself. `DILATE_MAX_RADIUS` (32) caps the radius.
  
  ```ts
  effects: dilate({ radius: 2 * dpr })
  ```
  
  <!-- entry: rank=5 new api -->
- 4afc556: `StrokeCommand`, the path command type that `resolveStrokeLengths` is generic over, is exported.
  
  <!-- entry: api -->
- 8c08954: `imageLoader()` returns the loader the image cache loads through now, so a replacement set with `setImageLoader` can hand on what it does not serve.
  
  <!-- entry: api -->
- 94bed61: `markerDrawCommands` takes the stroke's screen spaces as an optional last argument, the `spaces` `resolveStrokeLengths` returns, so a head sized in `{ px }` is built in the screen metric as the renderer builds it.
  
  <!-- entry: api -->
- b764e17: `placedMarkerCommands` gives a stroke's marker heads as the renderer draws them: a head's own paint resolved against its unplaced shape, in a group that places it, so the paint turns with the head.
  
  <!-- entry: api -->
- f34752c: A tile can be baked over several calls: `renderer.tiles.begin(size)` starts one, each `draw` adds to it, and `finish` keeps it.
  
  `begin` answers a `TileBake` holding a multisampled buffer of its own, cleared to transparent; `draw(commands)` draws over it and answers false once the context was lost, `finish()` resolves it into a pooled tile texture as `bake` does, and `cancel()` frees it.
  
  <!-- entry: new api -->
- 06adf72: `warmPrograms()` starts a renderer's first-frame shaders compiling at startup, so a canvas made soon after need not wait on them.
  
  Call it once, as early as the app runs, before the data a canvas waits on arrives. It compiles on a context of its own, which the browser shares with the renderer made later, and lets that context go when the programs finish. It does nothing without WebGL2 or `KHR_parallel_shader_compile`.
  
  ```ts
  import { warmPrograms } from '@weasel-js/renderer';
  warmPrograms();
  ```
  
  <!-- entry: rank=5 perf api -->
- a41cc5d: A blurred drop shadow in a translucent color peaks at that color's alpha, as an unblurred one does.
  
  `dropShadowLayers` takes the shadow color's alpha as an optional fourth argument, default 1, and returns layer opacities that stack to it; `dropShadowCommand` and text frames pass theirs.
  
  <!-- entry: fix visual api -->
- d52f8e7: A stroke with no paint that carries a marker draws its marker heads, as SVG does under `stroke="none"`, on the canvas and in PDF export.
  
  A head painted in its own color is drawn; one painted the line's color (`'line'`) draws nothing. `resolveStroke` now keeps such a stroke rather than reading it as none, and its return type is the new `DrawnStroke`, whose `paint` may be absent. `hasMarker(stroke)` answers whether a stroke carries a marker at any of its places.
  
  <!-- entry: fix visual api behavior -->
- 67059a7: On WebGPU, batched content under a convex clip keeps the row the stencil keeps where a horizontal clip edge crosses pixel centers.
  
  A `GpuDevice` can say which way its rasterizer sends those ties with the optional `limits.horizontalTieUp`; unset keeps WebGL's rule.
  
  <!-- entry: fix visual api -->

### Patch Changes

- cf95c74: An inner or outer stroke on outlined text under a stretched view ends where its length trim says and takes its per-anchor widths as a centered one does, so changing the alignment only moves the stroke across the glyph's edge.
  
  <!-- entry: fix visual -->
- 9ae01f9: An aligned screen-width stroke on outlined text trims as far along each glyph under a stretching view as a centered one.
  
  `strokeToPath` takes a `metric` option: the ribbon is built in that metric's space, as `tessellateStroke`'s `metric` builds it, while a trim and `vertexWidths` stay measured along the path as given.
  
  <!-- entry: fix visual api -->
- 9ae01f9: An aligned screen-width stroke on outlined text draws vertex widths at their world width under a stretching view.
  
  <!-- entry: fix visual -->
- 5e8f382: An inner or outer stroke on a fill with many long, thin triangles falls back to the stencil promptly instead of stalling the frame.
  
  <!-- entry: fix perf -->
- d8c1fed: An inner- or outer-aligned stroke on a path other than a rect meets its marker heads on the canvas with no gap, as `strokeToPath` draws it.
  
  `alignedRibbonStroke` is exported: the centered, doubled stroke such a stroke is cut from, with its markers kept at the stroke's own size.
  
  <!-- entry: fix visual api -->
- dce572c: An inner or outer text stroke on outlined glyphs paints its per-anchor colors, as a centered one does.
  
  <!-- entry: fix visual -->
- 308279c: A baked font atlas with translucent texels draws its glyphs from the field as baked, on WebGL and WebGPU alike.
  
  `registerFont` decodes the atlas with `premultiplyAlpha: 'none'`, and the renderer uploads it as held, so alpha no longer scales the distance field. A `GlyphTextureSink`'s `upload` takes an `ImageBitmap` holding straight texels.
  
  <!-- entry: fix -->
- 00532a8: A batched shape that touches its clip only along an edge draws nothing. A corner lying on a clip edge is no longer staged twice.
  
  <!-- entry: fix -->
- 411d777: A batched mesh mostly cut away by a clip no longer keeps its dropped vertices in the run. Dense meshes beside a clip stay under the per-draw vertex cap and upload only what they draw.
  
  <!-- entry: fix perf -->
- d1649b8: Releasing the last `holdImageBitmaps` hold frees the textures of each bitmap it closes, including any a draw during the hold uploaded again.
  
  <!-- entry: fix -->
- aff6e6d: An open `holdImageBitmaps` hold no longer keeps every bitmap the image cache evicts in the meantime, so decoded memory stays within the cache's budget while an export waits; a bitmap a held draw command still references stays open as before.
  
  <!-- entry: fix perf -->
- aa5cb94: A `chunks` tile pattern scatters at most 262144 chunks, so a dense spec on a large tile draws without hanging.
  
  <!-- entry: fix visual -->
- 3fb8e95: A `chunks` pattern whose chunks are wide enough to cover the tile keeps its `bg` showing through a translucent `color`.
  
  <!-- entry: fix visual -->
- e32081e: A `chunks` tile pattern draws every chunk wide enough to cover the tile, so translucent ones stack as smaller ones do.
  
  <!-- entry: fix visual -->
- 9eab198: A tiled layer clears every tile a `source-in`, `destination-in`, `destination-atop`, or `copy` group reaches, not just those its children cover.
  
  `commandsBounds` counts such a group as reaching everywhere inside its own clip.
  
  <!-- entry: fix visual -->
- 041ce18: An untrimmed stroke made only of zero-length subpaths draws its round or square dots when the renderer clips it from its ribbon.
  
  `clipWindow` takes `undefined` for no trim: the whole ribbon, where `{}` spans no length on such a path.
  
  <!-- entry: fix visual api -->
- e656855: `commandsBounds` pads its box by one device pixel at the `scale` it is given, whatever the units it measures in.
  
  <!-- entry: fix -->
- f9410cb: A `colorMatrix` pushing alpha outside 0 to 1 draws an isolated group the same color as a group drawn in place. Groups with `effects` or a `composite` are isolated too.
  
  <!-- entry: fix visual -->
- cbef73d: Disposing a renderer whose canvas cannot remove event listeners no longer throws. Such a canvas is no longer watched for context loss.
  
  <!-- entry: fix -->
- 4de1754: `cullDrawCommands` keeps a command whose bounds are unknown on one axis, as it already did for both.
  
  <!-- entry: fix -->
- 356ee6b: `cullDrawCommands` keeps or drops a `retain` group whole. A group partly off screen then reuses its retained surface instead of redrawing it every frame.
  
  <!-- entry: fix perf -->
- 9ccf207: A custom fragment shader that defines its own `weasel_main`, `weasel_kitMain`, or `weasel_idOut` compiles and writes ids.
  
  <!-- entry: fix -->
- bf0e6c7: A translucent dots pattern whose dots overlap keeps darkening as its radius grows, rather than turning lighter once a dot covers the tile.
  
  <!-- entry: fix visual -->
- 91a7794: A group that draws nothing but runs an effect without a `reach` is no longer culled, so a generator pass in an empty group paints.
  
  <!-- entry: fix visual -->
- ba260f9: A `writeSubTexture` patch of no texels leaves a mipmapped texture sampling its mipmaps, on WebGL and WebGPU alike.
  
  <!-- entry: fix visual -->
- e9b419a: `frameRect` throws a `RangeError` for a sheet with no whole, positive `columns` and for a negative or fractional index.
  
  <!-- entry: behavior -->
- f2adf53: `renderer.programsReady()` and `warmPrograms()` finish when the WebGL context is lost or restored while shaders are still compiling.
  
  <!-- entry: fix -->
- fe2bdbc: The `testing/glRecorder` context answers `isTexture` for the textures it made and has not deleted.
  
  <!-- entry: fix -->
- 8e99083: A thin world-width stroke on text keeps its width when zoomed far in, instead of thinning in steps or vanishing.
  
  <!-- entry: fix visual -->
- d8c7eaf: An outlined glyph whose contour lies far from its pen, as a custom outline parser can produce, draws at its authored offset rather than beside the pen.
  
  <!-- entry: fix visual -->
- fe1d140: A glyph page whose texture fails to allocate claims nothing, so a later upload under its id makes the texture afresh.
  
  <!-- entry: fix -->
- 07d7525: An image uploaded under the id of a glyph page no longer overwrites the page's glyphs; the renderer warns that the id names both.
  
  <!-- entry: fix visual -->
- 36139b4: A dynamic glyph page whose id an image already holds leaves the image's pixels alone and warns, rather than patching glyph texels into it.
  
  <!-- entry: fix visual -->
- c2bdd08: A gradient atlas whose texture fails to allocate tries again on the next gradient, rather than drawing every later gradient into no texture.
  
  <!-- entry: fix -->
- 9f09179: Gradients whose stops have `offset` and `color` getters each draw their own colors, rather than the first such gradient's.
  
  <!-- entry: fix visual -->
- 63e9b90: Gradients whose stop lists differ only in a NaN or infinite offset each draw their own ramp, rather than sharing whichever was drawn first.
  
  <!-- entry: fix visual -->
- 63d92a9: A gradient fading out to a transparent stop no longer tints the fade with the transparent stop's color.
  
  The ramp atlas now holds premultiplied texels, so `buildGradientRamp` returns premultiplied RGBA, and the ramp a registered paint kind gets from `ramp()` is premultiplied too: a kind's shader that reads its color straight divides by alpha first, as it does for a texture from `createTexture`.
  
  <!-- entry: fix visual behavior -->
- ab4415d: Small text drawn under a shear or a synthetic oblique keeps its small-text coverage correction.
  
  <!-- entry: fix visual -->
- a24b1a0: Color matrices can be composed safely in place.
  
  <!-- entry: fix visual -->
- a24b1a0: Custom text paints receive the measured bounds of the text.
  
  <!-- entry: fix visual -->
- a24b1a0: Retained draw groups use current opacity when they return to view.
  
  <!-- entry: fix visual -->
- a24b1a0: Text gradients use finite bounds with an unlimited alignment width.
  
  <!-- entry: fix visual -->
- a24b1a0: Text command builder results can be passed directly to the in-place refill API.
  
  <!-- entry: fix -->
- a24b1a0: The texture registry documentation explains how unregistering affects owned textures.
  
  <!-- entry: fix -->
- a24b1a0: Text gradients refresh their bounds when an asynchronous font loads.
  
  <!-- entry: fix visual -->
- a24b1a0: Text paint bounds include both sides of automatically directed paragraphs.
  
  <!-- entry: fix visual -->
- a24b1a0: Retained text bounds include large glyph overhangs.
  
  <!-- entry: fix visual -->
- a24b1a0: Large retained text layers can collect their refill commands without throwing.
  
  <!-- entry: fix -->
- a24b1a0: Adjacent tiles meet cleanly at fractional pixel boundaries.
  
  <!-- entry: fix visual -->
- a24b1a0: Renderer warm-up releases linked programs without relying on the optional extension.
  
  <!-- entry: fix -->
- a24b1a0: Rotated text bounds include horizontal decorations.
  
  <!-- entry: fix visual -->
- 7b4dd58: A hatch or crosshatch with an infinite line width draws no lines, and SVG export no longer writes infinite line ends for it.
  
  <!-- entry: fix -->
- 46dfacc: A translucent hatch or crosshatch wider than its spacing darkens evenly where its lines overlap, with no lighter bands at the tile seams.
  
  <!-- entry: fix visual -->
- 59d2a1d: Batched content under a polygon clip no longer paints the last column of a 16384-pixel-wide canvas the clip excludes. It matches a stencil-clipped draw there.
  
  <!-- entry: fix visual -->
- 18b1cb6: A group whose `colorMatrix` pushes alpha outside 0 to 1 is picked by the alpha it is drawn at.
  
  <!-- entry: fix -->
- 8098bd1: `renderIds` frees the text-layer buffers earlier id frames built and no longer draw, so a renderer asked only for ids no longer holds every text array it was given.
  
  <!-- entry: fix -->
- 23c85f6: A custom fragment shader writes ids when its color output shares a line with another statement. So does one with a helper's `out` parameter on a line of its own.
  
  <!-- entry: fix -->
- 577704c: An image drawn through a renderer after `dispose` is uploaded again instead of binding its deleted texture.
  
  <!-- entry: fix -->
- 85891f4: Renderers made and dropped without `dispose` no longer leave an entry each behind in the image cache's module-level registry.
  
  <!-- entry: fix -->
- 9fa3600: An image cache that uploads again after `dispose` is reached by `releaseImageSource` and the latest-frame query again.
  
  <!-- entry: fix -->
- 70b51b4: An image loader that answers two `src`s with the same `ImageBitmap` keeps it drawing under the other `src` when one is released or dropped from the cache, closing it only once neither holds it.
  
  <!-- entry: fix -->
- 79a0def: Changing a renderer's image minification, or restoring a lost context, no longer lets the image budget release bitmaps that are on screen before the next frame draws.
  
  <!-- entry: fix -->
- 241cbf4: A disposed renderer, or one whose context was lost, no longer keeps a texture record alive for every image source that outlives it.
  
  <!-- entry: fix -->
- b22955a: A renderer dropped without `dispose()` no longer keeps its WebGL context and image textures alive, and stops limiting other renderers' image size.
  
  <!-- entry: fix -->
- 8387b47: An image whose `setImageLoader` loader throws rather than rejecting fails instead of loading forever. `imagePending`, `imageLoadsSettled`, and `retryImage` see it.
  
  <!-- entry: fix -->
- b2333f8: An image pattern inside a retained group appears once its picture decodes, rather than staying blank until something else redraws the group.
  
  <!-- entry: fix visual -->
- 1d267a8: An image pattern of a `bitmapSrc` bitmap holds it only as long as an image node would, so a dropped video frame is freed.
  
  <!-- entry: fix perf -->
- 6415227: An SVG image pattern stays sharp at its tile size when an image node draws the same picture smaller.
  
  <!-- entry: fix visual -->
- a1462fc: An isolated group whose color matrix adds alpha claims picking ids only where its children painted, matching what it draws, rather than across the empty rest of its buffer.
  
  <!-- entry: fix -->
- 34f0286: A color matrix with a bias on an isolated group, or a group with effects, tints only the pixels its children painted, as it does on a plain group, rather than filling the rest of the group's offscreen buffer.
  
  <!-- entry: fix visual -->
- 5397eed: A renderer whose WebGL context is lost releases the images it last drew. It also stops capping other renderers' image texture size, even if the context never comes back.
  
  <!-- entry: fix -->
- 3539c28: A stroke draws the marker it names when one registered marker's key is another's followed by `@`, or contains `|`.
  
  <!-- entry: rank=-5 fix visual -->
- 378db2d: A marker head with its own tile fill, first drawn before the tile could rasterize, draws that fill once it can.
  
  <!-- entry: fix visual -->
- b332bc0: A trimmed stroke drawn under a clip uses its own trim, even when its mesh was uploaded earlier without one or for another shader.
  
  <!-- entry: fix visual -->
- 7e2a7c9: A disposed renderer no longer keeps a GPU resource record alive for every mesh that outlives it.
  
  <!-- entry: fix -->
- 27ca0cf: A renderer drawn after `dispose` uploads its meshes again instead of binding deleted buffers, and a second `dispose` frees what that drawing uploaded.
  
  <!-- entry: fix -->
- 84d0a31: Converting a gradient with no stops to a mesh gives a transparent mesh, as the gradient itself paints, instead of an opaque black one.
  
  <!-- entry: fix visual -->
- 3201910: A mesh gradient takes its group's color matrix, so a grayscale or tinted group recolors it as it does every other paint.
  
  <!-- entry: fix visual -->
- a0c6c51: A mesh far from the origin keeps its handles apart, so moving one moves only the points it stands for.
  
  <!-- entry: fix -->
- f7ecbdc: A mesh paint read with its patch list, or a patch's point or color list, missing draws its remaining patches instead of throwing.
  
  <!-- entry: fix -->
- f7ecbdc: A mesh patch with a non-finite coordinate is skipped, so the mesh's other patches still draw.
  
  <!-- entry: fix visual -->
- 6e7d7c7: `MeshGradientPaint`'s fields are readonly: a mesh paint is not changed once drawn, since the renderer keeps its bake per paint object, so new patches or a new `interpolate` go in a new paint.
  
  Code that assigned to `patches`, `interpolate` or `units` in place, which left the old bake on screen, now fails to typecheck; build a new paint with the change instead.
  
  <!-- entry: fix -->
- 8210d1c: `patchBounds` throws a `RangeError` when `steps` is not a positive whole number, rather than returning an infinite box or never returning.
  
  <!-- entry: fix -->
- e87ba13: A translucent mesh patch draws over the patches before it instead of replacing them where they overlap.
  
  <!-- entry: fix visual -->
- 662ccea: A new mesh drawn twice in its first frame shares one upload freed at frame end, rather than one that waits on garbage collection.
  
  <!-- entry: fix perf -->
- 9172db6: A mesh whose re-upload with a new attribute fails keeps drawing from its previous upload, rather than from buffers already deleted.
  
  <!-- entry: fix -->
- f0e0c67: Moving a mesh corner with a handle kept from an earlier move carries its controls by the corner's actual step, so they keep their offsets from it.
  
  <!-- entry: fix -->
- a0c6c51: Dragging a control on an edge two mesh patches share moves the matching control of both patches, even where the edge's two controls sit at one point, so the edge stays joined.
  
  <!-- entry: fix -->
- c0b2599: A mesh paint drawn in a flattened frame, which paints nothing, no longer bakes a texture or evicts the bakes of meshes on screen.
  
  <!-- entry: fix perf -->
- 87e3f78: Converting a mesh back to a gradient keeps a hard edge between two bands whatever order their patches are stored in.
  
  <!-- entry: fix -->
- 94f4a56: A mesh gradient fixed to the screen, or to its node, stays that way through an SVG export and import.
  
  <!-- entry: fix data -->
- 3201910: A mesh gradient smaller than a ten-thousandth of a unit across draws its whole bake inside its own edges, rather than stretching it and painting past them.
  
  <!-- entry: fix visual -->
- 8e2970c: A mesh gradient blends toward a transparent corner the way a linear gradient blends toward a transparent stop, so converting a gradient to a mesh keeps its colors.
  
  <!-- entry: fix visual -->
- 65656fe: `meshGradientXml` escapes the id and colors it writes into attributes, so an id holding `&` or a quote still makes well-formed SVG.
  
  <!-- entry: fix -->
- 65656fe: A mesh paint exported to SVG keeps its shape however small it is, rather than rounding a mesh narrower than a millionth of a unit to a line.
  
  <!-- entry: fix data -->
- d52f2a3: Small text sharing a paint and face with larger text in one text command gets the same edge coverage it gets drawn alone.
  
  <!-- entry: fix visual -->
- f6184e0: Outlined and stroked text redraws with the new glyph shapes after `registerShaper` swaps in a different shaping engine.
  
  <!-- entry: rank=30 fix visual -->
- 1712039: Outlined text whose glyphs have open contours follows `setDefaultOpenFill` when the rule changes, in its fill and in an inner or outer stroke, as path fills do.
  
  <!-- entry: fix visual -->
- b403047: Outlined text reads a stroke's `vertexWidths`, and a trim edge given as `{ length }`, in world units, as it reads `width`, so they no longer grow with the font size.
  
  <!-- entry: fix visual -->
- 115db86: A paint-kind loader that fails after being displaced no longer logs or rejects `warmPaintKinds`. The live loader answers, and the displaced one loads again if it is uncovered.
  
  <!-- entry: fix -->
- 115db86: A second paint-kind loader declared over one that already loaded is called on the next lookup. The first loader's kind is removed.
  
  <!-- entry: fix -->
- 115db86: A paint-kind loader that throws synchronously counts as a failed load, reported once. Lookups of its kind no longer throw.
  
  <!-- entry: fix -->
- d1274f2: A paint kind loader uncovered by disposing the loader that displaced it loads its kind again, so the kind's paints draw.
  
  <!-- entry: fix visual -->
- 115db86: A paint-kind lookup asks the loader's `has` whether its kind has landed, as `warmPaintKinds` does. A loader keeping its own registry loads exactly when that registry lacks the kind.
  
  <!-- entry: fix -->
- 2eac252: A paint kind declaring a program that `registerProgram` holds with other source throws `ExtensionConflictError`.
  
  It no longer replaces that program, or deletes it when the kind is disposed.
  
  <!-- entry: fix -->
- 115db86: `warmPaintKinds` rejects when a kind's loader is disposed mid-load and nothing else registers the kind. It used to resolve with the kind missing.
  
  <!-- entry: fix -->
- fec2de5: When a paint kind's `onRelease` callback throws, the renderer still frees every other paint kind's resources before passing the error on.
  
  <!-- entry: fix -->
- a5bff4a: A minified render target shows what the latest pass drew, not the image its mipmaps were last made from, on WebGPU and WebGL.
  
  <!-- entry: fix visual -->
- d819693: A pattern fill whose texture id and image were first uploaded as a font atlas no longer changes the pixels of a draw already batched under that id.
  
  <!-- entry: rank=-5 fix visual -->
- 97eb15e: A tile paint carrying fields of its own, such as a back-reference or a `toJSON` method, draws its own tile rather than failing.
  
  <!-- entry: fix -->
- a7b61a2: A pattern tile that cannot rasterize is no longer retried on every draw after its texture was evicted. It is tried again once a new `OffscreenCanvas` is installed.
  
  <!-- entry: fix perf -->
- a7b61a2: A pattern tile with a `NaN` or infinite field draws the same after its texture is evicted and rebuilt. It no longer shares a texture with a spec holding `null` there.
  
  <!-- entry: fix visual -->
- 413aef2: A tile pattern that failed before `OffscreenCanvas` existed draws once it does, even after another pattern fails first.
  
  <!-- entry: fix visual -->
- aa991ac: A dash on a `{ px }` stroke measures its pixel length on screen at every zoom and font size, on paths and outlined text alike, rather than stretching with the width's snapped scale.
  
  <!-- entry: fix visual -->
- e20af40: A gradient with a color that fails to parse no longer makes another gradient draw with its colors once the ramp atlas is full.
  
  <!-- entry: fix visual -->
- 73c0571: `readPixels` decodes its rows with the rect it was called with, even when the caller changes that rect object before the read settles.
  
  <!-- entry: fix -->
- a49dc43: `createTarget` throws for a multisampled target with `ids`, which neither backend could draw into.
  
  <!-- entry: fix behavior -->
- e65570e: A registered `HTMLImageElement` that loads a new `src` in place draws its new pixels once the load completes.
  
  <!-- entry: fix visual -->
- 2826a9e: `lastFrameStats()` counts the closing draw toward the span holding the last command, not an empty span after it.
  
  <!-- entry: fix -->
- 2826a9e: A `render` span reaching past the frame's last command no longer stops the frame; it is cut to fit, with a warning.
  
  <!-- entry: fix -->
- 4af8a41: Blurred source-in groups include offscreen shapes that blur into view.
  
  <!-- entry: fix visual -->
- 67f039f: `paintToBoundsUnits` returns a gradient or pattern already in `'bounds'` units unchanged, rather than dividing it by the box a second time.
  
  <!-- entry: fix -->
- 9dcf36f: A GPU device's `writeBuffer` throws a `RangeError` for a source range past the end of its typed-array view.
  
  <!-- entry: fix -->
- 638dcb0: A `chunks` pattern whose chunks are wider than its tile repeats them without seams.
  
  <!-- entry: fix visual -->
- 4af8a41: Custom shaders clear their sampler when its texture handle has been unregistered.
  
  <!-- entry: fix visual -->
- 375e578: A curved clip on a scaled group with effects, or one given its stencil bit under a scaled child, no longer lets later clipped content paint in a thin sliver outside it.
  
  <!-- entry: fix visual -->
- 4e631e7: `dispose()` frees a renderer's GPU resources even when a paint kind's release throws, then rethrows the error.
  
  <!-- entry: fix -->
- f01809e: Disposing a renderer frees the vertex arrays its custom shader commands and effect passes drew the shared quad with, so a WebGL context that outlives the renderer no longer holds them.
  
  <!-- entry: fix -->
- 638dcb0: A `dots` pattern whose dots are wider than half the tile draws them whole across the tile's edges instead of cut off at each seam, in the canvas and in SVG.
  
  <!-- entry: fix visual -->
- f771b37: A group with effects whose buffer would pass the device's largest texture keeps every visible pixel, giving up only off-screen pixels its effects read, rather than cutting off content at the right or bottom edge.
  
  <!-- entry: fix visual -->
- 681d7b2: A renderer whose construction fails on a GPU allocation deletes the programs and buffers it had already made.
  
  <!-- entry: fix -->
- ad496e5: A frame that throws under a clip clears its stencil, so a later draw on a shared canvas or tile is not clipped by it.
  
  <!-- entry: fix -->
- 0bf436f: A solid with opacity past 1 inside a faded group draws at the same alpha whether or not it joins a batched run: its own alpha is clamped to 1 before the group's applies.
  
  <!-- entry: fix visual -->
- 912003a: A frame that throws no longer leaks the temporary meshes it uploaded; the next frame frees them.
  
  <!-- entry: fix -->
- eed4fe7: `new WeaselRenderer` throws when `canvas` is given beside a `gl` from a different canvas, where it sized one canvas and drew to the other.
  
  <!-- entry: fix behavior -->
- 6926c49: `renderIds` reports no id where a `destination-out` or `destination-in` group erased what was beneath it, and never reports the erasing group's own id.
  
  <!-- entry: fix -->
- b200219: Changing image minification while the WebGL context is lost no longer caps `maxImageTextureSide()`.
  
  <!-- entry: fix -->
- 0b4b704: A group whose every effect names a program that was never registered draws its children straight through, each faded by the group's alpha on its own, as a group with no effects does.
  
  <!-- entry: fix visual -->
- 4af8a41: Nested effect groups that replace pixels cover their enclosing offscreen buffer.
  
  <!-- entry: fix visual -->
- dd7cec5: On a canvas whose device size rounds its width and height apart, a registered paint's `spaceToDevice`, text painted through a paint scratch, and image minification measure y by the vertical device scale.
  
  <!-- entry: fix -->
- a14c79f: A tile pattern that could not rasterize is drawn once an `OffscreenCanvas` becomes available, and tiles that fail no longer push working ones out of the pattern cache.
  
  <!-- entry: fix -->
- 5c9378e: A built-in pattern tile unregistered with `unregisterTexture` has its bitmap closed when the tile is rebuilt or evicted, rather than left for garbage collection.
  
  <!-- entry: fix -->
- 4af8a41: Small shapes remain pickable wherever they touch a requested pixel at low display scales.
  
  <!-- entry: fix -->
- 4af8a41: Point picking follows the actual backing-store size at fractional display scales.
  
  <!-- entry: fix -->
- d5eb75f: Text with no pose maps a `'bounds'` gradient or pattern onto its own box.
  
  The box is the text's position, its `width` (or a finite `maxWidth`) and its `height`, each measured from the laid-out text where it is not given.
  
  <!-- entry: fix visual -->
- fe7e3cb: `WeaselRenderer.programsReady()` counts a WebGL program whose link failed as finished every time, as WebGPU does, rather than throwing once. The frame that draws with it throws its `ShaderCompileError`.
  
  <!-- entry: fix -->
- e8a3239: `programsReady()` answers false while the program `renderIds` started compiling is still pending.
  
  <!-- entry: fix -->
- 4af8a41: Picking-only renderers release unused GPU buffers as the drawing size changes.
  
  <!-- entry: fix -->
- 4af8a41: The renderer restores its drawing state after an offscreen group throws.
  
  <!-- entry: fix -->
- 4af8a41: Effect buffers return to the GPU pool when drawing an effect throws.
  
  <!-- entry: fix -->
- 4e631e7: A restored WebGL context is rebuilt in full even when a paint kind's release throws, then the error is rethrown.
  
  <!-- entry: fix -->
- 5117871: A retained group drawn straight through while panned by fractions of a pixel gives up its surface when another group needs the room, as one that cannot move with the view already did.
  
  <!-- entry: fix -->
- 2a75d7b: A retained group inside a group with effects inside another retained group draws straight through, rather than wiping what the outer retained group had drawn so far.
  
  <!-- entry: fix visual -->
- d29fb5f: A custom shader command takes its enclosing groups' `alpha` and `colorMatrix`, so it fades and recolors with them as every other draw does, whether or not the group is isolated.
  
  <!-- entry: fix visual -->
- 4af8a41: Short linear gradients look the same in batched and direct draws.
  
  <!-- entry: fix visual -->
- cd2b3c0: An image texture uploaded with `premultiply: false` holds straight texels on both WebGL and WebGPU, whatever kind of `ImageBitmap` it came from.
  
  WebGL used to store a bitmap's texels as the bitmap held them, so a default (premultiplied) bitmap stayed premultiplied. WebGPU premultiplied every bitmap, so one made with `premultiplyAlpha: 'none'` came out premultiplied there only. `premultiply` now says what the texture holds on both backends. A bitmap that already holds premultiplied texels loses a little precision at low alpha when straightened, as it does in any browser.
  
  <!-- entry: fix visual -->
- 92de610: A text layer whose text is rewritten with `textCommandFromRunsInto` is culled by where its new text lies.
  
  <!-- entry: fix visual -->
- da99fd9: A text run's stroke whose paint cannot be drawn draws nothing and no longer widens the text's bounds, as a path's does.
  
  <!-- entry: fix -->
- 7dc39e7: A multi-call tile bake that fails as it starts frees the buffer it drew in, rather than holding it until the renderer is disposed.
  
  <!-- entry: fix -->
- b04418e: `createTilePattern` rounds a fractional `size` to whole pixels and hands `draw` the rounded size, so a tile repeats at the period its canvas holds.
  
  <!-- entry: fix visual -->
- bbfe2fc: Baked tiles keep at most 16 freed textures for reuse across every tile size together.
  
  A tiled layer whose tile size changes with zoom no longer holds GPU memory for each size it has used.
  
  <!-- entry: fix -->
- 102a17e: On WebGL, a custom shader's uniform takes a typed array of any number class: a `Uint32Array` for a `float[2]` uniform, for one, is written as floats, as WebGPU already did.
  
  <!-- entry: fix -->
- 5abdf31: `warmPrograms` lets its WebGL context go when setting up its programs fails, so it no longer holds one of the page's few live contexts for good.
  
  <!-- entry: fix -->
- 115e03f: The renderer's one-time warnings no longer hold memory for the life of the page.
  
  They keep nothing in production, and in development only the latest few hundred, so a warning keyed on document data, such as an unreadable mesh color, cannot grow without bound.
  
  <!-- entry: fix -->
- c571784: On WebGL, a `createTexture` whose upload throws frees the texture it had made.
  
  <!-- entry: fix -->
- 613c6cc: On WebGL, a shader program first used while the context is lost draws nothing until the restore, rather than throwing out of the frame.
  
  <!-- entry: fix -->
- 613c6cc: On WebGL, a shader program whose fragment stage the context refuses frees the vertex stage it had made.
  
  <!-- entry: fix -->
- a6aeb1f: On WebGL, reading back a canvas whose context lacks `preserveDrawingBuffer` warns in development, since a late read answers zeros.
  
  <!-- entry: fix -->
- c95d948: On WebGL, programs built after a context restore compile in the background again where the browser offers it, without logging a WebGL error while they do.
  
  <!-- entry: fix -->
- 245d2b2: On WebGL, a shader's sampler that nothing set samples transparent black, as on WebGPU, not whatever another draw left on unit 0.
  
  <!-- entry: fix visual -->
- c571784: On WebGL, a draw after a texture upload that threw samples the textures it was given, not the one the upload left bound.
  
  <!-- entry: fix visual -->
- af1294b: A target resolved into after its color was mipmapped samples the new image when minified, on WebGL and WebGPU alike.
  
  <!-- entry: fix visual -->
- c6f2d39: A retained group redraws once an `ImageBitmap` it draws is closed, so the closed image disappears there as it does when drawn directly.
  
  <!-- entry: fix visual -->
- 4e700d2: A retained group redraws when the program on its own uniform-free `Effect` is swapped in place, rather than showing the old effect.
  
  <!-- entry: fix visual -->
- d7f4ebd: On a canvas whose CSS size is fractional, retained groups and effect buffers measure each axis by its own device scale, so a retained surface no longer cuts off content near the bottom or reuses its pixels at the wrong vertical alignment after a pan.
  
  <!-- entry: fix visual -->
- ab02858: A retained group redraws a text that `textCommandFromRunsInto` rewrote in place, rather than compositing its old pixels.
  
  <!-- entry: fix visual -->
- aa2d584: A retained group panned a long way is drawn again when its clip moved by a visibly different amount, rather than reusing pixels the clip no longer allows.
  
  <!-- entry: fix visual -->
- e811dfe: A retained group redraws its marker heads once `registerMarker` overrides the marker they use, rather than showing the old ones.
  
  <!-- entry: fix visual -->
- b3ed4ef: A retained group panned on a viewport near the GPU's largest texture side keeps to the viewport instead of asking for a surface wider than the device can hold.
  
  <!-- entry: fix visual -->
- 8067449: A retained path whose marker head paints in screen units is drawn again through a pan, so the head's gradient stays anchored to the screen as it does when drawn directly.
  
  <!-- entry: fix visual -->
- 9b5fa58: A retained group holding a custom shader that reads `gl_FragCoord` without `u_fragOrigin` is drawn straight through rather than retained, so its pattern no longer restarts every 1024 device pixels.
  
  <!-- entry: fix visual behavior -->
- e2284f4: A retained surface composited from its kept pixels no longer holds its scratch buffer while other retained groups redraw, so a large multisampled scratch is freed once only single-sampled surfaces redraw.
  
  <!-- entry: fix perf -->
- 5aec88a: A retained group redraws once a baked tile among its children is released, so the released tile disappears there as it does everywhere else.
  
  <!-- entry: fix visual -->
- 3380c01: A retained group redraws when its effect's overlapping uniform writes, such as `u_weights` and `u_weights[0]`, come in a different order.
  
  <!-- entry: fix visual -->
- 9934102: The `dot`, `circle` and crow's-foot zero heads stay round at any size, flattened to the stroke's flatten tolerance.
  
  A marker's `path` receives that tolerance as `MarkerCtx.tolerance`, and `markerShape` takes it as an optional fourth argument.
  
  <!-- entry: fix visual api -->
- 7364ab0: A `setSampling` change that gives a setting as `undefined` keeps that setting, on WebGL and WebGPU alike.
  
  <!-- entry: fix -->
- f851c32: `setTexture` throws a `RangeError` for an index outside the sampler it names, on both backends. On WebGL it used to replace another sampler's texture.
  
  <!-- entry: fix behavior -->
- 91a7794: Culling and retained layers bound a custom shader by its WGSL as well as its GLSL. A WGSL vertex stage or fragment-position read is no longer clipped on WebGPU, and a WGSL-only program on the kit's vertex stage is bounded by its `bounds`.
  
  <!-- entry: fix visual perf -->
- 107f384: A registered paint drawn after a shader command on the same program draws with its own projection, model, and color bias rather than the ones the shader command set.
  
  <!-- entry: fix visual -->
- 897da19: A registered shader whose preprocessor branches give a struct member different array sizes gets a uniform location for every slot of the larger one.
  
  <!-- entry: fix -->
- a41cc5d: A blurred drop shadow cast by a small box reaches its full color at its center, as a larger box's does.
  
  <!-- entry: fix visual -->
- 01f463f: A registered texture drawn from a command list built before its `unregister` is freed on the next frame, rather than held until the texture registry next changes.
  
  <!-- entry: fix -->
- 2f93fdf: `GpuDevice.writeTexture` throws a `RangeError` rather than resize a target's color or ids texture, on both backends. Make a target of the new size instead.
  
  <!-- entry: fix behavior -->
- 93a1c20: A text command with a `'bounds'` paint builds however many lines its text lays out to.
  
  <!-- entry: fix -->
- 39c2acf: A `'bounds'` gradient or pattern on centered or right-aligned text with no `width` spans the line where it is drawn, rather than starting at `x`.
  
  <!-- entry: fix visual -->
- 62072ec: A text layer whose labels lie far apart draws each one at its true shape, rather than collapsing glyphs of labels far from the first one.
  
  <!-- entry: fix visual -->
- aa6572e: A cached text layer keeps drawing from its own font's atlas after the text cache recycles the layout it was built from.
  
  <!-- entry: fix visual -->
- 29cfb29: A text layer keeps drawing instanced when large text in a face without outlines shares a text command with smaller text in a face that has them.
  
  <!-- entry: fix perf -->
- 2b528dd: A text layer holding small text after larger text in the same paint and face draws the small glyphs with the coverage they need.
  
  <!-- entry: fix visual -->
- 0106266: Stroked text keeps its stroke when `textOutlineMinScreenSize` is `Infinity`, drawn from the face's outlines as at any finite threshold.
  
  <!-- entry: fix visual -->
- 23a2a7e: A centered stroke on outlined text draws its per-anchor `vertexColors`, as the same stroke on a path does, rather than painting the whole outline in the stroke's own paint.
  
  <!-- entry: fix visual -->
- d090c03: A registered texture whose id matches a font atlas's warns in development, and each one draws with its own pixels rather than the other's.
  
  <!-- entry: fix -->
- 2dfb385: `GpuDevice.writeSubTexture` throws a `RangeError` on both backends for a patch past the texture or short of bytes.
  
  <!-- entry: fix -->
- cb7acd4: A mipmapped texture rewritten or patched through `GpuDevice` no longer shows its old image when drawn zoomed out.
  
  It samples its top level alone until `generateMipmaps` runs again.
  
  <!-- entry: fix visual -->
- 86f9cf2: A tile bake whose draw setup throws, as when a built-in program fails to compile, ends the GPU pass it opened rather than leaving it open.
  
  <!-- entry: fix -->
- b354456: A tile baked over several calls frees its own scratch buffer when `finish` throws keeping the tile, rather than holding it until the renderer is torn down.
  
  <!-- entry: fix -->
- 5966e71: `tiles.bake` and `tiles.begin` throw a `RangeError` for a tile side past the device's largest texture, rather than returning a tile that holds no image.
  
  <!-- entry: fix -->
- c82db21: A renderer used only to bake tiles frees the GPU textures of image sources that were garbage-collected, rather than holding them until its next `render`.
  
  <!-- entry: fix -->
- 63deb14: A tile bake frees the effect buffers it made as it ends, and takes back one a throw left borrowed, so baking tiles of changing sizes no longer piles them up.
  
  <!-- entry: fix -->
- 63deb14: A tile bake frees the text-layer buffers it built as it ends, so a renderer that only bakes tiles no longer holds every baked tile's text.
  
  <!-- entry: fix -->
- 2ce4ffe: A retained group split into tiles hands each redraw the same culled copies of its nested groups as the last one.
  
  <!-- entry: internal -->
- 2434aa8: A built-in tile pattern with an infinite `size` draws nothing, as a `createTilePattern` tile does, not a 2048-pixel tile.
  
  <!-- entry: fix visual -->
- 2434aa8: `tileGeometry` returns no shapes for a tile size holding no whole pixel, so a negative-size chunks tile scatters nothing.
  
  <!-- entry: fix perf -->
- de500b5: Where there is no `OffscreenCanvas`, `createTilePattern` returns `null` without creating a canvas or calling `draw`.
  
  <!-- entry: fix perf -->
- ecf07b4: `createTilePattern` draws a 1-pixel tile for a `size` that rounds to 1, such as `0.6`.
  
  <!-- entry: fix -->
- 97715e0: A tile pattern larger than 2048 pixels draws and exports at 2048, rather than allocating a canvas its full size.
  
  <!-- entry: fix visual -->
- 189db8b: A tile bake that fails while resolving frees the texture it was resolving into, rather than holding it until the renderer is disposed.
  
  <!-- entry: fix -->
- 7ee813a: A retained-tile bake that fails to resize its scratch buffer no longer leaves a deleted buffer behind for the next bake to draw into.
  
  <!-- entry: fix -->
- 63adffb: `createUploadTracker` from `@weasel-js/renderer/testing/vertexUploads` reports only uploads to `ARRAY_BUFFER`, so a float upload to another buffer target no longer shows up as vertex data or throws.
  
  <!-- entry: fix -->
- 422a5a1: `vignette({ feather: 0 })` draws a hard edge on every GPU, where its falloff was undefined.
  
  <!-- entry: fix visual -->
- f92f73b: `vignette` with a `feather` of 0, or one too small to register, draws a defined hard edge rather than whatever the GPU makes of an empty falloff.
  
  <!-- entry: fix visual -->
- 74570bc: A WebGL renderer made from a `canvas` reads the canvas back as its last frame left it, even after the browser has shown it.
  
  <!-- entry: fix -->
- db93532: On WebGL, a shader still holding a deleted texture reads transparent black, as on WebGPU. It used to read whatever texture last held its slot.
  
  <!-- entry: fix visual -->
- 47fc20a: On a shared WebGL context, a sampler object other code leaves bound no longer overrides the renderer's texture filtering and wrapping.
  
  <!-- entry: fix visual -->
- 828e3c4: A WebGL renderer sharing a context draws correctly after another user left a blend equation or rasterizer state set.
  
  <!-- entry: fix visual -->
- ceb2c5d: On WebGL, a program first used after the context is lost draws nothing instead of throwing a `ShaderCompileError` with an empty log.
  
  <!-- entry: fix -->
- 271865e: On WebGL, a `mipmap: true` texture with no mipmaps yet, or resized since they were made, draws its image as on WebGPU, not black.
  
  <!-- entry: fix visual -->
- d944d7f: A WebGL target asked for one sample a pixel is single-sampled with a color texture to sample, as on WebGPU.
  
  <!-- entry: fix -->
- 925f8c5: On WebGL, a draw or stencil clear inside a pass lands in that pass's target after a read-back or a new target made mid-pass, as on WebGPU.
  
  <!-- entry: fix visual -->
- f631fdd: A WebGL program deleted while it was still compiling in the background frees its shaders too.
  
  <!-- entry: fix -->
- 219ff37: On WebGL, a program's `has` answers true for a uniform array it looked up, as it does on WebGPU.
  
  <!-- entry: fix -->
- 954de3e: An image uploaded into an `r8` texture on WebGL keeps its red channel, as on WebGPU, and later partial writes to the texture land.
  
  <!-- entry: fix -->
- 2b4cbfd: `readIds` on a WebGL target made without ids answers zeros, no id, as WebGPU does, rather than its colors read as ids.
  
  <!-- entry: fix -->
- e6f20ae: WebGL `readCanvas`, `readIds`, and picking read correct pixels after another user of the context left pack state set.
  
  <!-- entry: fix -->
- 139fd3e: On WebGL, resolving into a target made with `ids: true` leaves its pick ids in place, so `readIds` still reads ids afterward.
  
  <!-- entry: fix -->
- 7a3b8fb: On WebGL, a draw sampling the target it draws into reads that texture as unset, as on WebGPU, instead of being dropped.
  
  <!-- entry: fix visual -->
- ec34f47: A WebGL renderer sharing a context antialiases as its canvas does, even after another renderer drew offscreen into it.
  
  <!-- entry: fix visual -->
- 19f1ea4: On WebGL, clips and even-odd fills draw correctly on a context whose other user left a nonzero stencil clear value set.
  
  <!-- entry: fix visual -->
- 77b1bd7: A WebGL geometry whose vertex buffer has stride 0 and several attributes reads them interleaved, as WebGPU does.
  
  <!-- entry: fix -->
- 1bd0af2: A WebGL program's ranged uniform write of no numbers writes nothing, as on WebGPU, rather than the rest of the array.
  
  <!-- entry: fix -->
- fe2bdbc: On WebGL, a texture slot with nothing to read reads transparent black, as on WebGPU, rather than opaque black. That is a slot with no texture set, or one holding the target being drawn into.
  
  <!-- entry: fix visual -->
- b5ac805: A WebGL texture uploaded between frames ignores unpack state another library sharing the context left set.
  
  <!-- entry: fix visual -->
- 7c01eb4: On WebGL, `writeBuffer` with a `length` of 0 writes nothing, as it does on WebGPU.
  
  <!-- entry: fix -->
- 5c558d9: On WebGPU, setting an array uniform by an element's name, like `u_ripples[2]`, writes from there to the array's end, as WebGL does.
  
  <!-- entry: fix -->
- 784093b: On WebGPU, a custom vertex with `w` other than 1 lands where its viewport asks when the viewport reaches past the target.
  
  <!-- entry: fix visual -->
- a23f9eb: On WebGPU, a target's color emptied by `writeTexture` during its pass takes the rest of that pass's draws, as on WebGL.
  
  <!-- entry: fix visual -->
- 135947f: On WebGPU, a render target with a zero width or height no longer makes the rest of the frame's drawing fail.
  
  <!-- entry: fix visual -->
- 184968a: On WebGPU, a texture write that throws, as a cross-origin image without CORS does, leaves the texture's previous image.
  
  <!-- entry: fix -->
- 184968a: On WebGPU, creating a texture from an image that cannot be uploaded frees its GPU memory at once.
  
  <!-- entry: fix -->
- 51b6d6b: On WebGPU, a custom shader holding a freed texture samples it as unset, as WebGL does, instead of failing the frame's drawing.
  
  <!-- entry: fix visual -->
- c18ced7: On WebGPU, a target whose color or ids texture has had mipmaps generated still draws, into level 0, rather than failing its next pass.
  
  <!-- entry: fix -->
- 6f9da96: On WebGPU, mipmaps of an odd-sized texture average every texel above them, so thin edge features no longer vanish.
  
  <!-- entry: fix visual -->
- c74aa5e: On WebGPU, an upload, mipmap build, or resolve that throws mid-pass no longer makes the frame end that render pass twice.
  
  <!-- entry: fix -->
- 11d7acb: On WebGPU, a custom shader declaring a texture other than `texture_2d<f32>` or a sampler other than `sampler` throws, naming the binding.
  
  <!-- entry: fix -->
- e4798cc: On WebGPU, a custom shader the GPU refuses no longer blanks the rest of the frame it is first drawn in.
  
  <!-- entry: fix visual -->
- 5f14400: On WebGPU, a resolve past either target copies the part that fits, as on WebGL, rather than losing every draw submitted with it.
  
  <!-- entry: fix -->
- e408dcb: `requestRendererDevice` asks again after a request that found no GPU adapter, so WebGPU comes back once a lost GPU restarts.
  
  <!-- entry: fix -->
- 0556141: On WebGPU, `clearStencilBits` masks that differ only past the stencil's eight bits share one pipeline.
  
  <!-- entry: fix perf -->
- 95e220e: On WebGPU, a target's `bytes` counts every mip level its color and ids textures hold once mipmaps have been generated.
  
  <!-- entry: fix -->
- 9f5855d: On WebGPU, a target whose color texture was rewritten or given mipmaps draws into that texture, as on WebGL.
  
  <!-- entry: fix visual -->
- eefc296: On WebGPU, a canvas sized to zero width or height no longer makes the frame's offscreen work fail.
  
  <!-- entry: fix visual -->
- 3392502: A WGSL vertex shader declaring both `position` and `a_position` binds each to its own location, whichever it declares first.
  
  <!-- entry: fix -->
- cb0d2c4: A WGSL uniform struct reads `@align` and `@size` written as a suffixed literal such as `16u` or as a module-scope const.
  
  One whose argument is an expression is refused with an error naming it.
  
  <!-- entry: fix -->
- ba793cf: A custom WGSL shader may give `@group`, `@binding`, and `@location` a module-scope const or spaced number. One it cannot read throws.
  
  <!-- entry: fix -->
- 1c157ed: A custom WGSL program, paint, or effect may open with directives such as `diagnostic(…);`, which its module now puts first.
  
  <!-- entry: fix -->
- ce1d7ec: A WGSL program's uniform array is sized by the module-scope const it names, not by a function's local const of the same name.
  
  <!-- entry: fix -->
- c8c7484: A registered WGSL program may size a uniform array with a hex literal or a hex `const`, such as `0x10u`.
  
  <!-- entry: fix -->
- c8c7484: A registered WGSL program may nest block comments: what a nested comment holds is no longer read as bindings or entry points.
  
  <!-- entry: fix -->
- 788f80d: A WGSL program can bind a uniform of plain type, such as `var<uniform> tint: vec4f`, set by the variable's name.
  
  One of a type a uniform cannot hold is refused with an error naming the binding.
  
  <!-- entry: fix -->
- cce6a90: A whole WGSL module whose entry point has another attribute after its stage, as in `@vertex @diagnostic(…) fn`, registers as written.
  
  <!-- entry: fix -->
- a0e4f55: `writeBuffer` throws a `RangeError` for a write past the end of the buffer, on WebGL and WebGPU alike, rather than dropping it with a GPU error.
  
  <!-- entry: fix behavior -->
- Updated dependencies [9ae01f9]
- Updated dependencies [c7a2957]
- Updated dependencies [d8c1fed]
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [b4fe694]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [fedb4f9]
- Updated dependencies [308279c]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [ca37798]
- Updated dependencies [4d86107]
- Updated dependencies [0abc627]
- Updated dependencies [eb84643]
- Updated dependencies [fedb4f9]
- Updated dependencies [9ee4d27]
- Updated dependencies [65b1f63]
- Updated dependencies [defb1e8]
- Updated dependencies [bfccc24]
- Updated dependencies [7933981]
- Updated dependencies [735787e]
- Updated dependencies [041ce18]
- Updated dependencies [8bdd6f8]
- Updated dependencies [fd3ae6d]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [04f12a4]
- Updated dependencies [2aa343e]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [b6bfd02]
- Updated dependencies [bee2a8d]
- Updated dependencies [1764394]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [cba4607]
- Updated dependencies [fedb4f9]
- Updated dependencies [879cd9e]
- Updated dependencies [6fa569f]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [72a45ff]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [0bbc3ab]
- Updated dependencies [73a3d73]
- Updated dependencies [192c8d4]
- Updated dependencies [174d2dc]
- Updated dependencies [553dc09]
- Updated dependencies [b606900]
- Updated dependencies [eac918b]
- Updated dependencies [60a2a3b]
- Updated dependencies [3d830ce]
- Updated dependencies [622ce5c]
- Updated dependencies [904c681]
- Updated dependencies [a29c207]
- Updated dependencies [53906fd]
- Updated dependencies [b33bfce]
- Updated dependencies [bff6820]
- Updated dependencies [1926a01]
- Updated dependencies [d1a0a9b]
- Updated dependencies [9a846f9]
- Updated dependencies [b8656b2]
- Updated dependencies [df8f65d]
- Updated dependencies [bf97886]
- Updated dependencies [4c16afa]
- Updated dependencies [c5016f3]
- Updated dependencies [5dddcab]
- Updated dependencies [2e22b60]
- Updated dependencies [1711772]
- Updated dependencies [5f185cf]
- Updated dependencies [6c0ffad]
- Updated dependencies [be2bdfe]
- Updated dependencies [910e48c]
- Updated dependencies [5a3c617]
- Updated dependencies [ab725ed]
- Updated dependencies [1566eb9]
- Updated dependencies [e2a9fc9]
- Updated dependencies [622ce5c]
- Updated dependencies [6b0fa8a]
- Updated dependencies [aca6464]
- Updated dependencies [2f325a7]
- Updated dependencies [2ec9936]
- Updated dependencies [1596deb]
- Updated dependencies [4852863]
- Updated dependencies [48b15e2]
- Updated dependencies [19af685]
- Updated dependencies [ca5003a]
- Updated dependencies [36e9728]
- Updated dependencies [94aa219]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [03c775e]
- Updated dependencies [4c54a3b]
- Updated dependencies [8ecc416]
- Updated dependencies [77c9f68]
- Updated dependencies [1017c16]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [ab4415d]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [290a71a]
- Updated dependencies [76886ea]
- Updated dependencies [7abc027]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [86f1d48]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [8c0bde8]
- Updated dependencies [de642c9]
- Updated dependencies [d29661c]
- Updated dependencies [15acb02]
- Updated dependencies [9137c07]
- Updated dependencies [42ae311]
- Updated dependencies [1df1630]
- Updated dependencies [f899a26]
- Updated dependencies [95f2eb3]
- Updated dependencies [caef83f]
- Updated dependencies [4400749]
- Updated dependencies [9913899]
- Updated dependencies [8530e0c]
- Updated dependencies [f6cae4a]
- Updated dependencies [c5c9bdc]
- Updated dependencies [afda321]
- Updated dependencies [82ba60f]
- Updated dependencies [2b3f812]
- Updated dependencies [29c5220]
- Updated dependencies [a340f60]
- Updated dependencies [e4485a2]
- Updated dependencies [0eeb9b0]
- Updated dependencies [e181664]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [d0468a5]
- Updated dependencies [6314f2e]
- Updated dependencies [04f12a4]
- Updated dependencies [6259627]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [18ad12d]
- Updated dependencies [7e97135]
- Updated dependencies [0a1ec83]
- Updated dependencies [1200ec0]
- Updated dependencies [d0611f4]
- Updated dependencies [80c9491]
- Updated dependencies [51b313b]
- Updated dependencies [3de6d45]
- Updated dependencies [4531393]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [324c853]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [2a1082d]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [a29c207]
- Updated dependencies [7a1afa6]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [63de226]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [9934102]
- Updated dependencies [c2ec8fd]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [018275c]
- Updated dependencies [ddbbc6c]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [dc5b60e]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [cdfa316]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [54d4d2c]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [52c1d0b]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [4deaaa5]
- Updated dependencies [b892588]
- Updated dependencies [86f1474]
- Updated dependencies [4744b67]
- Updated dependencies [251a3d6]
- Updated dependencies [168689e]
- Updated dependencies [027523f]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [ce220be]
- Updated dependencies [210db8e]
- Updated dependencies [eaca6c2]
- Updated dependencies [8b50e76]
- Updated dependencies [f5e2b00]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [8d4393f]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [313f45a]
- Updated dependencies [b2ba0ee]
- Updated dependencies [1e51dbb]
- Updated dependencies [7ae21b5]
- Updated dependencies [16e3812]
- Updated dependencies [59120df]
- Updated dependencies [2dba446]
- Updated dependencies [cfa025c]
- Updated dependencies [d5643e3]
- Updated dependencies [1c66079]
- Updated dependencies [7d3a7bf]
- Updated dependencies [57244e6]
- Updated dependencies [6a8bf22]
- Updated dependencies [1923001]
- Updated dependencies [1923001]
- Updated dependencies [2f81750]
- Updated dependencies [3359e58]
- Updated dependencies [249a148]
- Updated dependencies [072f983]
- Updated dependencies [00bf9b5]
- Updated dependencies [dd3303c]
- Updated dependencies [25a46dc]
- Updated dependencies [df04456]
- Updated dependencies [eae7b12]
- Updated dependencies [2ccfd32]
- Updated dependencies [2f325a7]
- Updated dependencies [ed88b25]
- Updated dependencies [5cac98d]
- Updated dependencies [c099842]
- Updated dependencies [a886338]
- Updated dependencies [bd9031a]
- Updated dependencies [16aac98]
- Updated dependencies [51883bb]
- Updated dependencies [0964a9a]
- Updated dependencies [a7c6a16]
- Updated dependencies [cbf2cea]
- Updated dependencies [ca70627]
- Updated dependencies [d13346b]
- Updated dependencies [ca1cbbe]
- Updated dependencies [49c1546]
- Updated dependencies [8998d27]
- Updated dependencies [9d5e972]
- Updated dependencies [97b653e]
- Updated dependencies [74ae825]
- Updated dependencies [e5b3269]
- Updated dependencies [7048ab1]
- Updated dependencies [a25a05a]
- Updated dependencies [8ca2291]
- Updated dependencies [f1f004f]
- Updated dependencies [6af78f6]
- Updated dependencies [f8b1d7b]
- Updated dependencies [e235c84]
- Updated dependencies [b06fdfc]
- Updated dependencies [97715e0]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [e2eb688]
- Updated dependencies [aad3042]
- Updated dependencies [cb1d041]
- Updated dependencies [994cefd]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [d52f8e7]
- Updated dependencies [9314f28]
- Updated dependencies [3bace4d]
- Updated dependencies [2c0c1b7]
- Updated dependencies [30b0171]
- Updated dependencies [69c479c]
- Updated dependencies [adc3189]
- Updated dependencies [d8bff94]
- Updated dependencies [a26a66b]
  - @weasel-js/stroke@2.1.0
  - @weasel-js/geom@2.1.0
  - @weasel-js/font@2.1.0
  - @weasel-js/text@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- cc5b0c3: `cssFontFamily` and `cssFontFamilyLoading` take a weight and a style after the family, instead of an object.
  
  That is how `getAtlasFont`, `isFontPending` and the other face lookups take them.
  
  ```ts
  // before
  cssFontFamily('Inter', { weight: 700, style: 'italic' });
  // after
  cssFontFamily('Inter', 700, 'italic');
  ```
  
  <!-- entry: breaking -->
- b750660: The remaining `*Opts` types are `*Options`: `BindingOptions`, `ZoomClampOptions`, `WheelPanOptions`, `TilePatternOptions`.
  
  `createViewportWheelPanAction`'s options (formerly `makeViewportWheelPanAction`), which were `WheelPanOptions`, are now `ViewportWheelPanOptions`; `WheelPanOptions` is `wheelPan()`'s, which were `WheelPanOpts`. Only type names change.
  
  ```ts
  // before
  import type { BindingOpts, WheelPanOptions, WheelPanOpts } from '@weasel-js/core';
  // after
  import type { BindingOptions, ViewportWheelPanOptions, WheelPanOptions } from '@weasel-js/core';
  ```
  
  <!-- entry: breaking api -->
- 4a4d7c9: `FramedBox`, `WarpBox` and `MeshBox` are `FramedRect`, `WarpRect` and `MeshRect`, since each is an `{ x, y, width, height }`.
  
  geom names that shape `Rect` and keeps `Box` for a min/max pair. `FramedBox` and `WarpBox` are geom's; `MeshBox` is renderer's.
  
  ```ts
  // before
  import type { FramedBox, WarpBox } from '@weasel-js/geom';
  // after
  import type { FramedRect, WarpRect } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking api -->
- aedb49f: `registerProgram` throws on a different source under a taken id, in development as in production, unless passed `{ replace: true }`.
  
  This is a breaking change. The same source again is no change. A module re-registering its program on hot reload passes `replace: true`, where development used to replace without it. `registerEffect` takes the same options, and `programSourceRegistry.register` returns a release for a program that should not last the page's lifetime.
  
  ```ts
  // before
  registerProgram('stripes', { glsl: { frag: STRIPES } });
  // after, in a module that hot reload runs again with new source
  registerProgram('stripes', { glsl: { frag: STRIPES } }, { replace: true });
  ```
  
  <!-- entry: breaking api behavior -->
- f5e0446: `CullRect` and `PixelRect` are removed; `cullDrawCommands` and `readPixels` take geom's `Rect`, which has the same fields.
  
  ```ts
  // before
  import type { CullRect } from '@weasel-js/renderer';
  const view: CullRect = { x: 0, y: 0, width: 800, height: 600 };
  // after
  import type { Rect } from '@weasel-js/geom';
  const view: Rect = { x: 0, y: 0, width: 800, height: 600 };
  ```
  
  <!-- entry: breaking api -->
- f6c305d: `FillPoseBox` is removed; the paint-unit functions and paint-kind hooks take geom's `Rect`, which has the same fields.
  
  ```ts
  // before
  import type { FillPoseBox } from '@weasel-js/renderer';
  const box: FillPoseBox = { x: 0, y: 0, width: 10, height: 10 };
  // after
  import type { Rect } from '@weasel-js/geom';
  const box: Rect = { x: 0, y: 0, width: 10, height: 10 };
  ```
  
  <!-- entry: breaking api -->
- 2a7e9e0: An image draw command, its `source` rect and a shader command's `bounds` name their size `width` and `height`, not `w` and `h`.
  
  `frameRect` returns the same shape. Each is now the `Rect` shape geom and the rest of the renderer use, so a box passes straight in.
  
  ```ts
  // before
  { kind: 'image', image, x: 0, y: 0, w: 64, h: 32, source: { x: 0, y: 0, w: 16, h: 16 } }
  // after
  { kind: 'image', image, x: 0, y: 0, width: 64, height: 32, source: { x: 0, y: 0, width: 16, height: 16 } }
  ```
  
  <!-- entry: breaking api -->
- 00a1f20: `fillInPoseFrame` and `fillToBoundsFrame` are renamed `paintToLocalUnits` and `paintToBoundsUnits`.
  
  A registered paint kind's `inPoseFrame` and `toBoundsFrame` hooks follow, as `toLocalUnits` and `toBoundsUnits`. They convert any paint's units, strokes included, and apply no pose frame.
  
  ```ts
  // before
  const local = fillInPoseFrame(paint, box);
  registerPaintKind({ kind: 'wash', inPoseFrame, toBoundsFrame, /* … */ });
  // after
  const local = paintToLocalUnits(paint, box);
  registerPaintKind({ kind: 'wash', toLocalUnits, toBoundsUnits, /* … */ });
  ```
  
  <!-- entry: breaking api -->
- 6451f0c: `resolveFillPattern` is renamed `resolvePaintPattern`: it resolves any paint's pattern, a stroke's included.
  
  ```ts
  // before
  const paint = resolveFillPattern(posed);
  // after
  const paint = resolvePaintPattern(posed);
  ```
  
  <!-- entry: breaking api -->
- 3dab4ca: renderer's testing helpers are `createGLRecorder` and `createUploadTracker`, spelled as the kit's other factories are.
  
  `makeGLRecorder` (`@weasel-js/renderer/testing/glRecorder`) and `makeUploadTracker` (`@weasel-js/renderer/testing/vertexUploads`) are renamed; their arguments are unchanged.
  
  ```ts
  // before
  import { makeGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
  // after
  import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
  ```
  
  <!-- entry: breaking api -->
- c8ed2ce: `@weasel-js/renderer/testing/glRecorder` exports `recordedPaintTextures(gl)` in place of `webglDevice`.
  
  It answers a `PaintBindContext`'s `createTexture` and `deleteTexture` over a recorded context, as the renderer binds them, for a test driving a paint kind's `bind` without a renderer. `_setBatchCutsForTests(renderer, on)` joins `test-seams`.
  
  ```ts
  // before
  const gpu = webglDevice(rec.gl);
  const ctx = { ...rest, createTexture: (w, h, data) => gpu.createTexture('rgba8', sampling, { width: w, height: h, data }), deleteTexture: (t) => gpu.deleteTexture(t) };
  // after
  const ctx = { ...rest, ...recordedPaintTextures(rec.gl) };
  ```
  
  <!-- entry: breaking api -->
- f2b94bc: `ViewLike` is gone; it was geom's `View` under a second name, and every barrel that exported it exports `View`.
  
  That is `@weasel-js/renderer`, `@weasel-js/core` and `@weasel-js/core/renderer`.
  
  ```ts
  // before
  import type { ViewLike } from '@weasel-js/renderer';
  // after
  import type { View } from '@weasel-js/renderer';
  ```
  
  <!-- entry: breaking -->

### Minor Changes

- 2ee9af5: `registerPaintDrawKindLoader` takes a `has` option saying whether the kind has landed.
  
  Pass it when `register` fills a registry of your own, so a draw half registered elsewhere does not stop the load. It defaults to whether the draw half is registered.
  
  <!-- entry: api -->
- 3a8b706: A blurred drop shadow fills its interior with its full color, as an unblurred one does. This holds for HUD box shadows and text shadows too, on canvas and in SVG export.
  
  `dropShadowLayers` returns `alphas`, the opacity of each path, and `TextFrame.shadow` carries the same; the single `alpha` and `opacity` they replace are deprecated.
  
  <!-- entry: fix visual api deprecates -->
- c7db707: `imageReadsDuring(fn)` answers what `fn` returned with every picture it asked `getImageBitmap` for.
  
  <!-- entry: api -->
- b1bbd39: A registered paint kind takes its group's color matrix, on paths and on text, in `u_colorMatrix` and `u_colorBias`.
  
  A program declaring neither draws unmapped, with a one-time development warning.
  
  Apply them in the fragment shader to the straight color before premultiplying:
  
  ```glsl
  uniform mat4 u_colorMatrix;
  uniform vec4 u_colorBias;
  // …
  vec4 mapped = clamp(u_colorMatrix * color + u_colorBias, 0.0, 1.0);
  ```
  
  <!-- entry: fix api visual -->
- aeda396: Disposing a paint-kind loader also removes the kind it loaded.
  
  `registerPaintDrawKindLoader` takes an optional `{ register }`, which registers what the loader resolved to and returns the disposer that runs when the loader is disposed; it defaults to `registerPaintDrawKind`.
  
  <!-- entry: fix api -->
- c1da54a: Declaring your own loader for the lazy `mesh-gradient` built-in no longer draws the development clash warning.
  
  `registerPaintDrawKindLoader` takes `fallback`, as `registerPaintDrawKind` does, and `registerPaintKindLoader` passes its own through to the loader.
  
  <!-- entry: fix api -->
- c8ed2ce: `BatchCut` and `ClipBox` are exported, the type of `BatchStage.clip`.
  
  <!-- entry: api -->
- e0f4c91: `registerPaintDrawKind` takes `{ fallback }`, marking a draw kind as a default that a later one replaces without a warning.
  
  <!-- entry: api -->
- f3a1232: A `text-layer` draw command keeps text on the GPU.
  
  `{ kind: 'text-layer', texts }` draws its `TextDrawCommand`s as drawing each in turn would, but uploads every glyph once, as one instance, and draws it with one call a frame however the view moves.
  
  At 114,400 glyphs, a frame of unchanged text drops from 8 ms of CPU to 0.1 ms, and from 11 ms to 3 ms end to end, still or moving; at 1.28M, from 103 ms to 26 ms (`tests/perf/text-wall.spec.ts`). The layer is kept by the identity of `texts` and freed at the end of a frame that does not draw it. A layer holding an underline, a stroke, a fill that is not a solid color, a color glyph, or a glyph big enough on screen for the outline tier is drawn text by text instead.
  
  ```ts
  const wall: DrawCommand = { kind: 'text-layer', texts: lines.map((l, i) => textCommandFromRuns(0, i * 16, l, style)) };
  renderer.render([wall], view);
  ```
  
  `GpuDevice.draw` takes an instance count, and a vertex buffer layout's `step: 'instance'` advances once an instance. `@weasel-js/core` exports `TextLayerDrawCommand`, and `renderNeeds` reads a layer's fonts and paints. `@weasel-js/pdf` writes a layer's texts. `@weasel-js/font` exports `GLYPH_AREA_FROM`.
  
  <!-- entry: api perf -->

### Patch Changes

- 3b803d7: A diagonal `units: 'bounds'` linear gradient on a non-square shape draws the same color bands as its SVG `objectBoundingBox` export.
  
  `paintToLocalUnits` and `paintToBoundsUnits` now move a diagonal gradient's `to` so the bands keep their place across the conversion; gradient handles show and commit that point.
  
  <!-- entry: fix visual -->
- defc1cd: A `chunks` tile with a tiny `chunkSize` or huge `density` scatters at most one chunk per tile pixel, rather than freezing the page.
  
  <!-- entry: fix behavior -->
- d07c5f1: A `composite` that names no operator, such as `'multiply'`, throws a `RangeError` naming it.
  
  <!-- entry: fix -->
- 26b779a: A custom shader's uniform array sized by a constant from a list such as `const int A = 2, B = 3;` gets its locations.
  
  <!-- entry: fix -->
- 6babdc5: A `DrawContext` with no `batchVariants` draws each item under its own group's color matrix.
  
  <!-- entry: fix visual -->
- b85869b: An emoji in text filled with a gradient or a pattern fades with that fill's `opacity`, as the letters beside it do.
  
  <!-- entry: fix visual -->
- 7f49a0e: An inner or outer stroke drawn through the stencil on a rect far from the origin keeps to its side of the edge.
  
  <!-- entry: fix visual -->
- cde17d1: A rect clip far from the origin that goes through the stencil clips where the rect is, rather than hiding everything inside it.
  
  <!-- entry: fix visual -->
- 3b37bd1: Text far from the world origin keeps its painted decorations and large outlined glyphs exactly under the rest of its text.
  
  That is underlines, strikethroughs, and overlines filled with a gradient or a pattern, and glyphs drawn as outlines.
  
  <!-- entry: fix visual -->
- 896cfc6: A font variant registered again with `{ replace: true }` after it has drawn draws from its new atlas, not the old one's pixels.
  
  <!-- entry: fix visual -->
- eeef48a: A `createGLRecorder` context has a `canvas`, so a renderer over it watches for context loss and a test can dispatch `webglcontextlost` there.
  
  `drawingBufferColorSpace`, `unpackColorSpace` and `drawingBufferFormat` read as values rather than recording functions.
  
  <!-- entry: fix -->
- 736df4e: A `createGLRecorder` context gives every WebGL constant the renderer uses its real value, rather than 0.
  
  The constants added are `DRAW_FRAMEBUFFER`, `READ_FRAMEBUFFER`, `DYNAMIC_DRAW`, `R8`, `RED`, `UNSIGNED_SHORT`, `UNPACK_ALIGNMENT`, `SAMPLES`, and `RENDERER`.
  
  <!-- entry: fix -->
- 6aedb33: A `createGLRecorder` context can be awaited or resolved from a promise: it no longer answers `then` or `toJSON`.
  
  It also records `valueOf` and the other names `Object.prototype` carries, like any other method.
  
  <!-- entry: fix -->
- 3dc96c8: The GL recorder answers one location per program and name, as a real context does.
  
  An attribute's lookup returns the index `bindAttribLocation` gave it, or else the lowest free one.
  
  <!-- entry: fix -->
- 972a96c: `createGLRecorder` keeps object handles and uniform and attribute locations distinct across `reset()`.
  
  A program built after a reset no longer shares a location with one built before it.
  
  <!-- entry: fix -->
- 94ea28e: `GpuProgram.set` documents its `offset` and `count` as numbers of `data`, written from the uniform's start, which is how both backends read them.
  
  <!-- entry: fix -->
- 4f7976e: Gradient stops land exactly at their offsets, no longer up to half a ramp texel toward the middle.
  
  <!-- entry: fix visual -->
- d22292c: A group with effects whose color matrix lowers or hides its alpha no longer wins picks on pixels it no longer visibly paints.
  
  <!-- entry: fix -->
- 7d89cf6: A custom shader whose comments mention `void main()` or an `out` declaration is pickable through `renderIds`.
  
  <!-- entry: fix -->
- 452e669: `imageStatus` on a `bitmapSrc` name no longer counts as a read in `imageReadsDuring`, as it already did not for any other source.
  
  <!-- entry: fix -->
- 2dd5e34: A paint kind loaded on demand whose entry fails registration logs the error, as a failed load does.
  
  <!-- entry: fix -->
- 56784d5: Comparisons of two lists entry by entry go through registry's `sameList` rather than hand-written loops.
  
  <!-- entry: internal -->
- 1aa0af1: A mesh patch whose color does not parse is left undrawn instead of throwing from every frame. A development warning names the color; a patch with fewer than four colors is skipped too.
  
  <!-- entry: fix -->
- f88fa83: A mesh gradient no longer draws a dark rim along patch edges inside its box. `bakeMesh` now returns premultiplied RGBA texels.
  
  <!-- entry: fix visual -->
- 9eb084a: `patchBounds` encloses the whole patch, so a mesh paint with a strongly bowed edge no longer has the bulge cut off its baked texture.
  
  <!-- entry: fix visual -->
- 066e590: A gradient switched to a mesh keeps the padded ends outside its first and last stop. A hard break or a single stop at 1 no longer becomes an empty mesh, and switching back keeps the stops in place.
  
  <!-- entry: fix visual -->
- 7c01199: `meshHandles` keeps two coincident points of one patch as two handles, so a control moved onto its neighbor can be dragged off again.
  
  <!-- entry: fix -->
- 5792fce: Mesh gradients with `rgb(…)`, `hsl(…)` or `oklch(…)` corner colors survive SVG export and import. A patch's colors are now written `;`-separated, and files with space-separated colors still read.
  
  <!-- entry: fix data -->
- 9c4c2ff: An inside or outside `{ px }` stroke on outline text keeps its pixel width in every direction under a stretched view or an oblique.
  
  <!-- entry: fix visual -->
- 8934e48: Disposing a paint kind puts back the shader programs of the kind it uncovers, and releases the programs of a kind removed outright.
  
  <!-- entry: fix visual -->
- aeda396: A paint-kind loader declared over one that already started or failed is the one the next lookup calls.
  
  A load the displaced loader finishes afterward registers nothing.
  
  <!-- entry: fix -->
- e30b99b: Paint kind loaders stack like the kinds: disposing a newer loader for an id uncovers the older one again.
  
  Disposing a loader that was overridden removes only that one.
  
  <!-- entry: fix behavior -->
- d8dc6bf: `registerPaintDrawKind` that throws on a program with no source registers none of the kind's programs, leaving every program id as it was.
  
  <!-- entry: fix -->
- 31cd706: Registering a program a renderer already compiled from the same source no longer recompiles it.
  
  So adding a shader to `<Canvas shaders>` no longer repaints every retained layer.
  
  <!-- entry: fix perf -->
- d58694b: A shader program whose `programSourceRegistry.register` release has run stops drawing, and its GPU program is freed.
  
  <!-- entry: fix -->
- 48e0ecd: `renderIdsAsync` and `readPixels` reject their promise when the read fails. A rect outside the canvas and a failing frame both arrive as the rejection.
  
  <!-- entry: fix behavior -->
- 62aede0: An install that nests `@weasel-js/geom` under renderer now resolves `earcut`, which renderer depends on.
  
  geom's `./tessellate` loads it, and geom lists it only as an optional peer.
  
  <!-- entry: fix -->
- dc3eb53: Clipped batches and per-anchor vertex colors reach the far end's value exactly.
  
  <!-- entry: fix visual -->
- 139f3f0: A shader whose uniform type or WGSL struct is named `toString` or `constructor` is laid out and written as what it declares.
  
  <!-- entry: fix -->
- 9c46d22: A tile pattern spec from JSON with a `__proto__` key gets a texture of its own instead of sharing the tile of the spec without it.
  
  <!-- entry: fix -->
- 3cb3a67: A re-registered shader that fails to compile keeps drawing its previous source after a WebGL context restore.
  
  <!-- entry: fix -->
- a97fe65: The `retainBudget` docs count both scratch buffers: GPU memory can reach the budget plus 44 MiB at 4x, not 36.
  
  <!-- entry: fix -->
- c60fc3d: A retained group redraws when an effect uniform array it was drawn with is rewritten in place.
  
  <!-- entry: fix visual -->
- 7dadcf2: A shader command's array uniform takes a `Float64Array`, a kit matrix array included, and uploads it as float32 rather than rejecting it.
  
  <!-- entry: fix -->
- 87e8475: A shader command's `Int32Array` or `Uint32Array` uniform value writes a scalar `int`, `ivecN`, `uint`, or `uvecN` uniform, by its length.
  
  Another length throws in development, as other unsupported values do.
  
  <!-- entry: fix -->
- f3130d5: A text layer is culled and bounded by its new layout once its face loads or a text engine registers.
  
  A line that grew wider is no longer culled or clipped while on screen.
  
  <!-- entry: fix visual -->
- 95b6eb4: A text layer that has to draw text by text frees the GPU buffers it had already uploaded for it.
  
  <!-- entry: fix perf -->
- 5a94e2b: Text built by `textCommand`, `textCommandFromRuns`, or `textCommandFromRunsInto` paints a tile or image pattern fill or stroke.
  
  <!-- entry: fix visual -->
- 685bc3d: `paintRuns` and `cachedPaintRuns` throw a `RangeError` when `outlineMinSize` is `NaN`; omit it to draw no outlines.
  
  <!-- entry: fix behavior -->
- 8fda190: A tile pattern's fractional `size` rounds to whole pixels, so it repeats without seams and at the same period as its SVG export.
  
  <!-- entry: fix visual -->
- 01d3e39: `createUploadTracker` reads a tightly packed vertex buffer at its attribute's size, so a color buffer is four floats per vertex.
  
  <!-- entry: fix -->
- 95cd658: An SVG image with a huge declared size loads within the GPU's texture limits. Its first raster keeps the texture side and 4096 × 4096-pixel ceiling later rasters already keep.
  
  <!-- entry: fix -->
- ce8655e: A path's `vertexColors` draw over a gradient or pattern `fill` at the paint's opacity, as a stroke's `vertexColors` already do over its paint.
  
  <!-- entry: fix visual -->
- 904ff6b: A paint of an unregistered kind, or whose kind binds an unregistered program, warns once in development instead of silently drawing nothing.
  
  A kind declared with a loader that has not landed yet stays quiet.
  
  <!-- entry: fix -->
- f62be4d: A WebGL renderer sharing its context uploads textures correctly whatever pixel-store or unpack-buffer state the other code left set.
  
  <!-- entry: fix visual -->
- f776161: A premultiplied image upload that throws on WebGL, such as a cross-origin image, no longer leaves later uploads premultiplied.
  
  <!-- entry: fix visual -->
- f873d0e: `requestRendererDevice` warns when asking for a WebGPU device fails, and asks again on the next call rather than for the rest of the page.
  
  It still resolves `null` on a failure.
  
  <!-- entry: fix -->
- 5046776: `readPixels` on a WebGPU canvas resized since its last frame reads that frame's own rows, with zeros where the rect lies past it.
  
  <!-- entry: fix -->
- 232d77f: A WebGPU render target reports the sample count it was made with, 4 or 0, and counts its `bytes` from that count.
  
  <!-- entry: fix -->
- 0f2cc79: `writeBuffer` on a WebGPU device throws on a write it cannot make exactly, rather than zeroing the bytes after it or dropping it.
  
  That is a write starting off a multiple of 4 bytes, or ending off one short of the buffer's end.
  
  <!-- entry: fix behavior -->
- 542e4e2: A WebGPU canvas with zero width or height keeps one set of buffers instead of making new ones for every pass.
  
  <!-- entry: fix perf -->
- 5b08bd0: A WGSL program may declare its structs and consts after the uniforms and structs that use them, as WGSL allows.
  
  <!-- entry: fix -->
- 2eb84fc: A WGSL program's own uniform member named like a kit member, such as `bounds` or `resolution`, keeps its own value.
  
  The kit's value reaches the kit's member, in effects, custom programs, and paint kinds alike.
  
  <!-- entry: fix visual -->
- Updated dependencies [e4b8859]
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [2c2ab71]
- Updated dependencies [0dc7968]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [15072f4]
- Updated dependencies [edcd3a6]
- Updated dependencies [b5d4882]
- Updated dependencies [6fb8869]
- Updated dependencies [ec44e4c]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [7b0562e]
- Updated dependencies [29d293c]
- Updated dependencies [6cef61c]
- Updated dependencies [fcc5602]
- Updated dependencies [c3da788]
- Updated dependencies [ece64a6]
- Updated dependencies [fcc5602]
- Updated dependencies [a2df698]
- Updated dependencies [bfc26b4]
- Updated dependencies [0046729]
- Updated dependencies [fcc5602]
- Updated dependencies [583bd6d]
- Updated dependencies [d353c85]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [36dac61]
- Updated dependencies [4674f07]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [824eca6]
- Updated dependencies [d916cae]
- Updated dependencies [98df398]
- Updated dependencies [77670c1]
- Updated dependencies [c131bff]
- Updated dependencies [c117e62]
- Updated dependencies [89f4197]
- Updated dependencies [95a1a63]
- Updated dependencies [a343f1b]
- Updated dependencies [221fe20]
- Updated dependencies [cc5b0c3]
- Updated dependencies [9455fc1]
- Updated dependencies [6606d90]
- Updated dependencies [5879169]
- Updated dependencies [959af37]
- Updated dependencies [890ce71]
- Updated dependencies [5e44587]
- Updated dependencies [da15963]
- Updated dependencies [e95a396]
- Updated dependencies [8e5f1cf]
- Updated dependencies [57df97b]
- Updated dependencies [4daf896]
- Updated dependencies [dbf591e]
- Updated dependencies [d4a593d]
- Updated dependencies [662f94f]
- Updated dependencies [956a71a]
- Updated dependencies [7001f43]
- Updated dependencies [558f742]
- Updated dependencies [39422f9]
- Updated dependencies [b1cfa76]
- Updated dependencies [bb7be0b]
- Updated dependencies [1cee200]
- Updated dependencies [9339b45]
- Updated dependencies [4be1a3f]
- Updated dependencies [787c496]
- Updated dependencies [37514fc]
- Updated dependencies [bebd64f]
- Updated dependencies [4baee32]
- Updated dependencies [8745b50]
- Updated dependencies [df2ae04]
- Updated dependencies [7dbeddb]
- Updated dependencies [dbf591e]
- Updated dependencies [839a4b2]
- Updated dependencies [1810479]
- Updated dependencies [d598b83]
- Updated dependencies [8c2d558]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [8c63002]
- Updated dependencies [e6871f1]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [de8f61d]
- Updated dependencies [ea36901]
- Updated dependencies [65ac904]
- Updated dependencies [ec23b4e]
- Updated dependencies [34090f0]
- Updated dependencies [de8f61d]
- Updated dependencies [a23ebea]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [b3b9f5e]
- Updated dependencies [adb1290]
- Updated dependencies [9204311]
- Updated dependencies [0bb9ac6]
- Updated dependencies [7b298cb]
- Updated dependencies [b98bad7]
- Updated dependencies [0d377ec]
- Updated dependencies [435c248]
- Updated dependencies [e1e7241]
- Updated dependencies [977164c]
- Updated dependencies [9aed377]
- Updated dependencies [c491f93]
- Updated dependencies [aadb086]
- Updated dependencies [09f0c86]
- Updated dependencies [d11dc30]
- Updated dependencies [5ad7bc0]
- Updated dependencies [481218b]
- Updated dependencies [f8172cf]
- Updated dependencies [e5395a6]
- Updated dependencies [cd7ffdb]
- Updated dependencies [8ced7e2]
- Updated dependencies [5ed6215]
- Updated dependencies [9cacd4b]
- Updated dependencies [f95e342]
- Updated dependencies [d6ba47e]
- Updated dependencies [fcc5602]
- Updated dependencies [fcc5602]
- Updated dependencies [880cbbf]
- Updated dependencies [2932eb2]
- Updated dependencies [c1a3072]
- Updated dependencies [968362b]
- Updated dependencies [f4bfab5]
- Updated dependencies [e6c888e]
- Updated dependencies [fcc5602]
- Updated dependencies [3cf6a17]
- Updated dependencies [56089ae]
- Updated dependencies [f544aeb]
- Updated dependencies [dd3fdb0]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [ff4504e]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [6a9a3dc]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [dd5a540]
- Updated dependencies [4a4d7c9]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [6fcc7aa]
- Updated dependencies [59e80c0]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [f3a1232]
- Updated dependencies [56fda8d]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [429e80c]
- Updated dependencies [431aa8e]
- Updated dependencies [1ac16c5]
- Updated dependencies [a82e65b]
- Updated dependencies [002ff57]
- Updated dependencies [7a7ea82]
- Updated dependencies [9521334]
- Updated dependencies [12cfcfc]
- Updated dependencies [6222db5]
- Updated dependencies [415e5b8]
- Updated dependencies [e68cb62]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [c11f37e]
- Updated dependencies [e39dbc5]
- Updated dependencies [98d2f9a]
- Updated dependencies [cf2ad81]
- Updated dependencies [e0f4c91]
- Updated dependencies [d455bd2]
- Updated dependencies [12df18a]
- Updated dependencies [62aede0]
- Updated dependencies [bda75b2]
- Updated dependencies [5bf7f01]
- Updated dependencies [7293e22]
- Updated dependencies [6bdf14d]
- Updated dependencies [bfc26b4]
- Updated dependencies [2f2e3ca]
- Updated dependencies [a9a0abc]
- Updated dependencies [880ed50]
- Updated dependencies [6975d7b]
- Updated dependencies [60c082d]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [de2d442]
- Updated dependencies [3a28bbb]
- Updated dependencies [a0d5f84]
- Updated dependencies [30e2485]
- Updated dependencies [95083bc]
- Updated dependencies [cbaa22a]
- Updated dependencies [bb03b55]
- Updated dependencies [1377fab]
- Updated dependencies [9199cb5]
- Updated dependencies [8ac8a64]
- Updated dependencies [de1e1c0]
- Updated dependencies [c356829]
- Updated dependencies [fcc5602]
- Updated dependencies [cbf500e]
- Updated dependencies [c5a7102]
- Updated dependencies [3871e2f]
- Updated dependencies [c3f3d9a]
- Updated dependencies [5548d73]
- Updated dependencies [e824816]
- Updated dependencies [4377fe2]
- Updated dependencies [45559fc]
- Updated dependencies [685bc3d]
- Updated dependencies [6111c56]
- Updated dependencies [accc590]
- Updated dependencies [4b0b9df]
- Updated dependencies [f9ed89f]
- Updated dependencies [a23ebea]
- Updated dependencies [8d3c536]
- Updated dependencies [9d1f28d]
- Updated dependencies [f4115e7]
- Updated dependencies [1f05956]
- Updated dependencies [a8efdf5]
- Updated dependencies [6a423ea]
- Updated dependencies [774e9cc]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [0d977b8]
- Updated dependencies [793ac72]
- Updated dependencies [d2002e0]
- Updated dependencies [12816b7]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/stroke@2.0.0
  - @weasel-js/geom@2.0.0
  - @weasel-js/text@2.0.0
  - @weasel-js/font@2.0.0
  - @weasel-js/registry@2.0.0
  - @weasel-js/paint@2.0.0

## 1.19.1

### Minor Changes

- 16900c1: New `imageLoadsSettled()`, which settles once every image load in flight has landed or failed.
  
  For a render with no next frame to redraw in; `warmRender` waits on it.
  
  <!-- entry: api -->

### Patch Changes

- 69b696d: The image cache's budget no longer drops a picture the latest frame drew as an image pattern, as it already spared one drawn as an image.
  
  <!-- entry: fix -->
- 4fb0c17: `releaseImage` frees the texture an image pattern drew the picture through, along with its registry entry.
  
  <!-- entry: fix perf -->
- 20878ef: `setImageMinification` on a disposed `WeaselRenderer` does nothing, rather than leaving a cache that caps other renderers' texture size.
  
  <!-- entry: fix -->
- 04ac694: A `WeaselRenderer` that fails to construct on a lost context no longer rebuilds itself, unowned, when the context comes back.
  
  <!-- entry: fix -->
- 92e4fa8: Outlined text shows the new glyphs of a face `registerFontOutlines` registers again, not the shapes it first tessellated.
  
  <!-- entry: fix visual -->
- f3618cb: A disposed WebGPU `WeaselRenderer` is no longer kept alive by the device it drew on. A lost device is logged once, not once per renderer.
  
  <!-- entry: fix perf -->
- Updated dependencies [08dd689]
- Updated dependencies [71c3f85]
- Updated dependencies [55b0f04]
- Updated dependencies [2f6b0e9]
- Updated dependencies [1691dec]
- Updated dependencies [b62d643]
- Updated dependencies [8562ebe]
- Updated dependencies [bce70ba]
  - @weasel-js/font@1.19.1
  - @weasel-js/geom@1.19.1
  - @weasel-js/text@1.19.1
  - @weasel-js/paint@1.19.1
  - @weasel-js/registry@1.19.1
  - @weasel-js/stroke@1.19.1

## 1.19.0

### Patch Changes

- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->
- c5202b9: Text cut by a rect clip, such as a sticky note's descenders under `overflow: 'clip'`, no longer draws as black-and-white wedges.
  
  <!-- entry: fix visual -->
- 33bca4e: A hatch or crosshatch tile with a `lineWidth` of 0, a negative one or NaN draws no lines on the canvas, as the SVG export already did.
  
  <!-- entry: fix visual -->
- 63edf95: An arrowhead on a slanted edge is no longer culled while its tip is on screen, and its node's grab reach and paint box cover it.
  
  `markerReach` now measures how far a marker head reaches in any direction, not along its own axes.
  
  <!-- entry: fix visual -->
- 043db55: A retained group being redrawn no longer composites pixels from a draw that never finished. After `reserve` hands its surface out, the surface matches no key until `commit` names the one its new pixels were drawn under.
  
  <!-- entry: fix visual -->
- ebab03f: A shadow's spread rounds corners as CSS `box-shadow` does, so a square box casts a square shadow.
  
  This holds for `dropShadowLayers`, `dropShadowCommand` and a HUD's inset shadow. The rule is exported as `spreadRadius` from `@weasel-js/renderer` and `@weasel-js/core/renderer`.
  
  <!-- entry: fix visual api -->
- 582dfcb: A `{ px }` stroke under an infinite scale keeps its dashes, rather than drawing solid.
  
  Its dashes and dash offset resolve as its width does, left as given, in `strokeAtScale`, `strokeToPath` and the renderer.
  
  <!-- entry: rank=-5 fix visual -->
- 204596e: A `{ px }` stroke with per-vertex widths is no longer culled while on screen under a transform that stretches one axis more than the other.
  
  `strokeReachAt`, which culling and retained-surface bounds read, grows those widths by the square of the transform's stretch.
  
  <!-- entry: fix visual -->
- 12f254e: A text node with a `background` can draw an `edge` and a `shadow`, and sticky notes have both by default.
  
  `edge` (`{ width, shade }`) is a rule just inside the box in the background's color mixed toward black, keeping the background's hue when it changes; `shadow` (`{ x, y, blur, alpha }`) draws under it. `textFrameOf` describes the frame once, and the canvas painter and the SVG export both draw from it. The renderer's new `dropShadowLayers` and `dropShadowCommand` build a shadow as stacked translucent shapes with no blur pass, and hud's `box-shadow` now draws through them.
  
  <!-- entry: rank=10 new api visual -->
- Updated dependencies [aaeec8d]
- Updated dependencies [65ee9a0]
- Updated dependencies [2595ad3]
- Updated dependencies [8c4c266]
- Updated dependencies [6ae419d]
- Updated dependencies [f8a6830]
- Updated dependencies [9ec70fe]
- Updated dependencies [d09a6c1]
- Updated dependencies [a5c9cf0]
- Updated dependencies [0717d38]
- Updated dependencies [0dd9f6e]
- Updated dependencies [88147f8]
- Updated dependencies [e97950f]
- Updated dependencies [874d96f]
- Updated dependencies [1b65290]
- Updated dependencies [309adac]
- Updated dependencies [0a8d096]
- Updated dependencies [4355423]
- Updated dependencies [9ce04e0]
- Updated dependencies [5bd979f]
- Updated dependencies [ca98945]
- Updated dependencies [b0e09ef]
- Updated dependencies [9975edb]
- Updated dependencies [88b4697]
- Updated dependencies [42e088a]
- Updated dependencies [214a57e]
- Updated dependencies [8a41dc2]
- Updated dependencies [433a5ad]
- Updated dependencies [b1309b2]
- Updated dependencies [01e5634]
- Updated dependencies [4ecaf12]
- Updated dependencies [3ed07dc]
- Updated dependencies [25b09cf]
- Updated dependencies [867f10c]
- Updated dependencies [d5a83f9]
- Updated dependencies [799636f]
- Updated dependencies [c09afdf]
- Updated dependencies [e36ca03]
- Updated dependencies [d83feb6]
- Updated dependencies [63edf95]
- Updated dependencies [337b676]
- Updated dependencies [c2465cd]
- Updated dependencies [458e1c2]
- Updated dependencies [dd13518]
- Updated dependencies [b62813d]
- Updated dependencies [f68d93b]
- Updated dependencies [6321d2a]
- Updated dependencies [b1309b2]
- Updated dependencies [7a7c2ef]
- Updated dependencies [f718790]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [b1309b2]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [2bf3397]
- Updated dependencies [1077865]
- Updated dependencies [1077865]
- Updated dependencies [b1309b2]
- Updated dependencies [f0c159d]
- Updated dependencies [886642a]
- Updated dependencies [b1309b2]
- Updated dependencies [eaff448]
- Updated dependencies [3bedaa8]
- Updated dependencies [77cc6e1]
- Updated dependencies [afa1429]
- Updated dependencies [582dfcb]
- Updated dependencies [c3dc307]
- Updated dependencies [2a9727c]
- Updated dependencies [521bc15]
- Updated dependencies [997e4f3]
- Updated dependencies [4224853]
- Updated dependencies [4e6aad8]
- Updated dependencies [01b996e]
- Updated dependencies [b1309b2]
- Updated dependencies [5bc9b94]
- Updated dependencies [6999cce]
- Updated dependencies [4d16c8a]
  - @weasel-js/geom@1.19.0
  - @weasel-js/text@1.19.0
  - @weasel-js/font@1.19.0
  - @weasel-js/stroke@1.19.0
  - @weasel-js/paint@1.19.0
  - @weasel-js/registry@1.19.0

## 1.18.2

### Patch Changes

- 348fb68: Fixes to pasted tables, hatch pattern tiles and the dither protect texture.
  
  - A paste of an HTML table drops the white space a cell opens with, as a browser collapses it, so pretty-printed markup (`<td>\n  b\n</td>`) pastes as `a⇥b` instead of `a⇥ b`.
  - A `hatch` tile runs its diagonals and corner stubs far enough past the tile to cover a line wider than about 2.8 units, so a thick hatch no longer shows notches where the tiles meet. The SVG export draws the same tiles.
  - `protectTexture` makes a texture for a grid of no dots instead of throwing from `ImageData`; `dither` reads it as no protect mask.
- fc38c90: Fixes to pattern tiles, text bounds, markdown layout and pasted tables, and the image cache closes the bitmaps it drops.
  
  - A `chunks` tile whose `chunkSize` is zero, negative or NaN, or whose `density` is infinite, scatters no chunks. Before, a zero size looped forever building the tile and hung the page, and a negative one threw from the canvas. A `dots` tile with a negative or NaN `radius` draws no dot rather than throwing.
  - A text command's painted bounds reach each glyph's pen step as well as its advance, so a retained group no longer cuts off the end of an underline, strikethrough or overline that letter spacing carries past the last letter.
  - `layoutMarkdown` measures its width without spreading every line into one call, which overflowed the stack on a text of a million lines or so.
  - A pasted table row keeps a tab for each empty cell before a cell with text, so `a`, an empty cell and `b` paste as `a\t\tb` rather than `a\tb`.
  - The image cache owns its bitmaps and closes each one it drops: evicted to fit its budget, released with `releaseImage`, replaced by a sharper SVG raster, or landing for a load already released. Before, it dropped them without closing them, leaving their memory until garbage collection. **A bitmap taken from the cache with `getImageBitmap` is valid only until the cache drops it**, so read it again each frame rather than keep it. A draw command still holding a closed bitmap draws nothing. Work that holds draw commands across an `await` can call the new `holdImageBitmaps()` (from `@weasel-js/renderer` and `@weasel-js/core`), which keeps what the cache drops open until the hold is released; `writePdf`, `exportPagesPdf` and `sceneToLbx` hold one themselves. A `bitmapSrc` bitmap is still its maker's and is never closed.
- 30dd2dc: Fixes to PDF texture fills, retained bounds, canvas readback, SVG lengths and runtime bitmaps, hex colors and pattern tiles.
  
  - `writePdf` looks a texture paint up as the renderer does, so an image paint (`{ kind: 'image', src }`) the renderer has not drawn yet, and a tile pattern evicted from its cache, export instead of being skipped. A texture paint's `width` and `height` set the tile's size in the PDF, as they do on the canvas; it used to tile at the texture's pixel size. `getTexture` and `tileExtent` are exported from `@weasel-js/renderer` for this.
  - A path with no points and a sprites run of no sprites bound as empty, so neither stretches a retained surface, or a PDF group rasterized for its effects, to the whole buffer.
  - `WeaselRenderer.readPixels` and `readPixelsSync` throw a `RangeError` for a rect that is not whole device pixels. Such a rect used to come back with its rows misplaced.
  - `parseSvg` reads a length too large to hold (`width="1e400"`, `letter-spacing="1e400"`, `stroke-width="1e400"`) as unset, where it read an infinity.
  - `byteHex`, and every hex color written through it (`rgbaToHex`, `lerpPaint`, `colorLiteralToHex`), writes a NaN channel as `00`. It used to write the letters `NaN`, which nothing parses back.
  - A tile pattern whose `size` holds no whole pixel (0, a fraction below 1, negative, NaN, infinite) resolves no texture and draws nothing. In Chromium it used to throw out of the painter that resolved it.
  - `serializeSvg` writes an image, or an image pattern, drawn from a `bitmapSrc` bitmap (a canvas snapshot, a video frame) as a PNG data URL, so the exported file shows it. It used to write the bitmap's runtime name, which no other document can load. Where no 2D canvas can draw the bitmap (no DOM, a closed bitmap) it keeps the name and warns. `isBitmapSrc` is exported from `@weasel-js/core` alongside `bitmapSrc`.
- 07205dd: A stroke whose width is 0 draws nothing, whatever its per-vertex widths and marker sizes, on every path.
  
  - The renderer draws no marker head for a stroke with no width. Before, a head given its own `size` was drawn on a line that drew nothing, where SVG and PDF export drew neither.
  - A node's stroke with no width is no longer hit by a click or hover within its per-vertex widths or its heads (`inkReach`), where nothing is drawn.
  - `strokeEdgeNear` answers `null` for a stroke with no width, so the Girth tool no longer finds or drags edges of a stroke that draws nothing.
  - `inkWidth`, the tessellator's test of whether a width puts down ink, is exported from `@weasel-js/stroke`.
  - `resolveStroke`'s docs no longer say a stroke with no width can draw through its per-vertex widths.
- Updated dependencies [fc38c90]
- Updated dependencies [30dd2dc]
- Updated dependencies [b188aea]
- Updated dependencies [07205dd]
  - @weasel-js/text@1.18.2
  - @weasel-js/paint@1.18.2
  - @weasel-js/registry@1.18.2
  - @weasel-js/stroke@1.18.2
  - @weasel-js/font@1.18.2
  - @weasel-js/geom@1.18.2

## 1.18.1

### Patch Changes

- Updated dependencies [c9fb4d6]
  - @weasel-js/font@1.18.1
  - @weasel-js/text@1.18.1
  - @weasel-js/geom@1.18.1
  - @weasel-js/paint@1.18.1
  - @weasel-js/registry@1.18.1
  - @weasel-js/stroke@1.18.1

## 1.18.0

### Patch Changes

- fe6a382: Stroke, paint and alignment fixes:
  
  - A closed zero-length subpath (`M5 5Z`, `M5 5L5 5Z`) draws its round or square cap as a dot, as SVG strokes it.
  - A closed subpath's last vertex takes a mid marker.
  - An inner stroke at least as wide as a rect's narrower side fills the rect, as it does the same polygon, instead of turning the rect inside out and drawing outside it. `ribbonAligns` (stroke) and `alignedStrokeRectHolds` (paint) say when a rect's aligned ribbon is built in place.
  - An upright selection outline and the selection handles' outlines are aligned once; they were shifted for `align` and then shifted again by the renderer.
  - SVG export writes gradient stops in offset order, and a stop past 0..1 as the color the ramp has there, so the file reads back as the gradient the kit paints.
  - Interpolating two gradients pairs their stops by offset, not by list position.
- c7e8680: Text fixes from an audit:
  
  - An outline face registered again while its first file was still loading no longer builds the DOM face from the old file's bytes.
  - Registering a bidi engine or shaper (`registerBidi`, `registerShaper`) after text was first drawn now lays that text out again in its picking silhouette, in `textClusters` and in retained layers; it used to keep the order and widths from before. New `textEngineGeneration()` counts those registrations.
  - `runsToMarkdown` writes markers only where a flag changes, so two adjacent italic (or bold) runs no longer come back from `markdownToRuns` as bold (or plain).
  - The text edit overlay keeps a run's screen-pixel `fontSize` and `letterSpacing` (`{ px }`): it showed the run at the node's size and dropped the override on commit.
- e405e70: Renderer fixes from an audit:
  
  - A tensor mesh patch's four interior points are read in PDF's order (p11 p12 p22 p21), so the second sits beside corner 1 and the fourth beside corner 3; the two were swapped, which twisted any tensor patch whose interior was not symmetric, and `meshHandles` dragged the wrong interior point with corners 1 and 3. A sixteen-point patch authored against the old reading draws differently: swap its points 13 and 15 to keep its shape.
  - Cached marker heads are placed again when a stroke's `vertexWidths` change how finely its curve is flattened; a head on a curve could keep the position and angle of the previous widths.
  - After a WebGL context restore, a custom program that fails to compile again is dropped rather than drawn with the lost context's program, and a program whose compile failed while the context was being lost is compiled again.
- b93c1dd: Fixes from an audit of ui-logic, editor and the icon packages, and one definition each for decisions several packages answered separately:
  
  - The icons plugin reads the namespace of an `icons.gen` compiled to JavaScript, so its `icon()` calls are rewritten as a TypeScript one's are.
  - Releasing an icon table a second time no longer bumps the registry's version and notifies its subscribers.
  - `envPx` reads a token set to a bare `0` as 0px, as CSS does, instead of using its fallback or throwing.
  - New in geom: `trimNumber(n, places = 6)`, which pathToD, svg and the renderer's mesh writer now share. The mesh writer kept four decimal places where its comment said it matched svg's six; it now writes six.
  - New in geom: `rectBetween(ax, ay, bx, by)`, the rect two corners span, used by core's drag rect, marquee, area select, anchor marquee, insert extent, measurement and parallax, and by diagram's segment boxes.
  - New in registry: `freshId(base, taken, opts)`, the first free numbered id, used by core's `nextPageId`, diagram's stage, wire, group and sequence ids, and labkit's snapshot names.
  - paint exports `byteHex` and `lerpHueDeg`. core's `withAlpha01` and p-touch's lbx colors write hex through the first. theme's ramps blend hues through the second, so two anchors exactly opposite now blend the positive way round, as CSS's `shorter` does, where before they went the negative way.
  - gestures' `matchKey` takes a readonly key list, and routing's key bindings match through it.
  - ui-logic's `clampTo` is now geom's `clamp` under another name, and is deprecated.
- d025e1b: Renderer fixes from an audit:
  
  - A WebGPU renderer now compiles a WGSL program that declares a struct no uniform could hold, such as a helper struct with a `bool` member, a fragment input with `@builtin(front_facing)`, or a struct ending in a runtime-sized array. Laying the struct out used to throw, and the program drew nothing. A uniform that binds such a struct is still refused, and the error names the type.
  - WGSL array sizes and `const`s written with an `i` suffix (`array<vec4f, 2i>`, `const N = 3i;`) are now read. They used to throw `unknown array size`.
  - A WebGPU program now takes a write to one slot of an array uniform by its slot name (`u_ripples[2]`), as a WebGL program does. Such a write used to be dropped with a "uniform not found" warning.
- Updated dependencies [fe6a382]
- Updated dependencies [b7ef242]
- Updated dependencies [c7e8680]
- Updated dependencies [206b78d]
- Updated dependencies [a78c393]
- Updated dependencies [cfe8a8a]
- Updated dependencies [082fa2f]
- Updated dependencies [b93c1dd]
- Updated dependencies [5f9b5d0]
- Updated dependencies [d83476e]
- Updated dependencies [89b2c65]
- Updated dependencies [c675905]
- Updated dependencies [1e0adbb]
- Updated dependencies [2455bb4]
  - @weasel-js/stroke@1.18.0
  - @weasel-js/paint@1.18.0
  - @weasel-js/geom@1.18.0
  - @weasel-js/font@1.18.0
  - @weasel-js/text@1.18.0
  - @weasel-js/registry@1.18.0

## 1.17.3

### Patch Changes

- Updated dependencies [13c6f66]
  - @weasel-js/geom@1.17.3
  - @weasel-js/stroke@1.17.3
  - @weasel-js/text@1.17.3
  - @weasel-js/font@1.17.3
  - @weasel-js/paint@1.17.3
  - @weasel-js/registry@1.17.3

## 1.17.2

### Patch Changes

- d12d868: The canvas draws an inner- or outer-aligned stroke on outline-tier text on its own side of each glyph's edge, as `writePdf` already did. It used to draw the stroke centered on the edge whatever its `align`.
- 33c0cbd: `Stroke.dashOffset` sets how far into `dash` each subpath starts, as SVG's `stroke-dashoffset` and Canvas2D's `lineDashOffset` do. A negative offset starts before the pattern's beginning, and a non-finite one reads as 0. The canvas, `writePdf` and `serializeSvg` all draw it. `parseSvg` reads `stroke-dashoffset`, which it used to drop with no warning, and `svgNodesToKitDrafts` and `svgStrokeFromKit` carry it. A `{ px }` stroke resolves the offset with its dash, `lerpStroke` interpolates it, and a stroke-mesh cache entry is keyed on it.
  
  New in `@weasel-js/paint`, and re-exported from `@weasel-js/core`: `dashPhase(pattern, phase)` wraps a phase into one cycle of a pattern, and `scaledDash(stroke, k)` scales a dash and its offset together. A trimmed stroke's PDF dash phase is now written wrapped into one cycle (`[4 2] 4 d` where it used to write `[4 2] 10 d`), which draws the same.
- Updated dependencies [32e0dd5]
- Updated dependencies [dd926dc]
- Updated dependencies [c089c61]
- Updated dependencies [cc591ff]
- Updated dependencies [e6e7a72]
- Updated dependencies [d162fbb]
- Updated dependencies [019b877]
- Updated dependencies [47679f8]
- Updated dependencies [fce3d09]
- Updated dependencies [caf38d2]
- Updated dependencies [33c0cbd]
- Updated dependencies [90024bc]
- Updated dependencies [f6e234a]
- Updated dependencies [d3654a1]
  - @weasel-js/paint@1.17.2
  - @weasel-js/stroke@1.17.2
  - @weasel-js/geom@1.17.2
  - @weasel-js/text@1.17.2
  - @weasel-js/font@1.17.2
  - @weasel-js/registry@1.17.2

## 1.17.1

### Patch Changes

- @weasel-js/font@1.17.1
  - @weasel-js/geom@1.17.1
  - @weasel-js/paint@1.17.1
  - @weasel-js/registry@1.17.1
  - @weasel-js/stroke@1.17.1
  - @weasel-js/text@1.17.1

## 1.17.0

### Patch Changes

- 13ca1ea: `blur()` with an infinite or NaN radius draws the group unblurred. Its taps were spaced at NaN, so the group came out blank, and its reach was unbounded, so every frame ran the passes over the whole drawing buffer.
- d3820c9: A `chunks` tile draws a chunk crossing its edge again past the opposite edge, in the raster tile and in the shapes `tileGeometry` gives an SVG export. Such a chunk was cut off where the tile ended and nothing continued it in the next, so a chunks fill showed flat-sided chunks along a grid at the tile size.
- 7e3d359: Rotate by Measurement turns a stroked selection about the center of its drawn boxes, as a rotate drag does, rather than its pose boxes'.
  
  Inside `<SceneCanvas>`, snapping measures with the `drawnBoxes` and `boundsIncludeStroke` deps, so a host that overrides them snaps to the same boxes its move, align, resize and rotate measure. `createSnapSession2d` takes a `drawnBoxes` source for a host without a canvas.
  
  `Effect` gains `screenAnchored`, for a pass whose result depends on where in the drawing buffer a pixel lies. A retained layer running one is drawn again through a pan instead of being moved, and `dither()` sets it for a Bayer pass or an output grid, whose pattern used to slide with the content and snap back.
- d5cc782: The renderer draws through a backend-neutral GPU layer, with WebGL2 its only backend so far. What it paints is unchanged. Breaking for code written against the renderer's GL surface:
  
  - A registered paint kind's `bind` no longer touches GL. It returns `{ program, uniforms }`: the id of a registered program and its uniform values by name, which the renderer binds, sending `u_proj`, `u_model` and `u_origin` itself. `PaintBindContext` loses `gl`, `program` and `setProjAndModel`; `bindRamp(stops, unit, space)` becomes `ramp(stops, space)`, returning the atlas texture and its row's `v`; and it gains `createTexture` and `deleteTexture` for a kind that bakes its own texture. `PaintProgram` is gone; `PaintBinding`, `PaintTexture` and `PaintUniform` are new.
  - `ShaderProgram` is the layer's program handle. It exposes no `WebGLProgram` and no uniform locations: uniforms and textures are set by name (`set1f`, `set`, `setTexture`, …), and `has(name)` replaces `uniform(name) !== undefined`.
  - `UniformArray` drops `location`.
- e3a95da: `imagePending(src)` says whether a load of `src`, or a re-raster of a vector source at another size, is in flight: whether `subscribeImageReady` will hear of a new bitmap for it.
- ee9bc7f: An image node's `data.image` takes `previous`: a `src` the `kit:image` painter draws in place of `src` while `src` decodes, so swapping a node's picture no longer flashes the loading placeholder. It is drawn only once it has decoded and never loaded on its own account, and the failure mark still shows once `src` fails.
- 3517855: Outlined text keys its glyph stroke ribbons on the stroke's `nib`, `trim`, `vertexWidths` and `varyingWidthJoinThreshold`. They were left out, so two runs stroking the same glyph at the same width shared whichever ribbon was built first: a calligraphic outline could draw with a round pen, or a trimmed one whole.
- 8e888a9: Pick by what a canvas painted. `<SceneCanvas geometry={{ picking: 'pixels' }}>` takes its presses, hover and the
  `nodeAtPoint` dep from the canvas's id frames, so a custom shader, an effect, or a texture's transparent parts pick
  as they look rather than as their outline. Each pick reads the few pixels around the point, leaving out the nodes it
  has already found, so a node covered by another is still found and an `exclude` sees what is beneath the nodes it
  names. It falls back to `'shape'` before the first paint, without WebGL2, and for a pick asked for another view.
  
  The canvas handle gains `readIds(rect, options)`, the ids the canvas last painted over a rect; `pickAt` reads through
  it, and both take `exclude`, the `pickId`s to leave out. `WeaselRenderer.renderIds` takes `exclude` as well.
  
  In an id frame, paint that no group gives a `pickId` now leaves the ids beneath it as they were, instead of claiming
  its pixels for 0, so selection chrome or any other untagged overlay drawn over a node no longer hides it from a pick.
  A group with `pickId: 0` still claims its pixels for nothing.
  
  An id read for a point off the drawing now reads nothing, where it used to read the nearest edge pixel when the point
  was left of or above the drawing, and `renderIds` restores the context's framebuffer when a frame throws.
- ee7d8ce: A vector source whose re-raster at a larger size fails now fires `subscribeImageReady`, as a failed load does. A reader waiting for the sharper raster heard nothing before, and waited on whatever image landed next.
- cb58393: A retained layer that follows a pan now gets its margin when the retain budget is full but holds surfaces of layers that cannot follow the pan. Such a layer (a custom shader, a paint in screen units, or effects that do not say how far they reach) is drawn straight through while it moves and drawn again once it holds, so its kept pixels are dead weight for the pan; the renderer now frees them, largest first, before it refuses a margin or any other surface. Before, the margin went to whichever layer asked first, and the layers past the budget were drawn straight through for the rest of the pan. A layer refused a margin earlier in the pan gets one as soon as freeing those surfaces would make room.
- 5b39acd: `setImageMinification` draws retained groups again. Their surfaces were kept across the change, so an image inside one went on showing the old filtering until something else about the group changed.
- 454e8e1: The selection outline can follow a node's shape instead of its box. Set `outline: { follow: 'shape' }` on the `selectionOverlay` slot, or on `createSelectionOverlayLayer` / `createSelectionOutlineLayer` with `scene`, and each node's silhouette is stroked outward from its drawn edge (past its own stroke, when it has one) at the outline's width in screen pixels. An open path, such as a wire, is outlined around the band its stroke covers. A group, an unstroked open path, or a node with no outline to trace keeps its box, and `pad` applies to boxes only. Additive; the default stays `'box'`. An `outline` given without a `paint` now keeps the default color rather than painting nothing.
  
  `nodeOutline` takes an optional pose and silhouette context, for reading a node's outline somewhere other than its stored pose.
  
  `DiagramView` outlines selected shapes along their outlines, and an item carried over a shape highlights the shape rather than its box; a container keeps its box in both.
  
  `@weasel-js/geom` exports `flatSubpaths`, a path flattened into point runs split by whether each encloses area.
  
  `@weasel-js/renderer` no longer throws `RangeError: offset is out of bounds` cutting an inner or outer stroke against a fill made of sliver triangles.
- e78e03c: `registerProgram` and `registerEffect` take a program's source by shading language, so a program can carry WGSL for the coming WebGPU backend beside its GLSL. This breaks every caller: `registerProgram(id, '', frag)` is now `registerProgram(id, { glsl: { frag } })`, `registerProgram(id, vert, frag)` is `registerProgram(id, { glsl: { vert, frag } })`, and `registerEffect(id, frag)` is `registerEffect(id, { glsl: frag })`. A paint kind's `programs` entries take the same shape. Leaving out `vert` selects the kit's vertex shader; an empty string no longer does. The WebGL renderer draws from `glsl` and draws nothing for a program with only `wgsl`, reporting that once. A program that fails to compile is now reported once per source, not on every frame, and is not compiled again until its source is re-registered. WGSL sources are held but not yet drawn by anything.
- e95d9fc: An `ImageBitmap` made with `premultiplyAlpha: 'none'` now draws right on WebGL, as an image command and as a `registerTexture` pattern, where it used to come out too bright wherever it was translucent. WebGL uploads a bitmap as it holds its pixels, and nothing reports which kind those are, so a bitmap bound for an image texture is drawn once into a scratch 2D canvas, which premultiplies a straight one and leaves a premultiplied one as it is, and the texture is uploaded from that. WebGPU already premultiplied both.
- 9f29268: An animating stroke trim no longer rebuilds a translucent, vertex-colored, gradient- or pattern-painted stroke too large to batch, one built in a stretched view's metric, nor any stroke's marker heads. Such a stroke is clipped from its one cached ribbon in the shader, as an opaque solid one already was, and paints each pixel once through the stencil, so it does not darken where its ribbon turns. An untrimmed stroke too large to batch draws from the same ribbon, so a tween that ends at the full stroke looks as the stroke does with its trim removed; a translucent one no longer darkens at a sharp turn, and a vertex-colored one gives a sharp turn's overlap to the segment before it rather than splitting it at the bisector. Heads are built once and drawn under the transform that places them, so a trim only moves them. A head's own paint (`MarkerEntry.fill` or `outline.paint` other than `'line'`) is now resolved against the head's unplaced box and turns with the head, as a node's box paint turns with the node, where it was resolved against the placed head's axis-aligned box.
  
  `@weasel-js/stroke` adds `markerPlacements`, `markerShape`, `markerPlacementMap` and `markerPolylines`, which say where each head goes without building it.
- d90931a: The renderer can draw with WebGPU. `new WeaselRenderer({ gpu: { device, canvas }, width, height, dpr })` builds one synchronously from a `GPUDevice` the caller holds, and `requestRendererDevice()` returns the page's one shared device, or `null` where WebGPU is unavailable. `gpu.antialias: false` draws the canvas single-sampled, as WebGL's `antialias` context attribute does; the default is 4× multisampled. A lost device is reported once and the renderer draws nothing after it.
  
  `renderIdsAsync` reads ids back as a promise on either backend. `renderIds` stays synchronous on WebGL and throws on WebGPU, naming `renderIdsAsync`.
  
  On WebGPU a program or effect draws from its WGSL. A custom program's WGSL supplies `fn fragment(in: Varyings) -> vec4f`, and optionally `fn vertex(v: KitVertex) -> Varyings`, inside the kit's prelude; its own uniforms are a struct at `@group(1) @binding(0)`, its textures group-1 variables each beside a `<name>_sampler`. An effect's WGSL supplies `fn effect(in: EffectVaryings) -> vec4f`. Coordinates are top-left: `kit.fragOrigin` is the drawing buffer's corner counted from the top. A program or effect without WGSL draws nothing on WebGPU and is reported once. The built-in blur and vignette carry WGSL.
  
  A registered paint kind's WGSL supplies `fn fragment(in: PaintVaryings) -> vec4f`, and optionally `fn vertex(v: PaintVertex) -> PaintVaryings`, inside the kit's paint prelude, which reads the path vertex and declares `kit.proj`, `model`, `worldInv` and `origin`. `renderer.backend` says whether a renderer draws with `'webgl2'` or `'webgpu'`.
  
  Core's canvases take `backend: 'webgl2' | 'webgpu' | 'auto'` (`<Canvas>`, `<SceneCanvas>`, `<DrawCanvas>`, `<SceneViewCanvas>`), default `'webgl2'`, and `CanvasBackendProvider` sets it for every canvas beneath it. `'auto'` takes WebGPU where a device is available and every program registered so far has WGSL. The choice is made at a canvas's first paint, which waits for the device; a tile of a shared canvas always paints with WebGL 2.
  
  Breaking: `CanvasExtensionApi.pickAt` and `readIds` now return promises, so they read ids on WebGPU too. `readIdsSync` answers at once on WebGL and returns `null` on WebGPU; `geometry.picking: 'pixels'` reads it and walks the shapes where it is `null`.
  
  <!-- bump-approved: minor: maintainer — 1.17.0 release requested 2026-11-07 -->
- 84a8be0: `renderer.readPixels(rect)` reads back what the canvas's last frame left inside a rect of device pixels counted from its top-left, as premultiplied RGBA with rows top-down, on either backend. `readPixelsSync` answers at once on WebGL and throws on WebGPU. A WebGPU canvas keeps its last frame for this, as a WebGL canvas's preserved drawing buffer does. Core's `readCanvasPixels(canvas, rect)` reads a weasel canvas through whichever renderer paints it, and `canvasPaintsWith(canvas)` says which backend that is.
  
  The loupe's pixel mode works on WebGPU canvases: it reads its region through `readCanvasPixels`, and answers the color under the aim from that region.
  
  A WGSL program's uniform struct is laid out by WGSL's own rules, so where the browser has `uniform_buffer_standard_layout` an `array<vec2f, N>` or `array<f32, N>` member gets its real 8- or 4-byte stride rather than 16. Where it lacks the feature, a uniform struct that breaks the stricter uniform rules is refused when the program is built, naming the member, rather than drawing from misplaced values.
- df080bc: `<SceneViewCanvas worker>` paints its scene from a worker. The component hands its canvas to the worker with `transferControlToOffscreen`, and on each frame sends it only what changed: the changed nodes in their saved form, the pose overrides, and the view, size, and layer settings. The worker keeps its own copy of the scene and draws it with its own renderer. Hit-testing, input, and overlays stay on the page. The worker's module imports `serveSceneRender` from the new `@weasel-js/core/render-worker` entry and registers whatever paints a node there: node shapes, fonts, paint kinds, shader programs (GLSL, WGSL, or both), and the scene registry. `alphaFor` still applies: the page calls it and sends the alphas that changed, and scroll offsets cross too. `workerRef` gives `snapshot()` in place of `toBlob`, which a transferred canvas no longer allows. A host that is not React drives `startSceneRenderWorker` from its own frame loop.
  
  The worker runs no loop of its own: it paints when the page's frame loop sends a frame, so it paints nothing while the canvas is off screen or the tab is hidden. A worker decodes raster images itself, and asks the page for an SVG source, which needs an `<img>` to rasterize.
  
  The renderer's `canvas` option takes an `OffscreenCanvas`. The image cache's own loader decodes rasters with `fetch` and `createImageBitmap` where there is no `<img>`, and `setImageLoader` replaces it. A worker's `self.fonts` loads invalidate glyphs the way `document.fonts` loads do.
  
  A worker view runs its own animator. The worker module registers animation programs by key (`serveSceneRender({ animations })`), and the page plays them through `workerRef.current.animator.play(key, params)` and steers them by id or key; their vertex-color and trim overrides paint as an `animator` does on the page. The animator moves on the page's frames, so it stops while the canvas is unseen, and given `clock` it follows a page clock: its pause holds the animations, and a seek back plays them backward. `hostAnimator` in `@weasel-js/animator` is that animator for any host that runs its own frames.
  
  An image node can draw a `bitmapSrc` bitmap in a worker view: the worker asks the page for it and is sent a copy. `bitmapSrc` names now carry a token of the realm that minted them, and `adoptBitmapSrc` puts a bitmap minted in another realm into the image cache under its name.
  
  `<SceneCanvas worker>` paints the scene layers from a render worker and the rest of the layer stack on the page: the layers below the scene and above it (grid, ghosts, selection and path-edit chrome, consumer layers) each paint into a page canvas of their own, stacked with the worker's, and the top one takes input. A page layer placed between two scene layers gives each part of the scene its own worker. The handle's `readIds` and `pickAt` read every canvas of the stack, the worker's a round trip away and in the page's `scenePickIds` numbering, and `readIdsSync` answers `null` there, so `geometry.picking: 'pixels'` walks the shapes. A prop worker mode cannot honor is a type error: `animator`, `paintInto`, `inputElement`, `backend`, and a scene slot's functions; the worker's canvas and the page's beside it paint with WebGL 2. The handle's `worker` gives the worker's animator and a snapshot of the whole stack.
  
  This changes `SceneCanvasProps` and `SceneViewCanvasProps` into unions of a page-painted and a worker-painted branch, which breaks a wrapper that writes `Omit<SceneCanvasProps<…>, K>`: an `Omit` of a union merges its branches, and the merged props are assignable to neither. Distribute it instead, `SceneCanvasProps<…> extends infer P ? (P extends unknown ? Omit<P, K> : never) : never`, as `LeanSceneCanvasProps` and labkit's `TrialSceneCanvasProps` now do. `SceneViewCanvas` also takes `dpr`.
- Updated dependencies [6539d70]
- Updated dependencies [b497b07]
- Updated dependencies [75ef6d9]
- Updated dependencies [12e9c39]
- Updated dependencies [9d25103]
- Updated dependencies [3b08834]
- Updated dependencies [ceff0c3]
- Updated dependencies [52fd33e]
- Updated dependencies [c29b1f7]
- Updated dependencies [454e8e1]
- Updated dependencies [8fd23c2]
- Updated dependencies [9f29268]
- Updated dependencies [d90931a]
- Updated dependencies [df080bc]
- Updated dependencies [305c461]
- Updated dependencies [a3ff22a]
- Updated dependencies [15a5e1d]
  - @weasel-js/geom@1.17.0
  - @weasel-js/paint@1.17.0
  - @weasel-js/stroke@1.17.0
  - @weasel-js/font@1.17.0
  - @weasel-js/text@1.17.0
  - @weasel-js/registry@1.17.0

## 1.16.2

### Patch Changes

- 944faa2: New package `@weasel-js/dither`: `ditherPixels` quantizes exported pixels to 1-bit ink by threshold, Bayer, Floyd–Steinberg or Atkinson, keeping protected regions at plain threshold, and `dither` is the same threshold and Bayer as a live renderer effect, on the screen grid or an output target's dot grid (`gridOnScreen`). The renderer gives every effect pass `u_windowOrigin`, where its buffer sits in the drawing buffer; a layer group's effect thunk now receives `LayerDims`, with `dpr`; geom exports `OutputGrid`.
- 8f2e1e1: Export, as types only, the declarations the public `.d.ts` files already named but no entry exported: core's
  `GestureLifecycleOptions`, renderer's `BatchStage`, and `ScopeNode`, `DepNode`, `ToolNode` and `LastOperationKeeper`
  from `@weasel-js/routing/react`. A consumer whose own declaration emit has to name one of them no longer gets TS2742.
- 12d3c17: Id frames, for picking and coverage masks. `WeaselRenderer.renderIds` draws a command list again into a buffer of its own, holding a second color attachment beside the color, and reads back which `GroupDrawCommand.pickId` each device pixel carries, culled to a `rect` when one is given. Every program writes the id output, a consumer's custom shaders and effects included, with no change to their source: the renderer adds it at compile time. A pixel takes the id of the last fragment to paint it at `minAlpha` or more, so a custom shader claims what it paints rather than its bounds, and a group's effects claim what they spread into. `idMask` turns an id buffer into a one-byte-per-pixel mask of chosen ids, the shape `ditherPixels`'s `protect` and `protectTexture` take.
  
  In core, every scene node's paint carries a `pickId` from `scenePickIds(scene)`, which names the node back; a canvas handle's `pickAt(x, y)` reads the id under a point of its last frame; and `RasterSession.renderIds` returns a headless render's ids. The dithering demo's "By mask" protects every dot a mark paints, plus its quiet zone, instead of rects alone.
- Updated dependencies [944faa2]
- Updated dependencies [847875c]
  - @weasel-js/geom@1.16.2
  - @weasel-js/stroke@1.16.2
  - @weasel-js/text@1.16.2
  - @weasel-js/font@1.16.2
  - @weasel-js/paint@1.16.2
  - @weasel-js/registry@1.16.2

## 1.16.1

### Patch Changes

- 3905b08: Redrawing a retained surface larger than one tile no longer costs more than drawing it whole: 4 layers of 1,000 commands with their pan margins at 2560x1600 went from 16.5–18.3 ms a redraw to 4.8–5.4, against 5.0–5.9 untiled (M5 Max, 4–6 fresh contexts each). Each tile now skips the commands that miss it at any depth, where it used to look only at the retained group's own children, so a layer whose commands sit inside one group staged every command in every tile.
  
  Text with a pattern or registered paint in `local` or `world` units now follows a pan in a retained layer, as a path with that paint does, instead of being drawn straight through while the view moves.
  
  `drawLayers` retains a layer that runs effects passes, its own or a group's inside it, from 10 drawing commands rather than 250 (`LayerRetainPolicy.minCommandsWithEffects`, also on `<Canvas retain>`): under a blur of radius 8, compositing such a layer was already cheaper than drawing it at 10 commands.
- Fixes to the stroke trim that shipped in 1.16.0, and a Trim row for the stroke panel.
  
  - Text ignores its stroke's trim everywhere now, not just on canvas. A trimmed text stroke used to cut each glyph's outline in PDF export (whenever a glyph was drawn as an outline), in Outline Stroke, and in Create Outlines. `resolveRuns` (text) now drops the trim, and `ResolvedRun.stroke` is typed without one.
  - SVG export writes a path stroke aligned `inner` or `outer` as its filled outline, the way it writes a variable-width stroke. It used to write it centered with a warning, so the SVG disagreed with the canvas and the PDF, trimmed or not. The path keeps its stroke at `stroke-width="0"` and records the alignment as `wzl:stroke-align`, which import reads back. Text strokes still warn.
  - An `object` pref leaf's dotted field (`'nib.angle'`) now reads and writes a field of a field. It used to read nothing and write a flat key named `nib.angle`, so the stroke panel's nib Angle and Thinnest rows never took effect. `prefObjectField` (prefs) reads one, and `prefObjectWithField` sets one, making the objects on the way and dropping one a cleared field leaves empty.
  - The stroke properties schema (core's default node properties, which draw's sidebar shows) has a Trim row after the markers: Start and End as fractions, and Pace once either is set. An edge held as a length, anchor or subpath disables its slider rather than being rewritten.
- b45f2cc: An animating `Stroke.trim` no longer rebuilds the stroke's ribbon every frame. For an opaque solid stroke too large to batch, the renderer builds the ribbon once, untrimmed, with an arc length on every vertex, and the trim clips it in the shader, so a tween changes a uniform; only the cut ends, a few triangles with their caps, and the marker heads are built per frame. A trim tween on a 1,000-anchor path now makes no ribbon rebuild after its first frame. Other trimmed strokes are still rebuilt trimmed: translucent ones, ones the batch takes, ones built in a stretched view's metric, vertex-colored ones, and any paint but a solid. `@weasel-js/stroke` exports what the clip is built from: `clipRibbon`, which builds the ribbon, and `clipWindow`, which turns a trim into the window of lengths to draw and the geometry for its cut ends.
- Updated dependencies [3afef45]
- Updated dependencies [5a2e82a]
- Updated dependencies [25a1ff7]
- Updated dependencies [6b503a5]
- Updated dependencies
- Updated dependencies [b45f2cc]
  - @weasel-js/geom@1.16.1
  - @weasel-js/registry@1.16.1
  - @weasel-js/stroke@1.16.1
  - @weasel-js/text@1.16.1
  - @weasel-js/font@1.16.1
  - @weasel-js/paint@1.16.1

## 1.16.0

### Patch Changes

- 63056ee: A stroke can now draw only part of its path. `Stroke.trim` is a `StrokeTrim`, `{ start?, end?, pace? }`, and the stroke draws the stretch between `start` and `end` in the order the path was authored. Each edge is a `TrimAt`: a bare number is a fraction of the whole path, `{ length }` an absolute distance, `{ anchor }` a vertex index (`2.5` is halfway along the segment after anchor 2) and `{ subpath }` a subpath index. `pace` (`TrimPace`) says what a fraction is a fraction of: `'length'` (the default) moves at constant speed, and `'anchor'` gives every segment an equal share. An edge omitted is the path's start or end, and a window whose start is at or past its end draws nothing. Lengths are exact arc lengths in the path's own space, so the cut doesn't move with zoom or flattening tolerance. Tween `end` from 0 to 1 to draw a line on, then `start` after it to draw it off.
  
  `markerStart` and `markerEnd` sit at each visible run's ends, so an end arrow rides the growing line; a run cut from a closed subpath takes neither. `markerMid` shows on the vertices inside the window. Dashes keep the pattern the untrimmed stroke has, so drawing on reveals the pattern rather than sliding it. Picking hits only the visible part of the stored trim. SVG and PDF export write the visible geometry, with curves split rather than flattened. SVG also writes `stroke-dashoffset` where a run starts mid-pattern. Import recovers no trim. Outlined text ignores its stroke's trim, since each glyph is stroked on its own.
  
  To animate a trim without ops or undo, `Animator.trimOverrides` is a `TrimOverrideRegistry` (with `TrimOverride` and `TrimEdge`), read at draw time the way vertex-color overrides are. `<SceneCanvas animator>`, `<SceneViewCanvas animator>` and `MinimapCanvas` paint it and repaint when an override is set or cleared. `renderSceneToCanvas`, `renderSceneToPixels` and `createPathLayer` take `trimOverrides` beside `colorOverrides`. core exports both as one `PaintOverrides` type, which each of those argument types extends. `NodePaintCtx.trim` and `NodeInk.trim` carry a node's trim to its painter. In diagrams, `EdgeStyle.trim` trims an edge, and `DiagramViewProps.animator` animates it by the edge's scene node id. The draw.io, Mermaid and DOT writers warn when they drop a trim, and the scene reader reads it back.
  
  New exports:
  
  - paint: `StrokeTrim`, `TrimAt`, `TrimPace` and `strokeTrimKey`, a stable cache key per trim. core re-exports the three types.
  - geom: `lengthTable`, `pathLengthTable`, `LengthTable`, `LengthRun`, `LengthSpan`, `lengthAtAnchor`, `anchorAtLength`, `lengthAtSubpath`, `lengthAtSegmentFraction`, `closingAnchor` and `pointAtLength`: exact pen-order arc length over 2D or 3D runs of lines and Bézier curves. Also `curveSpan`, `lengthAtCurve`, `runSegments`, `CurvePosition` and `CurveSpan`, which name a place on a path as a segment and curve parameter so every flattening cuts at the same point. Also `segmentLength(coords, dim, a?, b?)` and `segmentTAtLength(coords, dim, length, total?)` over flat control points, and the new fields `StrokeHitTestOptions.span` and `Polyline.closeAnchor`. In `geom/tessellate`: `polylineAtCurve` and `PolylinePlace`. In `geom/3d`: `pointAtLength3`.
  - stroke: `resolveTrim`, `trimSpan`, `trimmedPath`, `TrimmedPath`, `trimmedRuns` and `TrimmedRun`. `splitForDash` takes an optional `phase`.
  - animator: `ColorOverrideRegistry.subscribe`.
  - svg: `SvgStroke.trim` and `SvgStroke.dashOffset`. svg now depends on `@weasel-js/stroke`.
  
  Breaking and behavior changes:
  
  - `buildSceneViewCommands` (core) takes a `PaintOverrides` object as its seventh argument instead of a `ColorOverrideRegistry`. Pass `{ colorOverrides }` where you passed the registry.
  - `ColorOverrideRegistry.has(id)` (animator) no longer counts a target that was asked for and never moved. It is true only for an override from `set`, or for a target an animation has committed.
  - `measurePath` and `pointAlongPath` (geom) now measure exact arc length rather than a flattening. Lengths and points move by up to a few hundredths of a unit on curved paths, and a label at 0.5 now sits where a trim at 0.5 cuts. `flattenTolerance` now affects only the headings and the `nearest` search.
  - Rounded corners are measured by their exact arc length rather than by a fixed 32-step table, so corner segment lengths change slightly.
  - `pathThroughPoseFrame` (geom) rounds a path's `corners` before applying a stretch or skew, as the renderer does, and returns them already rounded. A uniform frame still keeps them as corners.
  - `extractPolylines` records, in `closeAnchor`, the anchor of a closing point it drops as a duplicate of the first.
  - Diagram edges whose style sets no width now draw at `EDGE_STROKE_WIDTH`, 1.5, instead of 2 (`DEFAULT_EDGE_STROKE` and `themeEdgeStroke`).
  - `svgPaintFromKit`, `svgStrokeFromKit` and `SvgKitPose` moved to their own module in svg; they are still exported from the package root.
- f9cfd00: Degree and radian conversions in these packages use geom's `DEG_TO_RAD` and `RAD_TO_DEG` instead of
  writing `Math.PI / 180` out by hand. Results are unchanged up to floating-point rounding.
- Updated dependencies [63056ee]
- Updated dependencies [f9cfd00]
  - @weasel-js/paint@1.16.0
  - @weasel-js/geom@1.16.0
  - @weasel-js/stroke@1.16.0
  - @weasel-js/text@1.16.0
  - @weasel-js/font@1.16.0
  - @weasel-js/registry@1.16.0

## 1.15.2

### Patch Changes

- Updated dependencies [507f539]
- Updated dependencies [c6edab2]
- Updated dependencies [a4138b6]
- Updated dependencies [5a0375b]
- Updated dependencies [f1906a8]
- Updated dependencies [6544399]
- Updated dependencies [5f6111b]
  - @weasel-js/paint@1.15.2
  - @weasel-js/geom@1.15.2
  - @weasel-js/stroke@1.15.2
  - @weasel-js/registry@1.15.2
  - @weasel-js/text@1.15.2
  - @weasel-js/font@1.15.2

## 1.15.1

### Patch Changes

- Updated dependencies [d2110bc]
- Updated dependencies [2992b55]
- Updated dependencies [937167e]
  - @weasel-js/font@1.15.1
  - @weasel-js/text@1.15.1
  - @weasel-js/geom@1.15.1
  - @weasel-js/stroke@1.15.1
  - @weasel-js/paint@1.15.1
  - @weasel-js/registry@1.15.1

## 1.15.0

### Patch Changes

- 2bdba7b: An inside- or outside-aligned stroke on a fill that is not convex now stays in the batch: its ribbon
  is cut on the CPU against the fill's triangles, where it used to end the run and draw through a
  stencil pass. A fill that draws through the stencil itself, a fill whose triangles would take too long
  to cut against (a many-pointed star of a few hundred edges, say), and a stroke with per-vertex colors
  still take the stencil.
- 719d457: A convex clip of up to eight straight edges no longer breaks the batched run on a target where the batch shader cannot
  clip it: a multisampled canvas (the browser default), a retained surface, or an effect's target. Staged geometry is cut
  to the clip's half-planes on the CPU instead of the clip going on the stencil, and a turned item across a rect clip
  there is cut too rather than sent to the stencil. A cut point on a slanted edge is not one the rasterizer can hold, so
  a sample within its snapping distance of the clip's edge can land the other way from the stencil's.
  
  An inner or outer stroke on a fill that is one convex ring, curved or straight, is cut to its side of the fill on the
  CPU and joins the run, where it used to flush the run and draw itself through a stencil pass. A stroke with per-vertex
  colors, or on a fill that is not convex, keeps the stencil.
- b7d362d: An even-odd fill whose contours neither cross nor touch now tessellates to an ordinary triangulation (`earcut`, rings
  nested an odd number deep cut as holes) instead of a per-contour fan with `requiresStencil`, so the renderer stages it
  into the batched run like a nonzero fill. Contours that cross, touch, or overlap are first rebuilt as the boundary of
  their even-odd fill, the way crossing nonzero outlines already were, and a contour of no area is dropped; only a fill
  whose crossings would cost more than `MAX_EVENODD_RESOLVE_WORK` (now exported from `@weasel-js/geom/tessellate`) to
  resolve keeps the stencil fan.
  
  The stencil's cover pass now paints each pixel of an even-odd fill once: a translucent fill whose fan overlapped
  itself, such as a concave outline, used to blend once per overlapping triangle and come out too opaque.
- e05ddd3: Small atlas text keeps its weight and position as it moves between pixels. A glyph small enough for area
  coverage now draws on a quad grown by `GLYPH_AREA_MARGIN` (one device pixel, new in `@weasel-js/font`) on
  every side, and the shader reads the margin as empty rather than as the next glyph in the atlas. The quad
  used to be the glyph's atlas cell, whose padding is narrower than the ink area coverage puts down past an
  outline, so on a multisampled canvas the pixels its edges crossed were dimmed by the samples they missed:
  a 7.2px Inter `H` swung 0.37px as it stepped through a pixel, and 0.10px now. `glyphCoverage` in
  `GLYPH_COVERAGE_GLSL` takes a sixth argument, `cell`, which runs 0 to 1 across the grown quad; a program
  pasting it in passes it, or a constant where its quads do not grow.
- a1cb281: Images drawn at half their size or smaller are now smoothed through mipmaps by default: `imageMinification` defaults
  to `'auto'` on `WeaselRenderer` and `<Canvas>`, which builds an image's mipmaps the first time a frame draws the whole of
  it that small. This changes the pixels of every image drawn small; pass `imageMinification: 'linear'` for the old
  single-tap look. A draw with `source` and a `sprites` run never sample mipmaps, under any mode, so a sprite-sheet cell
  drawn small no longer takes color from the cells beside it under `'mipmap'` or `'auto'`.
- fbc7ebf: A pattern fill (`kind: 'texture'`) on a path, a stroke or an outline glyph now joins the renderer's batched run instead
  of drawing for itself: its tile takes a texture slot in the run and each vertex carries its tile coordinate, so a
  pattern no longer flushes the solids, gradients, images and text around it. What it paints is unchanged, opacity and
  group color matrix included.
- d25ad30: A runs array can now be refilled in place. `clearRuns(runs)` in `@weasel-js/text` forgets what the layout and
  paint caches hold for it while leaving it filed, `resolveRunsInto(out, runs, style)` resolves into an array the
  caller owns, rewriting each run object whose optional fields match, and `textCommandFromRunsInto(cmd, …)` in
  `@weasel-js/renderer` refills a text command and its runs. Core re-exports all three.
  
  A HUD text widget now keeps one command and one runs array for its life and refills them when its text, color
  or family changes, so a readout rewritten every frame no longer allocates a command, its runs, or a cache
  entry per label. What its `draw` returned shows the widget's current text rather than a snapshot of the
  text it had then.
- Updated dependencies [3f13a49]
- Updated dependencies [d40f593]
- Updated dependencies [b7d362d]
- Updated dependencies [a95d3a4]
- Updated dependencies [e05ddd3]
- Updated dependencies [30bf607]
- Updated dependencies [48b6c4c]
- Updated dependencies [d25ad30]
- Updated dependencies [fce0494]
- Updated dependencies [51ca29e]
  - @weasel-js/font@1.15.0
  - @weasel-js/text@1.15.0
  - @weasel-js/geom@1.15.0
  - @weasel-js/stroke@1.15.0
  - @weasel-js/paint@1.15.0
  - @weasel-js/registry@1.15.0

## 1.14.2

### Patch Changes

- 012cae5: Shader commands and mesh gradients stay exact far from the origin. A shader command's kit vertex stage now
  takes `u_worldOrigin`, a world point near its bounds, and `u_screenToLocal`, composed in doubles, and exposes
  `v_worldLocal`, the world point measured from that origin, beside `v_world`, which it now computes from them
  rather than by inverting `u_view` in float32. A consumer shader drawing detail far out reads `v_worldLocal`
  (a periodic one, `mod(u_worldOrigin, P) + v_worldLocal`); `u_screenToLocal` and `u_worldOrigin` are kit
  uniforms, so a shader must not set them. `PaintBindContext.spaceInverse` takes an optional point to measure
  paint space from, subtracted in doubles; the mesh gradient measures from its bake's corner and its vertex
  stage takes `u_origin`, so its geometry is rebased like the kit's own paths.
- 56f9771: Small atlas text keeps its ink where it moves. Where a pixel spans more than `GLYPH_AREA_FROM` (0.2) field
  units, about 30px an em on a runtime canvas page and 40 on Inter's baked atlas, `glyphCoverage` blends
  toward the mean of four field taps on a rotated grid, a box filter over the pixel, and takes nothing else
  from `GLYPH_AREA_FULL` (0.3) up. A stem narrower than a pixel no longer inks by where it sits, so a 16px
  `H`'s ink centroid stays within 0.04px of its position at every sub-pixel offset, where it swung by 0.66px.
  
  The taps cost nothing elsewhere: only a run holding glyphs that small draws with a build of the batch program
  that has them, and every other run's fragments cost what they did before (`fill-rate`'s `batch` and
  `batch-glyph-large`, teitou). A fragment taking the taps costs about 2.2 times a plain one.
  `GLYPH_POINT_COVERAGE_GLSL` is the coverage without them, and `glyphNeedsArea` says which a caller staging
  glyphs needs.
  
  This changes `GLYPH_COVERAGE_GLSL`'s contract: a program pasting it in must first define
  `vec4 glyphTap(vec2 uv)`, returning the atlas sample at `uv` through `textureLod` at level 0, because the
  taps run inside a branch where `texture()` would take its level from an undefined derivative.
- dedcb92: Nested rect clips stay in the batch. Clipping in the batch shader now merges planes that face the same way, so any depth of nested axis-aligned clips keeps four planes, and a slanted item across them no longer falls back to the stencil. 512 such items across three nested clips went from 3,584 draws to 32.
- c5cba19: Building a text command allocates less. `resolveRuns` sizes its result up front and builds each run with its fields in one literal, `textCommandFromRuns` resolves the style into a reused object through the new `resolveTextStyleInto`, and a HUD text widget keeps its fill and style objects while its color and font hold. Additive: `resolveTextStyleInto(out, style, paint, scale)` from `@weasel-js/text` writes what `resolveTextStyle` returns into `out`, clearing `script`, `lang` and `stroke` when the new resolution has none.
- 64b59af: A fill or a centered stroke with `vertexColors` joins the batch with the solids, images, gradients, and text
  around it, rather than ending the run and drawing alone with a color buffer created and deleted every frame.
  The colors are interpolated and mapped by a group's color matrix as before. An even-odd fill, an inside- or outside-aligned
  stroke on a polygon, and a mesh past the batch's vertex cap still draw for themselves.
- Updated dependencies [56f9771]
- Updated dependencies [3c3e00b]
- Updated dependencies [9b0c6ee]
- Updated dependencies [4bba14d]
- Updated dependencies [c5cba19]
- Updated dependencies [dec74a9]
  - @weasel-js/font@1.14.2
  - @weasel-js/text@1.14.2
  - @weasel-js/registry@1.14.2
  - @weasel-js/stroke@1.14.2
  - @weasel-js/geom@1.14.2
  - @weasel-js/paint@1.14.2

## 1.14.1

### Patch Changes

- @weasel-js/font@1.14.1
  - @weasel-js/geom@1.14.1
  - @weasel-js/paint@1.14.1
  - @weasel-js/registry@1.14.1
  - @weasel-js/stroke@1.14.1
  - @weasel-js/text@1.14.1

## 1.14.0

### Patch Changes

- d6221a7: A convex clip that is not an axis-aligned rect (a rect turned off the axes, a convex polygon of up to eight edges) no longer breaks the batch on a single-sampled canvas: the batch shader tests each fragment against the clip's edges, snapped to a sixteenth of a device pixel, and keeps exactly the pixels the stencil would. On a multisampled canvas, which is the browser default, such a clip still goes on the stencil: WebGL2 gives a fragment shader no way to keep some of a pixel's samples and drop the rest.
  
  `DrawContext.batchFillMatrices` is replaced by `DrawContext.batchVariants`, which also carries the hull-clipping builds; code that builds its own `DrawContext` and set the old field needs to set the new one.
- 7b048f4: A group's effects now run in a buffer covering what the group paints, grown by how far its effects reach, rather than one the size of the drawing buffer. Content just past the edge of the canvas is drawn into it, so a blur or shadow of a shape lying off the canvas now reaches in across the edge, where before it was missing. A small blurred group runs its passes over its own rect, not the whole canvas. Effects that do not set `reach`, and composites that change pixels outside their group (`destination-in`, `copy` and the like), still run over the whole canvas. A retained layer holding a group whose effects set `reach`, an isolated group or a composite group now follows a pan like any other retained layer. Effect buffers are pooled by size, and a size no group used in a frame is freed at the start of the next.
- aba8563: Inside a group's effects buffer, a retained group's surface and the offscreen paint behind text filled with a registered paint kind now cover the buffer's whole window rather than stopping at the drawing buffer. Content of either lying just past the edge of the canvas now feeds a blur or shadow around it, as a direct draw already did.
- 2f3d924: Text runs can turn their glyphs. A `StyledRun`'s new `rotate` turns each of its glyphs that many degrees, clockwise, each about its own pen on the baseline, as SVG's `rotate` does; the glyphs keep their places along the line. Layout carries it on each `PlacedGlyph` as `rotate`, and the renderer draws it on every tier: atlas and canvas quads, color glyphs and outline glyphs, with painted bounds grown to hold the turned glyph. `textToPath`, `textClusters` and PDF export turn the glyphs the same way.
  
  SVG import reads `rotate` on a `<text>` or `<tspan>` instead of warning: each value turns one glyph, a glyph past the end of a list takes its last value, and a `<tspan>`'s own list wins over the text's. A list naming different angles over white space SVG collapses is reported and not read. Export writes a run's turn as `rotate` on its `<tspan>`.
  
  This adds API: `StyledRun.rotate`, `ResolvedRun.rotate`, `PlacedGlyph.rotate`, `LaidOutOutlineGlyph.rotate`, `glyphTurn`, and `penX` and `rotate` on `LaidOutQuad`. `QUAD_STRIDE` is now 11: each packed quad in `LaidOutGroup.quadData` gains its pen and its turn after `baselineY`, so code reading `quadData` by a hard-coded stride of 9 breaks.
- 8763fc3: An `{ kind: 'image' }` paint with no `width`/`height` tiles an SVG at the picture's natural size, so an image node with the same `src` re-rasterizing it larger no longer makes the tile jump. `TextureEntry` gains an optional `size`, the extent a texture stands for when its pixels are a resampling, which a texture paint with no extent tiles at.
- b0a55a6: A fill or stroke can now tile a picture: `{ kind: 'image', src, width, height }`, a new pattern paint kind beside the built-in tiles. `src` is anything an `<img>` loads, and a `data:` URI makes the paint carry the picture itself, so it saves, copies and exports with nothing stored beside the document. `width` and `height` are the tile's size in paint units; left out, the picture's pixel size is used. The fill draws nothing until the picture has decoded, then repaints.
  
  This adds API. `@weasel-js/paint` exports `ImagePatternPaint`, `TileExtent`, `ResolvablePatternKind` and `isImagePatternPaint`, and `isPatternPaint` now answers true for an image paint. `TexturePaint` takes an optional `width` and `height`, which set its tile size in place of the texture's pixel size. `resolveFillPattern` resolves an image paint to a `texture` paint. Code that switches over every `Paint` kind meets a new member.
  
  `@weasel-js/svg` writes an image paint as a `<pattern>` holding one `<image>` that fills the tile, and reads that structure back from any editor's SVG, `xlink:href` included. An image paint with no `width` and `height` cannot be sized as an SVG pattern and is left out with a warning.
  
  `PatternPicker` gains an image swatch after the tiles that opens a file picker. The picked file is stored as a `data:` URI, re-encoded down to 1024 px on its longest side if larger (an SVG is kept as it is), and the size switch then sets the tile's longest side to 32, 64, 128 or 256 units. A new `readImage` prop replaces that step for an app that stores images elsewhere. `readImageFile`, `seedImagePattern` and `MAX_STORED_IMAGE_SIDE` are exported.
- 8e6ed97: A `PolygonPath` can carry an `origin`, the point its `coords` are measured from, in doubles; a `Mesh` built from one carries it too. This adds API. Far from 0 a float32 coordinate loses its fraction (at x = 262,144 it sits on a 1/32 grid, 2 px at 64x); measured from an origin beside the shape it keeps it. `PathBuilder.setOrigin(x, y)` builds such a path from points given in the path's own space.
  
  The renderer draws one where its origin puts it, batched or by its own draw, filled, stroked, clipped, and culled. `tessellate`, `tessellateStroke`, `markerHeads`, `strokeToPath`, `transformPath` and `boundsOfPath` honor it, and so does a node's stroked bounds.
- 941f382: A slanted item (a turned rect, a mesh, a slanted glyph) crossing an axis-aligned rect clip no longer breaks the batch on a single-sampled canvas: the rect clip goes to the batch shader as four half-planes for that item, while axis-aligned items inside it are still cut on the CPU. To make the two agree pixel for pixel, a rect clip on such a canvas now has its edges snapped to a sixteenth of a device pixel, the grid convex clips already use, so an edge that sat within a thirty-second of a pixel of a pixel center can now keep or drop that column. On a multisampled canvas nothing changes.
  
  `ClipEntry` gains a required `uncutHulls` field; code that builds clip entries itself needs to set it.
- 561472d: Looking up a text command's layout and painting builds no options or result objects per command per frame: the renderer refills one of each. Every text command drawn pays this, unchanged ones included.
- c66c536: Copying a retained surface out of its multisampled buffer now leaves whichever framebuffer was bound before it, rather than the default one. No drawn output changes: the one caller already rebound its target afterward.
- cbb344e: `DEFAULT_RETAIN_BUDGET` is 384 MiB, up from 256. With the smaller scratch buffer a frame peaks lower than before, and 16 canvas-sized world layers at 1280x800 and dpr 2 now get the margins a pan needs: a pan frame costs 0.35 of submitting them, where it cost 0.98.
- 4c0141f: A group carrying `retain` that also has `effects` or `isolate` is now retained: its surface keeps what the group's own buffer composites, effects run, so a still frame runs none of its passes. A retained group inside another group's effects buffer, such as a layer in a `LayerGroup` with effects, now composites into that buffer instead of drawing straight through; it is drawn single-sampled there, as drawing into that buffer is. `drawLayers` now marks a layer with `effects` for retaining under the same rules as any other layer. A retained group inside another retained group is still drawn straight through.
- d3fdba8: A retained group holding a custom shader drawn through the kit's vertex shader now keeps a surface covering only the shader's `bounds`, not the whole drawing buffer. Adds a kit uniform: a fragment shader that declares `uniform vec2 u_fragOrigin;` is given the offset to subtract from `gl_FragCoord.xy` to get its device pixel in the renderer's own drawing buffer, which a tile of a shared canvas, a group's effects and a retained surface each move. A program reading `gl_FragCoord` without declaring it, or supplying its own vertex shader, still makes its retained layer keep a whole-buffer surface.
- f9282f7: A retained world layer now keeps its surface through a pan. `drawLayers` marks an unchanged world layer for retaining while the view only translates, and stops only for a zoom. The renderer composites the kept surface moved when the pan is a whole number of device pixels and what it drew still covers the buffer; past that it draws the surface again with a margin of an eighth of the buffer past each edge, so following pans keep reusing it. A pan by a fraction of a device pixel draws the layer straight through, keeping the surface, until the view holds for a frame. A layer holding a custom shader, a gradient or pattern in screen units (the default), a world-unit paint with no view matrix, a texture paint on text, or a group with effects, isolation or a composite operator is drawn straight through while the view moves instead, since those do not move with it, and drawn again once it holds; so is a layer whose margin the budget has no room for. `RetainedSurfaces.lookup` now returns what to do (`kept`, `redraw` with the window to draw, or `through`) rather than pixels or `null`; `RetainedSurfaces` is internal.
- 0509c29: A retained surface larger than 1024 device pixels on a side is drawn in tiles of that size, each resolved into its place in the surface, so the multisampled scratch buffer a frame that redraws holds is at most 1024x1024 rather than as large as the largest surface: 38 MB at 4x, with the single-sampled copy tiles resolve through, where a surface with pan margins on a 2560x1600 buffer took 205 MB. A child whose bounds miss a tile is not drawn for it. The pixels match drawing the surface whole, except that a sample an edge passes within float rounding of can flip. A frame that redraws costs more: redrawing four layers with pan margins at 1280x800 and dpr 2 took 9.7 to 15.5 ms tiled, against 9 ms whole.
- 3803ba2: A retained layer holding text gets a surface the size of its text rather than the whole drawing buffer. Text is bounded by its laid-out glyphs, each grown by a margin for ink past its advance cell (half an em beside it, an em and a half above its baseline, an em below) and by its run's outline stroke. The same bound now also culls a group with `effects` that holds text, and sizes the raster a PDF export draws such a group into.
- f645651: Text rewritten every frame stops allocating its layout and quad arrays. Adds API: `dropRuns(runs)` tells the text caches a runs array will not be laid out again, and `cachedLayoutRuns` and `cachedPaintRuns` take a last argument, `'keep'` (the default) or `'read'`, for a caller that is done with the result before its next call. A layout that no runs array files, that the structural list has let go, and that every caller only read gives its arrays to the next layout and painting of the same size. The renderer reads; a HUD text widget drops the runs it replaces. Results are unchanged.
- 95eb9d3: Drawing a text command whose runs and options have not changed builds no strings and no style object. `cachedLayoutRuns` compares a runs array's last options field by field before building its variant key, `cachedPaintRuns` answers a runs array asked again at the same outline threshold without building its paint key, and `drawText` reads the four style fields it lays out with instead of resolving the whole style each frame.
- 7507e13: Drawing a glyph group allocates less each frame. `textureCacheKey` and `glyphFieldScale` keep their last answer, which is nearly always the next one asked for, rather than building a new string and pair per group, and the renderer stages a group's text color through one reused array where no color matrix maps it. Every frame of a static label pays these, as well as text that changes.
- Updated dependencies [79357fc]
- Updated dependencies [38bb299]
- Updated dependencies [e1bbdcd]
- Updated dependencies [e974dba]
- Updated dependencies [30582cb]
- Updated dependencies [2999820]
- Updated dependencies [b142892]
- Updated dependencies [ec07e24]
- Updated dependencies [6d5f7c2]
- Updated dependencies [14f8583]
- Updated dependencies [2f3d924]
- Updated dependencies [783756a]
- Updated dependencies [2692828]
- Updated dependencies [b0a55a6]
- Updated dependencies [e7fca17]
- Updated dependencies [64d4e97]
- Updated dependencies [d7d29f9]
- Updated dependencies [a58fb4f]
- Updated dependencies [8e6ed97]
- Updated dependencies [6b1b532]
- Updated dependencies [5af16a6]
- Updated dependencies [966c37f]
- Updated dependencies [9ef7751]
- Updated dependencies [d68c4f8]
- Updated dependencies [2e4943e]
- Updated dependencies [8e2c8c8]
- Updated dependencies [78213f7]
- Updated dependencies [0fc0e50]
- Updated dependencies [058fcdf]
- Updated dependencies [dc6f83a]
- Updated dependencies [880f2b0]
- Updated dependencies [4a8b5be]
- Updated dependencies [32889fc]
- Updated dependencies [1fb8193]
- Updated dependencies [ab41dea]
- Updated dependencies [f645651]
- Updated dependencies [5399b45]
- Updated dependencies [55375c0]
- Updated dependencies [486ff61]
- Updated dependencies [23dcddf]
- Updated dependencies [f2acefd]
- Updated dependencies [95eb9d3]
- Updated dependencies [ff3c2ad]
- Updated dependencies [b0d5f18]
- Updated dependencies [7507e13]
- Updated dependencies [97d889f]
- Updated dependencies [9adc0cd]
- Updated dependencies [24e03ff]
- Updated dependencies [b43c94c]
- Updated dependencies [dfdc8a6]
- Updated dependencies [e23101b]
  - @weasel-js/font@1.14.0
  - @weasel-js/text@1.14.0
  - @weasel-js/stroke@1.14.0
  - @weasel-js/paint@1.14.0
  - @weasel-js/geom@1.14.0
  - @weasel-js/registry@1.14.0

## 1.13.0

### Patch Changes

- 16464c5: `cullDrawCommands` now culls a group with effects: it drops one whose children's bound, grown by
  how far its effects reach and cut by its clip, misses the cull rect, and keeps it whole otherwise. A
  group whose effects do not say how far they reach is still always kept. Effect reach is in device
  pixels, so `cullDrawCommands` takes the density as a new, required fourth argument, `dpr`.
  
  That density reaches a layer through a new `LayerDims` type, `Dims` plus `dpr`, which is what
  `RenderLayer.draw` and `deps`, `drawLayers`, `drawOneLayer`, `CanvasViewHandle.draw` and hud's
  `HudContentCtx.dims` now take. A layer written against `Dims` still type-checks; code that calls
  `draw` itself must pass `dpr`. `SceneViewCull` gains `dpr` too, which `sceneViewFrame` and
  `renderSceneToCanvas` fill from their `dpr` argument. These are breaking for direct callers.
- 9a76fb5: A text layout holds its code points in columns of numbers, and painting it reads them there, so text re-laid out every frame — a HUD readout — no longer leaves a cell, a placed glyph and a quad object per glyph for the garbage collector. A line's `cells` and `glyphs` and a group's `quads` read as before, built the first time something reads them. A `LaidOutGroup` gains `quadData`, its quads packed `QUAD_STRIDE` (exported) numbers each, which is what the renderer draws from, and a color group gains `colorGlyphs`.
- Updated dependencies [9a76fb5]
- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/text@1.13.0
  - @weasel-js/geom@1.13.0
  - @weasel-js/stroke@1.13.0
  - @weasel-js/font@1.13.0
  - @weasel-js/paint@1.13.0
  - @weasel-js/registry@1.13.0

## 1.13.0-rc.0

### Patch Changes

- Updated dependencies [7e5f9e3]
- Updated dependencies [c7516cd]
- Updated dependencies [8c39126]
- Updated dependencies [769eef8]
- Updated dependencies [4c113da]
  - @weasel-js/geom@1.13.0-rc.0
  - @weasel-js/stroke@1.13.0-rc.0
  - @weasel-js/text@1.13.0-rc.0
  - @weasel-js/font@1.13.0-rc.0
  - @weasel-js/paint@1.13.0-rc.0
  - @weasel-js/registry@1.13.0-rc.0

## 1.12.0

### Patch Changes

- 929736f: `@weasel-js/pdf` draws a group's Porter-Duff `composite` exactly instead of source-over. With a `rasterize` hook, a group whose composite is anything but `source-over` is handed to the hook together with everything the page drew before it, inside the groups it sits in, so the renderer composites it onto its real backdrop; the raster is placed on white paper over the group's bounds, or over the whole page for an operator that clears what the group leaves empty. An isolated group holding such a composite is rasterized whole. The hook's signature is unchanged; without one, a composite is still drawn source-over and reported in `skipped`.
  
  `@weasel-js/renderer` exports `leavesUncovered(composite)`, whether an operator leaves the destination as it was wherever the source is empty, and `readsBackdrop(commands)`, whether any group in a list has its own composite.
- d9fd036: `@weasel-js/pdf` rasterizes a group with effects over the group's bounds grown by how far its effects reach, rather than over the whole page, so a small blurred badge no longer costs a full-page bitmap. An `Effect` can now say how far it reaches with the new optional `reach`, in device pixels; `blur` sets it, and `effectsReach` (`@weasel-js/renderer`) adds up a stack's. An effect without one, such as `vignette`, still covers the whole page. The renderer's retained surfaces use the same bound, and `commandsBounds` takes the scale the commands will be drawn at.
  
  `screen`-unit paint inside a rasterized group now lands in the PDF where the vector path puts it, in page points rather than raster pixels. `WeaselRenderer.render` takes `screen` in its options, naming what screen space is when it is not the drawing surface, and `renderSceneToPixels` and a raster session's `render` pass it through as `screen`.
- Updated dependencies [dbd6711]
- Updated dependencies [b571ad6]
- Updated dependencies [13e597d]
- Updated dependencies [400b393]
- Updated dependencies [40d87f7]
- Updated dependencies [78f29de]
- Updated dependencies [2c52cc5]
- Updated dependencies [94ebd35]
- Updated dependencies [24f2495]
- Updated dependencies [3bf5edb]
  - @weasel-js/geom@1.12.0
  - @weasel-js/paint@1.12.0
  - @weasel-js/text@1.12.0
  - @weasel-js/stroke@1.12.0
  - @weasel-js/font@1.12.0
  - @weasel-js/registry@1.12.0

## 1.11.1

### Patch Changes

- 1dd65f5: `<Canvas>` and `<SceneCanvas>` take an `imageMinification` prop, forwarded to the renderer: `'auto'` builds an image's mipmaps the first time a frame draws it at half size or smaller, so a large bitmap drawn small stops aliasing. The default stays `'linear'`. `WeaselRenderer.setImageMinification` changes the strategy after construction; a change frees every image texture, and each re-uploads when next drawn.
- c29ac84: New package, `@weasel-js/pdf`: `writePdf` turns draw commands into a PDF document — vector paths, gradient shadings, images, and fonts embedded whole so text can be selected and copied. `@weasel-js/font` adds `fontEmbedding` and the `FaceEmbedding` type, and a custom outline parser can supply one through the new optional `OutlineFace.embedding`; the built-in parser offers none for a WOFF file. `@weasel-js/renderer` exports `markerDrawCommands`, `commandsBounds`, `isOwnComposite`, `applyColorMatrix` and `composeColorMatrix`, and `resolveStrokeLengths` takes `{ quantize: false }`; `@weasel-js/text` exports `syntheticBoldOffset` and `emboldenGlyphD`; `@weasel-js/diagram-formats` adds `exportPagesPdf`, every page of a diagram as one PDF.
- f148f50: Laying out and drawing text that changes every frame makes about 40% less garbage: 6.0 MB a frame against 9.7 for 5,000 glyphs of HUD readout. `paintRuns` no longer builds a group key string for a glyph keyed like the one before it, `lineDecorations` no longer builds a paint key for undecorated text, `measureRuns` makes one entry object a code point instead of two, and the renderer passes each glyph quad to its batch as an object rather than as fifteen numbers V8 had to box.
- Updated dependencies [4d99526]
- Updated dependencies [13fc67f]
- Updated dependencies [50da815]
- Updated dependencies [0f455dc]
- Updated dependencies [15efc86]
- Updated dependencies [c29ac84]
- Updated dependencies [07b686c]
- Updated dependencies [041bc38]
- Updated dependencies [2b267d5]
- Updated dependencies [8f2c044]
- Updated dependencies [71d4416]
- Updated dependencies [cee04b9]
- Updated dependencies [e1eeb08]
- Updated dependencies [f148f50]
  - @weasel-js/geom@1.11.1
  - @weasel-js/stroke@1.11.1
  - @weasel-js/font@1.11.1
  - @weasel-js/text@1.11.1
  - @weasel-js/paint@1.11.1
  - @weasel-js/registry@1.11.1

## 1.11.0

### Patch Changes

- b0f392c: `<Canvas retain>` sets how a canvas retains its layers: `minCommands` is the
  threshold a layer must reach, `budget` the GPU memory retained layers share,
  and `false` retains no layer on the canvas. `<SceneCanvas>` passes it through.
  `WeaselRenderer.setRetainBudget` changes the budget after construction. New
  API; nothing existing changes.
- 7162a7a: Corner shape: any corner anchor of a path takes a CSS `corner-shape`, and its radius can be changed later. Additive: `PolygonPath` gains `corners`, an optional `CornerSpec` (`{ shape, radius }`) per flat anchor index, where `shape` is one of the six `corner-shape` keywords (`square`, `squircle`, `round`, `bevel`, `scoop`, `notch`) or a finite `superellipse()` parameter, and `radius` is how far along each edge the cut starts. Following CSS Borders 4, every keyword is a point on one parameter, k: `square` is ∞, `squircle` 2, `round` 1, `bevel` 0, `scoop` -1, `notch` -∞. `cornerShapePieces(k, frame)` draws a corner for any k as the quarter superellipse `|u|^n + |v|^n = 1`, `n = 2^|k|`, spanned from the corner's center for k > 0 and from the outer corner for k < 0, fitted with cubics within `CORNER_FIT_TOLERANCE` of the setback and exact at k = 0, ±1, and ±∞. The command stream keeps the bare anchors, and `resolveCorners` expands the specs into plain geometry, each cut clamped so that the two cuts on a segment never overlap; `resolveCornersWithSources` also answers which source anchor each expanded anchor came from, and `remapPerAnchor` carries a per-anchor array across, so the renderer draws `vertexColors` on a cornered path with every point of a cut in its corner's color. Every reader of a path's geometry calls it first: tessellation, `extractPolylines`, the hit tests, `boundsOfPath`, `pathDistanceToPoint`, the booleans, `offsetPath`, the renderer's path draw, and `serializePathD`, which `@weasel-js/svg` now exports. A spec rides on its anchor through `pathToAnchors` / `anchorsToPath` (`PenAnchor.corner`), so anchor inserts and deletes keep it in place, and `transformPath` scales radii with the geometry. Also new: `cornerFrames` and `cornerFrameAt` (where each corner anchor can be cut, and how far), `withCorner`, `cornerAt`, `cornerSpecAt`, `cornerShapeK`, `cornerKeywordOf`, `isCornerShape`, `nextCornerShape`, and `CORNER_KEYWORDS`.
  
  `@weasel-js/path-tools` adds `cornerShapePreset` (and `createCornerShapePreset(style)`), which edits corners in path edit. Each corner anchor shows a widget just inside it, a small tile cut in the corner's shape, drawn and pressed as `corner:N` (matched by routing's new `isCornerWidget`) while chrome-caps shows `path-edit.corners`, which is on by default. A drag on one (`editCornerAction`) sets the corner's radius live and commits one undo step; pressing the widget of a selected anchor sets every selected corner. `cycleCornerShapeAction`, in the `anchors` group, steps the selected corners through the keywords, and `setCornersAction` sets their shape or radius from its `shape` and `radius` params, typed for `<SceneCanvas tune>`. `CORNER_CONTROLS`, `cornerControlsState`, `cornerControlsParams`, and the `useCornerControls` hook are a prefs-form panel over the selected corners: the keywords, a curvature slider from -4 to 4, and the radius, mixed where the corners differ.
  
  A path-edit extension's part (`PathEditPart`) can carry its own `hitRadiusPx` and a `standoff`, a screen-pixel push along a world-space normal, so it keeps its distance from the path at any zoom.
  
  A `PathEditHost` can own the anchor selection too, through optional `selectedAnchors` and `setSelectedAnchors`, so an app seeds which anchors start selected and shows what is selected. Giving a sharp corner a shape, through `setCorners` or `cycleCornerShape`, also gives it a radius: the call's own, or a quarter of the room the corner has.
- eec8a5b: An `EffectRun` can carry a picture per output: `previews: { [port]: ImageBitmap }` on a stage's entry. A look's `showPreviews` option (on `nodeGraph`, `rack` and `lanes`) keeps a slot per output, `previewSize` big (default `PREVIEW_SIZE`, a 48-unit square, or `{ width, height }`), laid out from the first draw so a run filling it never lays the chart out again. Until a run fills a slot it draws as an empty frame, and it fades with its stage. `paintRun` fills it by a data edit, so a run that hands back the same bitmap writes nothing to the scene and uploads nothing; `EffectChart` frees the texture of a bitmap the next run no longer shows, and of every one it shows when it unmounts. `RunRowOptions` is the shared type of `showValues`, `showPreviews` and `previewSize`, and `previewRowId(port)` names a slot.
  
  `bitmapSrc(bitmap)` (renderer, re-exported by core) names an `ImageBitmap` made at runtime as an image `src`, so an image node draws it with no load. The same bitmap always gets the same name; the cache holds it weakly and never drops it to fit its budget, and `releaseImage` frees its textures and retires the name.
  
  A body's `slot` row takes a `width`: the body is at least that wide and the slot's box is that wide, centered. In `diagramScene`, a slot with an `id` becomes a scene node of that name, an empty frame, ready to be filled by a data edit. `DiagramSceneData` gains `image`.
  
  `lanes` widens a source or sink stretched taller than it measured, so its round ends no longer eat into its rows.
- 02cbe1d: More of the kit boxes a stroked node by its stroke as drawn, through `drawnBoundsOf`:
  
  - The selection overlay takes a `scene`. With it, a pose from `getPose` is outlined on the node's stroke, and a container's union takes its members as drawn. `<SceneCanvas>` passes its scene when a `selectionOverlay` slot supplies its own `poseById`, unless `geometry.boundsIncludeStroke` is `false`.
  - `composeSelectionPose` takes a `scene` and a `viewScale`, so a selected container's pose reaches its members' strokes.
  - `useAlign` takes a `scene` and a `viewScale`, and lines up drawn edges when given them.
  - `<Canvas>` takes `nodes`, and its default bounds then box each node as drawn.
  - `kit:text` reports a `drawnBounds`: a stroked line that reaches its layout box's edge grows the box by the stroke's reach.
  
  A `{ px }` stroke is now measured as the renderer draws it. `drawnBoundsOf`'s `scale` accepts a per-axis view scale, and with one it hands painters `NodeInkCtx.screen`, the map from the node's frame to screen pixels. Rects, ellipses, and text outset each side by the stroke as it lands on screen, and paths, polygons, and stars build the ribbon in the same space the renderer does, so the box is exact under a stretched view and under a skewing or stretching `transform` rather than right only at the mean scale. Chrome, resize, rotate, flip, align, and distribute pass the view's per-axis scale.
  
  `@weasel-js/renderer` exports `resolveStrokeLengths`, which resolves a stroke's `{ px }` lengths against a transform and names the spaces each part is built in.
- a988460: `EffectChart` draws a run of its pipeline.
  
  - **`run` prop.** An `EffectRun` sits beside the pipeline, keyed by stage id: each stage's `cost`
    in milliseconds, a decision's `taken` output, and each output's `values` as text. The chart
    fades a stage the run never reached and its wires, fades a decision's wires to outputs it did
    not take, writes each cost above its stage's corner, and fills in value rows. A run edits the
    scene in place: no new layout, no refit, and only the changed fields are written, so it may
    change every frame. `paintRun` and `costText` are exported for a chart of your own.
  - **`showValues`** on `nodeGraph` and `rack` keeps a row per output for a run's value
    (`valueRowId`, `NO_VALUE`).
  - **Breaking:** `stageRows(stage, showParams, withPorts)` is now
    `stageRows(stage, { showParams, withPorts, showValues })`.
  - **Body rows.** A `label` or `field` row may carry an `id`, which names its scene node
    `<body id>/<row id>` so it can be found again; and a `field` may carry `room`, a value it is
    measured at least as wide as.
  - **`EffectLookResult.exits`** maps the edges that stand in for a decision a look does not draw,
    such as `rack`'s skip arcs, to the exit each one is, so a run's `taken` reaches them.
  - **Renderer:** text now honors a solid fill's `opacity`, in its glyphs, its color glyphs (emoji)
    and its decoration rules. It was ignored, so faded text drew at full strength.
- 516914b: Curves on the live canvas now flatten against the zoom. `flattenTolerance` on
  `WeaselRenderer`, `<Canvas>`, and `<SceneCanvas>` accepts `{ px }` in device
  pixels as well as a world length, and defaults to `{ px: 0.5 }`: each path is
  flattened to stay within half a device pixel under the transform it draws
  with, so a curve at 8x no longer shows 4 px facets, and a scene whose world
  unit is not a pixel no longer needs a tolerance of its own. The tolerance is
  snapped down to a power of two and fill meshes are cached per tolerance, so a
  continuous zoom rebuilds a path's mesh once per octave rather than every frame;
  a fixed world tolerance is now cached too instead of tessellated every frame.
  `renderSceneToPixels` resolves its `flattenTolerancePx` the same way.
- 63b310c: Icons are named, not drawn, by the code that uses them. This is breaking.
  
  `@weasel-js/icons` is new. An icon is a qualified name, `namespace:name` (`core:undo`, `ui:close`, `path-tools:reversePath`), held as an `IconRef`. Each package's `icon()` makes one and qualifies its own bare names: in core, `icon('undo')` is `core:undo`. A registry supplies the glyphs: mount `<IconRegistryProvider icons variants>` from `@weasel-js/core` at the app root, or give `<WeaselProvider>` its new `icons` and `iconVariants` props. Core, ui and path-tools each publish their table at `./icons` (`import { icons } from '@weasel-js/ui/icons'`). A name no registered table holds draws a placeholder and warns in development, and draws nothing in production.
  
  `@weasel-js/icons-plugin` is new too. Its build plugin, `weaselIcons`, ships only the glyphs a build names. In an app's vite, rollup or rolldown build, `weaselIcons.vite({ mode: 'app' })` serves `virtual:weasel-icons`, holding the glyphs named by the app and by the weasel packages it imports, and fails the build on a name no table holds. `virtual:weasel-icons/all`, `/<namespace>` and custom variants each load as their own chunk, asked for with `useIconVariant(name)`. Types for the virtual modules are at `@weasel-js/icons-plugin/virtual`. The plugin is its own package so that installing `@weasel-js/icons` does not install a native parser. Core's and ui's `dist` is no longer minified, so the `@icon` annotations the plugin reads survive; a consumer's bundler minifies.
  
  What breaks:
  
  - routing: `Action.icon`, `ActionVariant.icon`, `ActionItem.icon` and `ToolPresentation.icon` take an `IconRef` from `icon()`, not a React node. So does `useCommand`'s `icon` option, which no longer takes a function read each time the command shows.
  - prefs: `PrefBase.icon` and an enum option's `icon` take an `IconRef`, not a free string. A schema saved with bare names, such as `"icon": "close"`, now draws nothing for them and warns in development; write `"ui:close"`.
  - core, ui and path-tools: the `…Icon` components are removed; draw `<Icon name={icon('core:rect')} />` instead. `NudgeAnchorsIcon` and its `dir` prop become four glyphs, `core:nudgeAnchors` (pointing right), `core:nudgeAnchorsUp`, `core:nudgeAnchorsDown` and `core:nudgeAnchorsLeft`. Core's `PaintKindEntry.icon` and `PaintKindFamily.icon` take an `IconRef`. Core's `ACTION_GLYPHS`, `IconProps` and `ActionGlyphProps` are gone, and so are ui's `ICON_PATHS`, `ICON_FILLS`, `ICON_GROUPS`, `MARK_ICONS`, `IconName`, `MarkIconName`, `FillableIconName` and `ActionIconSource`.
  - ui: `<Icon name>` and `mark`, `actionIcon` and `ActionBar`'s `icons` take `IconRef`s, and `isFillable` takes a glyph. `resolveIcon` draws a ref, or a qualified string read from data. `iconFromData(value)` reads a name from data as a ref, warning once in development about a bare one.
  - labkit: `CommandItem`, `ToolItem`, `ViewportControl` and `TrialTool` take an `IconRef` as `icon`, and so does `ConfigOption.icon`. `IconComponent`, the nine ui icon components labkit re-exported, and its `ICON_PATHS` and `IconName` are gone.
  - forge: `GlobalDeclaration.icon` takes an `IconRef`. `FrameSetup.icons` registers an app's own tables in every frame. A story's `control.icons` argTypes option takes qualified names (`'ui:statusSuccess'`); a bare `'statusSuccess'` now draws nothing.
  
  `@weasel-js/registry` exports `isDev()`, which `@weasel-js/react` re-exports. It reads `process.env.NODE_ENV`, which a production bundle folds to `false`, and the development diagnostics in core, routing, ui, labkit, renderer and animator all read it.
- 925dde2: A retained group's surface covers only the device pixels its children can
  paint, clamped to the drawing buffer, and is composited as a quad over just
  that rect; the multisampled buffer it is drawn in is as large as the largest
  surface rather than the canvas. A layer's retained memory now follows its
  content: a small layer on a large canvas holds a small texture. Text, custom
  shaders and `effects` cannot be bounded yet, so a surface holding them still
  covers the whole buffer unless a clip around them bounds it. Content wholly
  off the buffer keeps no texture and composites nothing.
- a322444: `retainBudget` now counts only the surfaces retained groups keep between
  frames. The multisampled buffer they are drawn in is transient: it is freed
  after the first frame that redraws nothing, so a still canvas holds only its
  surfaces. It used to count against the budget and took 131 MB of the 256 MB
  default at 4x on a 2560x1600 canvas, leaving room for about 8 canvas-sized
  surfaces; about 16 now fit. On a frame that redraws a surface, GPU memory can
  reach the budget plus that buffer, at most one canvas-sized multisampled
  buffer.
- 39f86d1: An unchanged layer of a few hundred commands or more is now drawn once into a texture of its own and composited as one quad on later frames, instead of being submitted again every frame.
  
  `GroupDrawCommand.retain` names the surface. The renderer keeps the group's pixels while its `children` array and everything it was drawn under hold: the enclosing transform, alpha and color matrix, the view matrix, the drawing size and dpr, and the fonts, textures, paint kinds and programs it serves. Anything else draws it again. A surface is drawn in a multisampled buffer matching the canvas's own, so its edges come out as they would have on the canvas, and it is freed at the end of the first frame that does not draw its id. `WeaselRendererOptions.retainBudget` caps the memory retained surfaces hold together (default `DEFAULT_RETAIN_BUDGET`, 256 MiB, scratch buffer included); a group past it draws straight through. `RenderStats.retained` reports how many groups were composited, redrawn, or declined, and the bytes held.
  
  `drawLayers` marks a layer for retaining once its `deps` have held for a frame and, for a world-space layer, the view has too, if it holds at least `DEFAULT_LAYER_RETAIN.minCommands` (250) drawing commands. `RenderLayer.retain: false` opts a layer out and `true` retains it whatever its size. A layer with `effects` is not retained. The new trailing `drawLayers` argument takes another `LayerRetainPolicy`, or `false` to retain nothing.
- f3398d4: The `@experimental` designation is retired. Everything that carried it is now ordinary public API: the actions registry and its built-in action descriptors and icons, the ambient pointer and selection contexts, `CanvasView`, the canvas extension API, the view resolver and viewport layer, the affordance helpers, path-tools' commands and icons, and `registerEffect`. No signatures changed.
- e562d4b: An emoji drawn larger than its 48px bake no longer blurs. The renderer asks the dynamic atlas for the cluster baked again at the power of two above its on-screen size, up to 384px, and samples that over the same box once it lands; until then it draws from the sharpest bake it has. These bakes sit on pages of their own (`sharpColorPageTextureId`, `syncSharpColorPageTexture`), which empty alone when they fill, so the base bakes and the field pages are untouched. `sharperColorGlyph` is the lookup, `rasterizeColor` takes the size to draw at, and a color group's `LaidOutQuad` carries its glyph record as `colorGlyph`.
- 7a31f9d: `textToPath` and `textToPathsByPaint` outline synthetic-bold text instead of throwing. A glyph whose weight is faked from a lighter face grows by the distance the renderer's field shift moves its edge (`SYNTH_BOLD_AMOUNT` of the field's span per texel of the atlas, 0.01 em a side on Inter's), with mitered corners and its curves kept. The `'synthetic-bold'` `TextOutlinesFailure` reason is removed, which breaks code that names it.
  
  New in `@weasel-js/geom`: `growRegion(path, distance, { join, miterLimit, tolerance })`, a filled region grown outward without a boolean. Each contour is offset, curves stay curves, and the grown contours overlap where they meet, filling once under `'nonzero'`. New in `@weasel-js/font`: `SYNTH_BOLD_AMOUNT` (moved from the renderer) and `syntheticBoldGrowth(source, family, weight, style)`, the growth in em for the atlas serving a face.
- d705830: A stroke can be drawn with a broad nib. `Stroke.nib` is `{ angle, ratio }`: the nib's edge in radians counterclockwise on screen, and its thinnest width as a fraction of its widest. The stroke is its full width moving across the nib and `ratio` of that moving along it, an elliptical pen's width in between, and it multiplies `vertexWidths` where both are set. Each side of a corner keeps its own width, so a square drawn with a level nib has thin level sides and full upright ones right up to the joins; a round join's arc runs between the two. `strokeToPath`, the renderer's ribbon cache, and SVG export follow it, and since a nib only ever narrows a stroke, bounds and culling are unchanged. `@weasel-js/stroke` adds `nibWidthScale`, the nib as a `WidthScale`, and `widestStrokeWidth`, which culling, picking, and flattening now share; picking used to ignore `vertexWidths`. Draw's stroke properties gain a Nib switch with its angle and thinnest ratio.
  
  A `vertexWidths` entry is a `VertexWidth`: a number, the full width centered on the path as before, or a `{ left, right }` pair giving each edge its own distance from the path, `right` being the side the normal `(−dy, dx)` points to, below a path running in +x on screen. Every reader resolves an entry through `vertexHalfWidths(entry, fallback)` in `@weasel-js/paint`: the tessellator, which carries the difference between the sides as the new `Polyline.offsets` through trimming, dashing, and the nib, and centers caps between the two edges; `strokeToPath`; the inner and outer ribbon; bounds, culling, and picking, through `widestHalfWidth`; and SVG, which writes a pair as `left/right` in `wzl:vertex-widths`. `vertexWidthFromSides` writes equal sides back as a number, and `scaleVertexWidth` scales either form. An entry of zero is now a zero width; it used to take the stroke's `width`.
  
  `useGirthTool` (Shift+W), in `@weasel-js/path-tools`, edits `vertexWidths` by dragging the stroke's edges. Hovering near either edge marks the grab point on it and the width point a press there moves: the anchor at that spot, or one inserted between two with `insertAnchorOnSegment`, so the path keeps its shape. The grabbed edge follows the pointer along the path's normal and the other mirrors it, writing a number; dragging inward pinches the stroke, down to zero. Alt-drag moves the grabbed edge alone and writes a pair. The drag moves the edge as drawn, so under a nib the stored width changes by more. Every drag is previewed live and committed as one undo entry. Alt-click on a width point clears it, so it takes the stroke's `width` again. The stroke last touched shows its anchors, with a line across the stroke at each that has a width. `strokeEdgeNear` in `@weasel-js/stroke` is the hit test behind it: the edge of a stroke nearest a point, measured along the path's normal, with each side's distance as drawn.
  
  A dashed stroke now keeps its per-vertex widths, which it used to drop. The anchor-parameter rule that trimming and dashing share is `anchorParamsBetween` in `@weasel-js/geom/tessellate`.
  
  SVG has no variable width. `serializeSvg` writes a stroke with `vertexWidths` or a `nib` as its outline: the path keeps its stroke attributes at `stroke-width="0"`, which draws nothing, with the real width, the per-vertex widths, the nib, and its markers in the `wzl` namespace, and the outline follows as a filled path in the stroke's paint that draws the marker heads. A node with an opacity wraps both in one group carrying it, so they composite as one layer. Other viewers draw the outline; `parseSvg` drops it and reads the stroke back off the path, and a transform it bakes in scales the per-vertex widths with the width.
- Updated dependencies [304f53a]
- Updated dependencies [60d8e39]
- Updated dependencies [ed0e096]
- Updated dependencies [5338358]
- Updated dependencies [6072e93]
- Updated dependencies [53ba41a]
- Updated dependencies [7162a7a]
- Updated dependencies [765cd31]
- Updated dependencies [8374354]
- Updated dependencies [5adbb76]
- Updated dependencies [63b310c]
- Updated dependencies [ebb8804]
- Updated dependencies [66c7bde]
- Updated dependencies [fb75358]
- Updated dependencies [7cbedd8]
- Updated dependencies [c17c978]
- Updated dependencies [a4c99c1]
- Updated dependencies [c53b0ae]
- Updated dependencies [c4840ed]
- Updated dependencies [616a4b2]
- Updated dependencies [0677769]
- Updated dependencies [974682d]
- Updated dependencies [7afe8cd]
- Updated dependencies [71c079d]
- Updated dependencies [dcca70c]
- Updated dependencies [5f12888]
- Updated dependencies [d18df3e]
- Updated dependencies [46c731d]
- Updated dependencies [36eca7a]
- Updated dependencies [c1680fd]
- Updated dependencies [0430dcc]
- Updated dependencies [1be2ea9]
- Updated dependencies [c2048de]
- Updated dependencies [e562d4b]
- Updated dependencies [9073669]
- Updated dependencies [f082c83]
- Updated dependencies [db8c16e]
- Updated dependencies [4df0749]
- Updated dependencies
- Updated dependencies [365ab72]
- Updated dependencies [3318cf7]
- Updated dependencies [7a31f9d]
- Updated dependencies [4cec295]
- Updated dependencies [1faab2d]
- Updated dependencies [d705830]
- Updated dependencies [329aa39]
  - @weasel-js/registry@1.11.0
  - @weasel-js/geom@1.11.0
  - @weasel-js/stroke@1.11.0
  - @weasel-js/text@1.11.0
  - @weasel-js/paint@1.11.0
  - @weasel-js/font@1.11.0

## 1.10.1

### Patch Changes

- 906fd19: A gradient or an image under a group's color matrix shares a draw with what is around it. A run of batched draws now holds up to eight color matrices, each with its group alpha, and every vertex names its own, so a matrix that mixes channels, carries a bias, or scales past 1 no longer breaks the batch around the textured things inside it. A gradient under a matrix that only scales channels down is tinted on its vertices, as an image already was.
  
  A solid or a glyph in a run that an image opened under a matrix is now mapped on the CPU like any other, where the shader used to map it; the pixels are the same.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- 0db6d9a: A gradient or a pattern drawn by the path programs keeps its place far from the origin. The matrix that takes a fragment to paint space is rebased on the CPU, in doubles, before it is uploaded: a gradient's is measured from the gradient's own start point or center, and a pattern's drops whole tiles from its translation. At world x = 262,144 and 64x zoom a `units: 'world'` gradient used to move in 2 px steps as the view panned.
- 9253a8b: A run of batched draws holds fifteen textures where it held seven, so a page mixing more than seven images, font atlases, and gradients no longer breaks the batch at the eighth. The batch shader now samples sixteen texture units, the most WebGL2 guarantees, and reaches a unit in four compares where the old chain took up to seven.
- f4100e9: A new renderer costs less to start drawing, which every one-shot `renderSceneToPixels` and every new canvas pays. In headless Chromium on SwiftShader, a one-shot render of one rect took 209 to 225 ms and now takes 129 to 139 ms, back where it was before runs held 15 textures and 8 color matrices; under ANGLE Metal with the shader cache warm, the first render went from 14 to 22 ms to 9.7 to 10.2 ms. Draws and pixels are unchanged.
  
  The batch program samples the gradient ramp atlas from a fixed slot, and a run under one color matrix draws with a program that has no matrix array to index; a run under several builds the full program the first time one is drawn. The path, vertex-color, gradient and pattern programs are built on the first frame that uses them rather than with the renderer.
- 8a9ed26: Text faked bold shares a draw with the text around it. The shift on the distance field's threshold rides each glyph's vertices where it was a uniform, so a bold run in a face with no bold atlas no longer breaks the batch on either side of it.
- Updated dependencies [cbd5b4d]
- Updated dependencies [aaa2b4f]
- Updated dependencies [c7b7ed5]
- Updated dependencies [ee59ccd]
- Updated dependencies [924edc4]
- Updated dependencies [9eefcc7]
- Updated dependencies [886380f]
- Updated dependencies [d8b51a4]
- Updated dependencies [62e766c]
- Updated dependencies [ab9ea7a]
- Updated dependencies [e962494]
- Updated dependencies [f5870a4]
  - @weasel-js/geom@1.10.1
  - @weasel-js/stroke@1.10.1
  - @weasel-js/text@1.10.1
  - @weasel-js/font@1.10.1
  - @weasel-js/paint@1.10.1
  - @weasel-js/registry@1.10.1

## 1.10.0

### Patch Changes

- 2892438: Breaking: `WeaselRenderer` no longer writes `width` and `height` as inline style on a canvas it is given, at construction or in `resize`. It sets the drawing buffer and nothing else, so a caller that hands it a canvas, or calls `renderSceneToCanvas`, sizes the element itself.
  
  Breaking: `<SceneCanvas>`, `<SceneViewCanvas>`, `<DrawCanvas>`, and `<MinimapCanvas>` size their canvas through a class in `@weasel-js/core/style.css`, which a page now has to import for a canvas to be the right size. Without it the element is as large as its drawing buffer: twice too large at a device pixel ratio of 2. The class has no specificity, so a `className` whose rule sets `width` or `height` now resizes the element, where the inline style used to win. A rule that was written that way and never took effect starts to.
- d675fed: Fixes: emoji painted as flat silhouettes in the text's fill color, and an emoji of several code points painted as its parts (`👍🏽` a thumb and a swatch, `🇨🇦` two letters, a joined family three people). A grapheme cluster with emoji presentation is now one glyph, rasterized whole through a 2D canvas, kept in its own colors on RGBA pages of the dynamic atlas, and painted untinted. It takes only the opacity of the text's fill, and shares a draw with the text around it.
  
  Behavior change: this applies to every run, whatever tier serves its text, unless the fallback policy is `'none'` and the run is not on the canvas tier. A cluster's advance is now the platform's for the whole cluster, so text holding emoji measures and wraps differently than before. In `LaidOutLineBox.cells`, an emoji's closing code point holds the whole advance and `drawsInk`; the code points before it have no width and `drawsInk: false`.
  
  Adds API, `@weasel-js/font`: `resolveColorCluster(resolved, family, weight, style, cluster)`, `DynamicFace.requestCluster(text)`, `BmFontChar.color`, `syncColorPageTexture(sink, page)`, and `colorPageTextureId(page)`. `@weasel-js/text`: `LaidOutGroup.source` gains `'color'`.
  
  Breaking for an implementer of `GlyphTextureSink`: the interface gains `uploadRGBA` and `subImageRGBA`. Breaking for a reader of `LaidOutGroup.source` that treated everything but `'outline'` as a distance-field atlas: a `'color'` group's quads sample a color page.
- 67b7639: A group color matrix no longer breaks the batch for solid fills and atlas text. Their color is known before it reaches the GPU, so the renderer applies the matrix and the group's alpha to it on the CPU, with the shader's own clamp, and the shape stays in the run it would have ended. Images and gradients under a color matrix still draw under it as a uniform and still break the run. The picture does not change: in headless Chromium a solid mapped this way and an image of the same color mapped by the shader read back as the same pixel.
- de319ce: Types a public signature names are exported now, so a consumer can write them down and the API reference links to them. All additions; nothing is renamed or removed.
  
  - core: `ViewLike`, `TargetTransform`, `WeightEnv`.
  - diagram: `DiagramRouter`, `DiagramTextStyle`, `DiagramDerivePose`, `Forest`.
  - font: `DynamicFace`.
  - forge: `ArgCondition`, `ComponentHistory`, `StoryGlobals`, `StoryLayout`, `StoryViewport`, `TimelineSpan`; from `/frame`, `Channel`, `ToFrame`, `FromFrame`, `ConfigAnswers`, `FaultPhase`; from `/shell`, `StoryRegistryOptions`, `StoryChanges`, `IndexEntry`, `CssVarReport`, `TrialFrameCalls`, `Libraries`, `SchemaDescription`, `DescribedShape`, `DescribedEntry`, `SectionDescription`.
  - guides: `SnapToGuidesInsertArgs`, `SnapToGuidesMoveArgs`, and `SnapToGuidesResizeArgs`, each from its own subpath.
  - hud: `AttachHudOptions`, `SourceRect`, `LoupeBaseOptions`.
  - labkit: `MarkPose`, `AnnotationStorage`, `PaintedMark`, `ControlPanelProps`, `ControlPack`, `LoupeBindings`; from `/state`, `InstrumentHooks`; from `/config`, `Branching`, `Fields`, `FieldValues`, `Variants`, `VariantValues`.
  - paint: `InCommandUnits`, `WithPatternHandle`.
  - quantity: `FractionOptions`.
  - renderer: `ShaderStage`, `UniformArray`.
  - routing: `ToolScopes`.
  - svg: `SvgDraftPose`.
  - text-dom: `OverlayRunBase`.
  - theme: `DtcgDocument`; from `/engine`, `SemanticCommon`, `DtcgGroup`, `DtcgAxesExtension`, `DtcgLayer`.
  - ui: `ButtonBase`, `ButtonRegular`, `ButtonIconOnly`, `ToggleBarCommonProps`, `ToastFn`, `Fold`, `DistributiveOmit`, `WalkCtx`, `OverlayPoint`, `DocumentCodec`, `OpenedDocument`, `SchemaRoot`, `AnyNode`, `CurveSamplePoint`.
  
  The names for types that had none of their own to export under (`StoryGlobals`, `TimelineSpan`, `CurveSamplePoint`, the `Diagram*` three, `ShaderStage`, `DtcgGroup`, `ToggleBarCommonProps`) were chosen by an agent.
- 3a92afc: Breaking: the paint model's serialized shape changed in three ways, and its type names in two. Nothing reads the old shapes.
  
  **A fill is a record holding a paint, as a stroke is.** Every `fill` slot now takes a `Fill`, `{ paint?: Paint }`, where it took a bare paint: node data, draw commands (`CommandFill`), text styles and runs, and the affordance and overlay paint options. `fill: { color: '#abc' }` becomes `fill: { paint: { color: '#abc' } }`, beside `stroke: { paint: { color: '#000' }, width: 2 }`. `fill: null` still means no fill, and a fill with no `paint` paints nothing. `commandFill(fill, box)` resolves a node's fill for a draw command the way `commandStroke` resolves its stroke; resolving a bare paint is `commandPaint`.
  
  **A paint names its variant under `kind`, not `fill`.** `{ fill: 'linear-gradient', … }` becomes `{ kind: 'linear-gradient', … }`, the word the paint-kind registry already used. A solid still omits it. `asPaint` takes `{ kind: string }`.
  
  **Each built-in tile is its own paint kind.** `{ fill: 'pattern', pattern: { tile: 'hatch', color, lineWidth }, units }` becomes `{ kind: 'hatch', color, lineWidth, units }`, and likewise `crosshatch`, `dots`, and `chunks`. A tile a consumer rasterized itself is `{ kind: 'texture', texture: handle }`. `TilePatternSpec` is now a union keyed on `kind`, so a tile's own fields are checked instead of being optional on every tile. An SVG exported before this change carries its tiles in the old shape and loses them on import, with a warning.
  
  Follows from the fill record: `DEFAULT_SHAPE_FILL` is a `Fill`, `createPathLayer`'s `getFill` returns a `CommandFill`, `setFill` and `setFillOpacity` write the record, and the default node properties describe `data.fill` as an object with one `paint` field, as `data.stroke` is. A node whose `fill` is a string or a bare paint now paints no fill. `SelectionPanel` built from those default properties no longer offers "None" for a fill, since it offers none for a paint nested in a record; clearing one goes through the `setFill` action.
  
  A tile paint has a `color`, so `'color' in paint` no longer means solid. `isSolidPaint(paint)` answers that.
  
  Renames: `FillStyle` is `Paint`, and `GradientUnits` is `PaintUnits`. The paint types named as fills are named as paints: `GradientPaint`, `MeshGradientPaint`, `CommandPaint`, `PosedPaint`, and `SolidPaint`, with `isGradientPaint` and `isMeshGradientPaint`. `isPatternSpec` is gone; `isTilePaint` and `isPatternPaint` replace it.
  
  Adds API: `Fill`, `CommandFill`, `commandFill`, `PatternPaint`, `TilePaint`, `TexturePaint`, `TileKind`, `PatternPlacement`, `TILE_KINDS`, `isTileKind`, `isTilePaint`, `isPatternPaint`, `isSolidPaint`, `tileSpecOf`, `patternPlacementOf`, and `seedTile`. A paint kind can name a `family` (`PaintKindFamily`); kinds sharing one are a single segment in `PaintInput`'s kind bar, and the built-in tiles and `texture` share `patternFamily`.
- 66d5455: A group can join what is under it by any Porter-Duff operator. `GroupDrawCommand.composite` and `LayerGroup.composite` are new API, taking a canvas 2D operator name (`xor`, `destination-out`, `source-in`, `lighter`, `copy`, and the rest of that family) or a `{ source, destination }` pair of blend factors for an operator with no name. The types `CompositeOp`, `BlendFactor`, and `BlendFactors` are exported from `@weasel-js/renderer` and from core's barrel. A group with an operator other than `source-over` is isolated: its children draw into a buffer of their own and the operator applies once, to the finished surface, across the whole target inside the enclosing clip. The culler keeps such a group even when every child is off screen, because an empty source still changes the destination. The operator set and the factor-pair form were chosen on an agent's judgment.
- 605ace8: The image cache holds a byte budget and drops what it can once a load takes it past. It kept every decoded bitmap, keyed by `src`, until `releaseImage` was called, and the kit never called it. It now holds 256MB of decoded RGBA by default: when a bitmap lands and the total is over, the least recently read images are released along with their GL textures. An image a live renderer drew in its latest frame is never dropped, nor one read since the previous bitmap landed, so a scene showing more than the budget stays over it instead of reloading on every paint. A dropped image loads again on its next read, which shows as one frame of placeholder for an image that scrolls back into view. `setImageCacheBudget(bytes)` is new API, exported from `@weasel-js/renderer` and core's barrel; it returns the previous value, and `Infinity` restores the old behavior. The default and the two exemptions were chosen on an agent's judgment.
- 82cc3fa: `WeaselRendererOptions.imageMinification` takes `'auto'`, a new value. The renderer uploads an image with linear filtering, as under `'linear'`, and builds its mipmaps the first time a frame draws it at two or more texels to the device pixel on either axis, counting the group transform, the display's pixel ratio, and a `source` rect. An image never drawn small is never mipmapped. `'linear'` stays the default and the screen canvas still uses it. In headless Chromium an image drawn at an eighth of its size reads the average of the texels under each pixel with `'auto'`, where `'linear'` reads one tap.
- 0db7e81: Fixes: a translucent image was multiplied by its alpha twice. A half-transparent white bitmap on a cleared canvas read back as `(64, 64, 64, 128)` where `(128, 128, 128, 128)` is right, so every PNG with soft edges drew a dark fringe. A pattern tile registered from an `ImageBitmap`, which every built-in tile is, had the same fault, and one registered from an `<img>` painted differently from the same picture registered as an `ImageBitmap`.
  
  Every image texture now holds premultiplied texels: an image command's bitmap, and a texture from `registerTexture`, whatever it was made from. The kit's shaders divide the alpha back out before a color matrix runs. Measured in headless Chromium by reading the framebuffer (`packages/renderer/src/imageAlpha.browser.test.ts`).
  
  Breaking, in two places:
  
  - A custom shader sampling a texture registered from an `HTMLImageElement` used to read straight texels and now reads premultiplied ones, as it always did for an `ImageBitmap`. Write `outColor = texture(u_image, uv)` where it had `vec4(c.rgb * c.a, c.a)`.
  - An `ImageBitmap` handed to an image command or to `registerTexture` must hold premultiplied pixels, which is what `createImageBitmap` makes by default. One made with `premultiplyAlpha: 'none'` used to be the only kind that drew right and now draws too bright wherever it is translucent: the browser uploads a bitmap as it stands, and nothing reports which kind it is.
  
  Opaque images are unchanged.
- 2425281: An image or a run of sprites inside a group whose `colorMatrix` only scales channels, each by 0 to 1 with no bias, no longer ends the batch: the scale rides the quad's vertices, as a solid's mapped color already did. Fading or darkening tints over an atlas now draw in the run with their neighbors. The pixels are the same; a matrix with a bias, a channel mix, or a scale past 1 still draws under the uniform.
- bc15034: A group command can be isolated, and a `LayerGroup` with `alpha` now fades as one surface. `GroupDrawCommand.isolate` is new API: the children draw into a buffer of their own and are composited once, so the group's `alpha` and `colorMatrix` apply to the finished picture and overlapping children no longer show through each other. A `LayerGroup` with an `alpha` under 1 or a `colorMatrix` and no `effects` is drawn that way, which is what its documentation already said; before, each member was faded on its own. This changes the pixels of any such group whose members overlap, and costs it a device-resolution buffer and one full-screen composite.
- 54174b6: Fixes: SVG import and export, the booleans, and the renderer's mesh cache disagreed with a path whose open subpaths no fill closes (`openFill: 'none'`, or `setDefaultOpenFill('none')`).
  
  - `parseSvg` stamps `openFill: 'close'` on a `<polyline>` or `<path>` with an open subpath, since SVG always closes one to fill it. Such a path now carries a field it did not, and keeps painting under a `'none'` default.
  - `serializeSvg` writes open subpaths no fill closes with `fill="none"`. A path mixing closed and open subpaths is written as a `<g>` of two `<path>`s, the group carrying the node's opacity, rotation, and metadata, so it reads back as a group of two.
  - `pathUnion`, `pathIntersect`, `pathSubtract`, `pathExclude`, `pathDivide`, and the slice cuts leave such an open subpath out of the region. This changes their result for a path that says `'none'`.
  - A mesh the renderer cached under one default rule is rebuilt after `setDefaultOpenFill` changes it, so the default no longer has to be set before the first paint.
  
  Adds API: `splitByClosure(path)` and `hasOpenSubpath(path)` in `@weasel-js/geom`, re-exported from `@weasel-js/core`.
- 01d6e4e: renderer: a new package holding the WebGL2 renderer, moved out of core. `WeaselRenderer` draws a `DrawCommand[]`; `cullDrawCommands` drops what cannot reach a rectangle; `registerProgram`, `registerTexture`, and `registerEffect` add shaders, textures, and full-screen passes. It depends on `@weasel-js/geom`, `@weasel-js/paint`, `@weasel-js/registry`, `@weasel-js/stroke`, and `@weasel-js/text`, with `@weasel-js/font` as a peer, and has no scene and no React.
  
  Everything `@weasel-js/core/renderer` exported is exported from `@weasel-js/renderer`. So are `isPaintKindKnown` and `warmPaintKinds`, `fillInPoseFrame` and `fillToBoundsFrame`, `commandFill` and `commandStroke`, `createTilePattern`, `resolvePatternSpec`, `resolveFillPattern`, `isPatternSpec`, the image cache (`getImageBitmap`, `imageStatus`, `releaseImage`, `retryImage`, `subscribeImageReady`, `isVectorImageSrc`), and `textCommand`, `textCommandFromRuns`, and `textCommandFromPose`.
  
  These were not exports of `@weasel-js/core` before and are additions: `getProgramSource`, `strokeReachAt`, `boundsMissRect`, and the draw-kind registry a paint kind's draw slots live in (`registerPaintDrawKind`, `registerPaintDrawKindLoader`, `getPaintDrawKind`, `paintDrawKindRegistry`).
  
  The mesh gradient is at `@weasel-js/renderer/mesh`, the named pattern tiles at `@weasel-js/renderer/patterns-builtin`, the recording WebGL2 stand-in at `@weasel-js/renderer/testing/glRecorder`, and the reset seams at `@weasel-js/renderer/test-seams`.
  
  `@weasel-js/core`, `@weasel-js/core/renderer`, `@weasel-js/core/mesh`, and `@weasel-js/core/patterns-builtin` still export every name they did before.
- bffba0a: `ShaderDrawCommand`, the module-level `registerProgram`, and `WeaselRenderer.registerProgram` are no longer marked `@experimental`, and a shader command's program compiles on the first frame that draws it. Before, a renderer drew a shader command only if the program had been compiled on it first, through `<Canvas shaders>` or `renderer.registerProgram(handle)`, so a custom `RenderLayer` had no way to draw one without reaching the renderer. Now a layer emits the command with the handle `registerProgram()` returned and nothing else: the renderer compiles it through the path effects and paint kinds already use. `shaders` and `renderer.registerProgram` remain, for compiling ahead of the first frame and for catching `ShaderCompileError`. A command whose id was never registered, or whose source does not compile, draws nothing and warns once, where it warned on every frame. Dropping the tag was done on an agent's judgment; `registerEffect` keeps its own.
- bbb538e: A subscriber that throws no longer stops the ones after it, and no longer throws into whatever caused the notify. This holds for a prefs store's `subscribe`, font's `subscribeGlyphReady`, and renderer's `subscribeImageReady`, which now share `@weasel-js/registry`'s emitter: the error goes to `console.error` and the rest of the subscribers run. Before, one throwing prefs subscriber made `store.set` throw, and one throwing image subscriber left the others unaware an image had loaded.
  
  For the font and renderer signals, a subscriber added during a notify now waits for the next one; a prefs store already worked that way.
- 54242f0: Breaking: `layoutRuns` no longer returns `groups` or `decorations`, and no longer takes `outlineMinSize`. It places glyphs and reads no paint; `paintRuns(laid, runs, { outlineMinSize })` derives what to draw for a layout and returns `{ groups, decorations }`.
  
  ```ts
  const laid = layoutRuns(runs, opts);
  const { groups, decorations } = paintRuns(laid, runs, { outlineMinSize });
  ```
  
  `cachedPaintRuns` is the memoized form, beside `cachedLayoutRuns`. A layout's lines each carry `glyphs`, one `PlacedGlyph` per code point in visual order, which is what `paintRuns` and `textToPath` read. The `LaidOutGroup`, `LaidOutQuad`, `LaidOutOutlineGlyph`, and `LaidOutDecoration` shapes are unchanged, and groups still come in the order their first glyph appears.
  
  The layout cache no longer keys on a run's fill, stroke, or decorations, or on the outline threshold, so two runs arrays that differ only there share one layout. It also survives a dynamic glyph bake landing: `faceGeneration()` in `@weasel-js/font` advances when faces change and holds still for a bake, where `glyphGeneration()` advances for both.
  
  Paint identity is structural, and has one definition. `paintKey`, `strokeKey`, `fillHasInk`, and `strokeHasInk` are new in `@weasel-js/paint`. Two equal gradients built separately are one paint, so text runs filled with them share a group where each used to get its own. `textToPathsByPaint` now groups a zero-width or unpainted stroke with no stroke.
  
  `@weasel-js/font` gains `metricsOf(resolved)`, the advances, kerning, and baseline of whichever tier a face resolved to, and `glyphIn` / `resolveGlyph`, which find one code point's glyph in that tier and then in the dynamic tier. Layout's missing-glyph and no-metrics warnings moved there and read `weasel:` where they read `weasel layoutRuns:`; `_resetFontRegistryForTests` and `_resetFallbackForTests` clear them. `@weasel-js/text/test-seams` gains `_resetBidiWarningForTests`.
  
  Fixes:
  
  - A run whose fill holds no paint (`fill: {}`) drew black from an atlas or the canvas tier. It now draws nothing, as `fill: null` does.
  - A run set in a canvas-tier family reported `drawsInk: true`, with no warning, for a code point its face could not rasterize. It now reports `false` and warns once, as an atlas run that escalates to the canvas tier does.
  - A default-ignorable code point (a joiner, a variation selector, a zero-width space) that the canvas tier serves as no advance and no ink is a glyph, not a miss. An atlas run that escalated one warned that it had no glyph and dropped the letter spacing of the cluster it closed; it now does neither.
  - A zero-advance glyph that escalated to the canvas tier was reported as missing until its bake landed.
  - A family the registry had already warned "will not render at all" about got a second, no-metrics warning from layout.
  - Text made only of Arabic-Indic digits or Arabic number signs triggered the "right-to-left characters but no `bidi` engine" warning, though it lays out the same with an engine. So did left-to-right text holding a byte order mark, an Arabic comma, or an ornate parenthesis.
  
  Adds to the `@weasel-js/core` barrel: `paintRuns`, `cachedPaintRuns`, and the types `LaidOutCell`, `PlacedGlyph`, `PaintRunsOpts`, and `PaintedRuns`.
- Updated dependencies [a86d79f]
- Updated dependencies [1837952]
- Updated dependencies [99553f7]
- Updated dependencies [5149cce]
- Updated dependencies [126116b]
- Updated dependencies [b1f7521]
- Updated dependencies [d675fed]
- Updated dependencies [18547a3]
- Updated dependencies [d635e84]
- Updated dependencies [06003a5]
- Updated dependencies [3777548]
- Updated dependencies [de319ce]
- Updated dependencies [3a92afc]
- Updated dependencies [b260415]
- Updated dependencies [54174b6]
- Updated dependencies [4edad85]
- Updated dependencies [a428b54]
- Updated dependencies [335f192]
- Updated dependencies [7b9de2d]
- Updated dependencies [ea54a64]
- Updated dependencies [955defa]
- Updated dependencies [27b827e]
- Updated dependencies [ee08fa5]
- Updated dependencies [bbb538e]
- Updated dependencies [9c19d5e]
- Updated dependencies [bf9a262]
- Updated dependencies [b76089a]
- Updated dependencies [54242f0]
- Updated dependencies [6073365]
- Updated dependencies [46fcc7e]
- Updated dependencies [a297730]
  - @weasel-js/geom@1.10.0
  - @weasel-js/text@1.10.0
  - @weasel-js/font@1.10.0
  - @weasel-js/paint@1.10.0
  - @weasel-js/registry@1.10.0
  - @weasel-js/stroke@1.10.0
