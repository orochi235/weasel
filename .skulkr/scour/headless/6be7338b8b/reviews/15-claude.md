## `dispose` rejects, and keeps rejecting, when closing the page or browser fails
- where: packages/headless/src/host.ts:184 (dispose)
- scenario: a caller passes `browser`, renders once, then closes its own browser (or it disconnects) before calling `host.dispose()`. `close(opened)` runs `context.close()` on a gone browser; when it rejects, `Promise.all` rejects, so `dispose` rejects, and since `disposing` caches that promise, every later `dispose`/`await using` exit rejects too. `open`'s own cleanup (line 111) and `drop` (line 168) both swallow exactly this failure ("as on a browser already gone"), so the same close is answered two ways. It should settle once the close has been attempted, as the doc says ("every call settles once the first has closed them").
- evidence: read
- severity: medium
- fix: packages/headless/src/host.ts
- size: line
- cause: uncaught close in dispose
- confidence: likely

## A probe refused once marks the page unusable for good, so a later ordinary render error relaunches the browser
- where: packages/headless/src/page.ts:59 (serveHeadlessPage → replaceIfLost / usable)
- scenario: the context is lost (GPU process restart), `replaceIfLost` runs while Chromium is still bringing the GPU process back, and `probeContext()` returns false, so `refused = true`. Later renders on the new session succeed, but `refused` and `replaced` are never cleared. The next render that throws for an unrelated reason (a scene naming a missing registry function, an unknown layer name) makes the host's `usable()` check return false, so `call` drops a working page and closes and relaunches Chromium. A successful render on the replacement session should clear `refused`.
- evidence: read
- severity: low
- fix: packages/headless/src/page.ts
- size: line
- cause: sticky refusal flag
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
