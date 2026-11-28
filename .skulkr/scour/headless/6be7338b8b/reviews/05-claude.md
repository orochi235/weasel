# Findings: headless

## `holdsTypedArray` throws RangeError on a snapshot holding a large plain array
- where: packages/headless/src/protocol.ts:69 (holdsTypedArray)
- scenario: `host.render({ scene: snapshot })` with a raw (non-live) snapshot whose `nodes` array, or one path's plain-number `coords`, holds more than ~120k entries. `pending.push(...v)` spreads the whole array as call arguments, which goes past V8's argument/stack limit, so it throws "Maximum call stack size exceeded" before any render. It should walk the array without spreading it.
- evidence: read
- severity: medium
- size: line
- cause: spread of unbounded array into push
- confidence: likely

## A render retrying past a gone page can launch a browser after `dispose`, and nothing closes it
- where: packages/headless/src/host.ts:113 (call), packages/headless/src/host.ts:137 (live)
- scenario: the page crashes while idle. A render's first `await live()` returns the crashed page, and `dispose()` runs before `call` resumes. `drop` sees `opening` is null (`!== pending`) and returns. Then the second `await live()` runs `opening ??= open(options)` with `opening` null and launches a new Chromium. `live` then throws "disposed" after the open finishes, but `dispose` has already returned, so that browser/context is never closed. `live` should check `disposed` before it opens anything.
- evidence: read
- severity: low
- fix: packages/headless/src/host.ts
- size: line
- cause: no disposed check before opening in live
- confidence: likely

## `usable()` reports true right after a replaced session, so a page Chromium has refused WebGL fails one more render before the host drops it
- where: packages/headless/src/page.ts:44-53 (openSession / usable)
- scenario: a render loses its context, and `replaceIfLost` in the catch replaces the session. `openSession` sets `canvas = null`, and `createRasterSession` only creates its canvas on the first render (renderSceneToPixels.ts:231). So the host's `usable()` check sees `canvas === null`, answers true, and keeps the page. If Chromium now refuses this page WebGL, the caller's next render throws "WebGL2 is unavailable". Only then does `usable` go false and the host open another page. The decision should be made when the session is replaced, for example by creating the canvas and checking for a context at once, so the first failure drops the page.
- evidence: read (traced against createRasterSession's lazy canvas)
- severity: low
- size: function
- cause: usable probes a canvas the lazy session has not created yet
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

<!-- done: 3 findings, files read: 11 -->
