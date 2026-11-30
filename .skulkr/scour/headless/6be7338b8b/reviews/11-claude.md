# Findings: headless

## `usable()` reports a page whose first session never got a WebGL2 context as usable, so the host keeps a page that cannot render
- where: packages/headless/src/page.ts:63 (serveHeadlessPage, `usable`)
- scenario: a host renders in a caller's `browser` after Chromium has started refusing WebGL to `about:blank` (as it does after repeated GPU resets). The host drops the old page and opens a fresh one. On that page the first session's `createCanvas` canvas gets `getContext('webgl2', …) === null`, and `session.render` throws "WebGL2 is unavailable". `replaceIfLost` sees `lost()` as false, because `getContext` returns null and `?.isContextLost()` is undefined, so `replaced` stays false. `usable()` then returns `!(false && …)`, which is true. The host's `call` catch sees `gone` false and `usable` true, so it keeps the page, and every later render fails on it the same way. The refusal is detected only on a session opened *after* a loss: `canvas !== null && canvas.getContext('webgl2') === null` is guarded by `replaced`, so an initial refusal reads as usable. It should read a canvas that exists but has no context as unusable, whether or not the session was replaced.
- evidence: read (page.ts `lost`/`usable`; core `openCanvas` and `prepareContext` in packages/core/src/canvas/renderSceneToPixels.ts:141-243)
- severity: low
- fix: packages/headless/src/page.ts
- size: line
- cause: refusal check gated on `replaced`
- confidence: likely

## `open` can fail a page that did call `serveHeadlessPage`, when the script throws after serving
- where: packages/headless/src/host.ts:85-99 (open)
- scenario: a page script calls `serveHeadlessPage(...)` and then throws, or leaves a rejection unhandled, for example from an optional follow-up such as a non-critical font or image preload. Its `pageerror` races the `ready` evaluate. When the error event reaches Node before the evaluate result, `Promise.race` takes the error. `open` then throws "the page script threw before calling `serveHeadlessPage`" and closes a page whose global is set and which serves renders. The message's claim ("before calling") is unchecked: `open` should consult `ready`, or test `PAGE_GLOBAL`, before reporting the error as fatal.
- evidence: read
- severity: low
- fix: packages/headless/src/host.ts
- size: function
- cause: race treats any pageerror as pre-serve failure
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
