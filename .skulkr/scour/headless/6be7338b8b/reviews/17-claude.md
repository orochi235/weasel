## A render whose picture never finishes loading hangs forever, along with every later render on that host
- where: packages/headless/src/host.ts:146 (createNodeRasterHost → call), packages/headless/src/page.ts:70 (render)
- scenario: A scene holds an image node whose `src` points at a server that accepts the connection and never answers, or at a slow, large file. The page's `render` awaits `warmRender({ render: args })`, which awaits `imageLoadsSettled()`. That function (packages/renderer/src/images/imageCache.ts:310) waits on every load in flight in the page's image cache, not only this render's. `opened.page.evaluate(...)` has no timeout, so `host.render` never settles. The page is kept across renders, so every later render, even one with no images, waits on the same stalled load in `imageLoadsSettled` and hangs too. Only `dispose` gets the host back. What should happen: a render rejects, or draws the picture as failed, after a bounded wait, and one stalled load does not hold up renders that don't draw it.
- evidence: read (warmRender.ts:71,90-96; imageCache.ts:310-317; no timeout on the evaluate in host.ts)
- severity: medium
- fix: packages/headless/src/host.ts, packages/headless/src/page.ts
- size: function
- cause: unbounded wait on page-global image loads, no render timeout
- confidence: likely

## A page script that throws a recoverable error before it serves still fails the host's open
- where: packages/headless/src/host.ts:84-88 (open, `pageerror` handler)
- scenario: A custom `pageScript` loads its fonts and then calls `serveHeadlessPage`, as `NodeRasterHostOptions.pageScript` describes ("within 30 seconds, as after its fonts load"). If any uncaught error or unhandled rejection fires in the page before the serve call, `open` rejects with "the page script threw before calling `serveHeadlessPage`", even when the script handles it and serves a moment later. Examples: one optional font's fetch rejecting unhandled, or a third-party module's error in a callback. The page would have been usable. What should happen: an error before serving fails the open only if the script never serves, or the documentation says that any error before serving is fatal.
- evidence: read
- severity: low
- fix: packages/headless/src/host.ts
- size: function
- cause: first pageerror before serving is treated as fatal
- confidence: likely

## `difference` reads past the end of each pixel when the byte length is not a multiple of 4
- where: packages/headless/src/testing/compareRaster.ts:26-31 (difference)
- scenario: Two rasters with matching `width`, `height` and `data.length`, but a `data.length` that is not `width × height × 4` (for example a truncated decode from `nodePixels`). The last loop step reads `a.data[i + c]` past the end. The step becomes `NaN`, so `maxStep` turns into `NaN` and a comparison against it always fails, without saying why. What should happen: the size guard checks `data.length === width * height * 4`.
- evidence: read
- severity: low
- size: line
- cause: guard compares lengths with each other, not with the dimensions
- confidence: sure

## Files read
packages/headless/src/defaultPage.ts
packages/headless/src/host.ts
packages/headless/src/index.ts
packages/headless/src/page.ts
packages/headless/src/pageLoad.ts
packages/headless/src/protocol.ts
packages/headless/src/testing/compareRaster.ts
packages/headless/src/testing/fixtureScene.ts
packages/headless/src/testing/protocol.ts
packages/headless/src/testing/registeredPage.ts
packages/headless/src/testing/registeredScene.ts

<!-- done: 3 findings, files read: 11 -->
