## A page whose first session never gets a WebGL2 context reports itself usable, so the host keeps rendering on it and every render fails
- where: packages/headless/src/page.ts:58 (serveHeadlessPage, `usable`)
- scenario: Chromium answers `null` to the first session's `getContext('webgl2')` (WebGL refused on this page from the start, as after GPU resets, or a context limit hit at open). `createRasterSession` keeps that canvas with no `gl` and throws "WebGL2 is unavailable" on every render (core `renderSceneToPixels.ts:238`). In the page, `lost()` reads `canvas.getContext('webgl2')` → `null` → `isContextLost()` never runs → `false`, so `replaceIfLost` does nothing and `replaced` stays `false`; `usable()` is `!(false && …)` → `true`. The host's `call` catch (`host.ts:139`) sees the page not gone and usable, so it never drops it, and every later render on this host rejects until `dispose`. The same state reached after a replacement (`replaced` true, `canvas.getContext('webgl2') === null`) reports `false` and the host opens another page — the one decision is answered two ways depending on whether a context was ever lost first.
- evidence: read
- severity: low
- fix: packages/headless/src/page.ts
- size: line
- cause: `usable` gated on `replaced`; the no-context check applies only after a replacement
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

<!-- done: 1 findings, files read: 11 -->
