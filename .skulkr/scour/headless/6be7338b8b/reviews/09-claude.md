## README's install line runs a different package's CLI than the one the host launches with
- where: packages/headless/README.md:15
- scenario: a consumer follows Install: `npm install @weasel-js/headless` pulls `playwright-core` (^1.63), which ships only a `playwright-core` bin, so `npx playwright install chromium` makes npx fetch the latest `playwright` package from the registry and install *its* Chromium revision. Once the published `playwright` and the resolved `playwright-core` differ in browser revision (any lockfile pinned on an older 1.x, or a newer `playwright` released since), `chromium.launch` in `open` fails with "Executable doesn't exist". The line should be `npx playwright-core install chromium`, which installs the revision the host's own `playwright-core` launches.
- evidence: read (package.json dependencies; README install block)
- severity: medium
- fix: packages/headless/README.md
- size: line
- cause: CLI of the wrong package named
- confidence: likely

## README says the scene crosses by `tagTypedArrays`, and leaves out that a plain snapshot is read as encoded
- where: packages/headless/README.md:55-57
- scenario: the README says "A path's typed arrays are tagged on the way over (`tagTypedArrays` from `@weasel-js/geom`), so a snapshot saved that way passes as it is." The code (`sceneToWire`, protocol.ts:59-66) sends through core's snapshot codec (`encodeSnapshot`/`decodeSnapshot` from `@weasel-js/core/json`), and a snapshot holding no typed array is decoded first, so plain number arrays under a `coords`/`commands` key become typed arrays on the page. A reader planning from the README expects their own `tagTypedArrays` call to be the protocol, and gets no warning about the plain-number case that `NodeRenderArgs.scene`'s docstring states.
- evidence: read
- severity: low
- fix: packages/headless/README.md
- size: line
- cause: README not updated when the wire moved to core's codec
- confidence: sure

## A page script that throws after calling `serveHeadlessPage` fails the host's open
- where: packages/headless/src/host.ts:83-97 (open)
- scenario: a page script calls `serveHeadlessPage(...)` and then throws (or throws an uncaught error in some unrelated callback) before the `ready` poll's evaluate answers. `thrown` resolves first, `Promise.race([ready, thrown])` picks the error, and open throws "the page script threw before calling `serveHeadlessPage`" — a false claim, since the page is serving — and closes the browser. Every render then retries and fails the same way. The race should prefer `ready` once the global exists (e.g. check the global after an error before refusing).
- evidence: read
- severity: low
- size: function
- cause: any pageerror wins the race regardless of serve state
- confidence: likely

## A render that never settles in the page hangs the host's render forever
- where: packages/headless/src/host.ts:128-131 (call)
- scenario: `opened.page.evaluate(... .render(r))` has no timeout. If the page's `render` never settles (e.g. `warmRender` waiting on an image or font load that never completes, or the GPU process wedging without a `crash` event), the caller's `render`/`renderPng` promise never settles, the page is never dropped, and every later render queues behind the same stuck page. Open has a 30 s ready bound; render has none.
- evidence: read
- severity: low
- size: function
- cause: no deadline on page.evaluate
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

<!-- done: 4 findings, files read: 11 -->
