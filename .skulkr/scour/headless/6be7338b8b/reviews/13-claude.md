## A context lost during a render rejects that render, though the page has already recovered
- where: packages/headless/src/page.ts:72 (serveHeadlessPage → render)
- scenario: the GPU process resets or Chromium evicts the context while `session.render(args)` draws, so `drawAndRead` throws "the WebGL2 context was lost during render". The catch calls `replaceIfLost()`, which opens a fresh session, and the probe succeeds, so `usable()` is true. The host (`host.ts` call's catch) then keeps the page and passes the error to the caller. The render fails even though the page could have drawn it on the fresh session at once. A loss seen between renders is handled silently by the `replaceIfLost()` before the render; a loss during the render is not, so the same event is handled two ways depending on when it lands. Expected: after replacing a lost session, retry the render once on the new session, and rethrow only when that also fails or the page is unusable.
- evidence: read
- severity: low
- fix: packages/headless/src/page.ts
- size: function
- cause: no retry after session replacement
- confidence: likely

## `dispose` rejects, and keeps rejecting, when closing the open page fails
- where: packages/headless/src/host.ts:179 (dispose)
- scenario: a caller passes `browser`, renders, then closes that browser (or it disconnects or crashes) before calling `host.dispose()`, for example when the browser is closed in an outer `finally` that runs before an inner `await using host`. `dispose` awaits `close(opened)` → `opened.context.close()` with no `.catch`. A close that fails on a browser that is already gone makes `dispose` reject. `disposing` caches that rejected promise, so every later `dispose()` and `[Symbol.asyncDispose]` rejects as well, and under `await using` that error replaces or suppresses the block's own error. `open`'s cleanup and `drop` both swallow a failed close, and the `open` comment says why ("as on a browser already gone"); `dispose` is the one path that doesn't. Expected: `dispose` settles once its resources are closed or already gone, catching the close the same way `drop` does.
- evidence: read (whether Playwright's `BrowserContext.close()` throws on a disconnected browser was not run)
- severity: low
- fix: packages/headless/src/host.ts
- size: line
- cause: close failure not caught in dispose, unlike drop/open
- confidence: likely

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

<!-- done: 2 findings, files read: 11 -->
