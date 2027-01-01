# images

The kit's per-`src` image loader and cache: `imageCache`, with how a `src` decodes (`imageLoader`, `openImage`), an SVG's rasters (`vectorRaster`), what goes to fit the budget (`imageBudget`), which failed loads are remembered (`failedImages`), names for bitmaps made at runtime (`bitmapNames`), and when a dropped bitmap closes (`bitmapHolds`, `deferredCloses`).

## The problem it solves

Shape painters are **synchronous** — `kit:image` (`packages/core/src/canvas/nodeShapes/imagePainter.ts`) has to
return draw commands now — but decoding an image is **async**. `imageCache`
bridges the two without making the painter async:

- `getImageBitmap(src)` is a synchronous read. It returns the decoded
  `ImageBitmap` if one is ready, and otherwise returns `undefined` *and*
  kicks off a de-duped load in the background.
- `subscribeImageReady(fn)` fires when any load resolves or errors, or when a held source is released.
  `<SceneCanvas>` subscribes and calls `requestRedraw()`, so the painter
  re-runs and this time gets a bitmap.

So the first frame draws nothing for that node and the next one draws the
image. No promise ever crosses into the render path. A render with no next
frame — an export, a headless render — waits on `imageLoadsSettled(srcs)` instead,
for the pictures it draws, which `warmRender` does for it.

## Why the bitmap isn't in node data

The decoded bitmap lives **only here**, keyed by `src`. Node `data` holds just
the `src` string, which is why `scene.toJSON()` round-trips untouched — an
`ImageBitmap` is not serializable. Keep it that way: putting a decoded bitmap
on a node would break persistence and the clipboard.

`src` is any browser-loadable image string — a remote URL, a `blob:` URL, or a
`data:image/…;base64,…` URI (the embedded-bytes path used by
core's [ingestion](../../../core/src/domains/ingestion/README.md) when it inlines a dropped file).

## Bitmaps made at runtime

`bitmapSrc(bitmap)` names an `ImageBitmap` the page made itself — a canvas
snapshot, a video frame — as a `src` an image node draws with no load. The same
bitmap always gets the same name, and the GL texture is keyed on the bitmap, so
handing a node the same one again uploads nothing. New pixels are a new bitmap
and a new name. The cache holds these weakly and never budget-drops them; the
maker keeps the bitmap alive, and `releaseImageSource(old)` frees a replaced
one's texture without waiting for GC.

A name carries a token of the realm that minted it, so a page's and a worker's
never collide. A name minted in another realm — a render worker drawing a
bitmap its page made — is not held weakly: it goes to the loader like any `src`,
and `adoptBitmapSrc(src, bitmap)` hands the cache a bitmap for it outright, and throws for any other `src`. Either
way the cache owns that copy, drops it to fit the budget, and asks again if it is
drawn after.

## SVG sources

An SVG source (`isVectorImageSrc`) has no single right raster. `kit:image`
passes `getImageBitmap` the size it is about to draw the image at, in device
pixels, and the cache re-rasterizes in power-of-two steps — up when the drawn
size passes the current raster, down only once it is four times too big, one
raster in flight per `src`, capped by the smallest live renderer's
`MAX_TEXTURE_SIZE` and 4096×4096 pixels. The old raster is returned until the
new one lands, then its GL texture is freed in every renderer and it is closed. The SVG is
decoded into an `<img>` once and each raster is a canvas `drawImage` of it. A custom loader says what size the
SVG declares by answering `{ bitmap, natural }`; the size of a bare bitmap is taken for it.

## Lifetime

The cache is process-global and keyed by `src` across every scene on the page,
so nothing here knows when the last use is gone. It holds 256MB of decoded
RGBA by default (`setImageCacheBudget`): when a bitmap lands and takes it past
that, the least recently read images are dropped, sparing any a live renderer
drew in its latest frame and any read since the previous bitmap landed. A
scene showing more than the budget therefore stays over it rather than
reloading on every paint. `releaseImage(src)` drops one entry and its GL
textures at once and asks canvases to redraw. A canvas still displaying a released URL starts loading it again on
its next frame. A failed load stays `'error'` until `retryImage(src)` or until the cache prunes it. The cache targets
256 failures and keeps those read by a live renderer's latest frame or read outside a frame since the previous failure.
Build commands and call `render` inside `renderer.withImageReads` to associate their failed image reads with that
renderer. Unscoped reads are kept if read since the previous failure.
A failed SVG resize is retried after another raster lands or on `retryImage(src)`. The cache remembers the dimensions
of a mismatched or refused answer and asks again only when that answer would improve the raster under the current
texture limit. An uploadable raster wins over one past the size limits. Among uploadable answers, a raster covering the
requested size beats one that falls short, the smaller of two that cover it wins, and the larger of two that fall short.

The cache owns every bitmap it loads or adopts, and closes one when it drops it:
to fit the budget, on `releaseImage`, when a sharper SVG raster replaces it, or
when it lands for a load already released. So a bitmap taken from the cache is
valid only until then, which can happen whenever a load lands. A painter reads
it again each frame; a draw command kept past a drop draws nothing. Work that
holds draw commands across an `await` — `writePdf`, `exportPagesPdf`,
`sceneToLbx` — takes `holdImageBitmaps()` around itself, which keeps what the
cache drops open until the last hold is released. A `bitmapSrc` bitmap is its
maker's, and naming one never makes the cache close it. Where a loader or an adoption handed the cache the same
bitmap, budget eviction or replacement frees the cached textures and leaves the runtime name live. An explicit
release of the cache entry can close the bitmap and retire its name once all owners give it up.

Sized and unsized reads withhold SVG rasters that exceed the active texture side limit. An unsized read
requests a replacement at the natural size, subject to the raster budget and texture limit.
