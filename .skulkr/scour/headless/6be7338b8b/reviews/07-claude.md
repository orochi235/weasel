## Opening the page fails when the page script reports any page error before the 10 ms ready poll sees the global, even one raised after `serveHeadlessPage` ran
- where: packages/headless/src/host.ts:85 (open)
- scenario: a page script calls `serveHeadlessPage()` and then, in the same task or a microtask, hits an unrelated uncaught error (for example a font registration promise rejecting with no handler after the page is already served). `pageerror` resolves `thrown`. The `ready` poll checks the global only every 10 ms, so `Promise.race` can settle on the error first, and `open` throws "the page script threw before calling `serveHeadlessPage`" for a page that is serving. Expected: once the global exists the page is ready, and the error message is accurate.
- evidence: read
- severity: low
- size: function
- cause: race between the error event and a polled readiness check, with no recheck of the global when the error wins
- confidence: likely

## `sceneToWire` escapes tags that are already in a snapshot once the snapshot also holds a typed array
- where: packages/headless/src/protocol.ts:59 (sceneToWire)
- scenario: a caller passes a snapshot that mixes the two forms: a node whose path holds a `Float32Array`, beside a value already encoded as a `{ "__num": "Infinity" }` or a tagged typed array (for example, nodes spliced from a live scene into a file-loaded snapshot). `holdsTypedArray` is true, so `encodeSnapshot(scene)` runs without decoding first. The replacer wraps the existing tags in `__raw`, and the page reads them back as plain objects rather than a number or a typed array. That pose or path then draws wrong or is refused. `decodeSnapshot` already passes typed arrays through untouched (codec.ts `decodeWithin`), so the decode-first branch would handle both forms. Expected: each tag is decoded once, whichever branch runs.
- evidence: read
- severity: low
- size: line
- cause: the typed-array branch skips the decode the other branch does
- confidence: likely

## A page that never gets WebGL2 still reports itself usable, so the host keeps it and every render fails on it
- where: packages/headless/src/page.ts:63 (serveHeadlessPage `usable`)
- fix: packages/headless/src/page.ts, packages/headless/src/host.ts
- scenario: the first session's canvas gets no WebGL2 context, for example because the page hit Chromium's per-page context cap or the GPU process refused it. `session.render` throws "WebGL2 is unavailable". `replaceIfLost` sees no lost context, so `replaced` stays false and `usable()` returns true. The host's `call` keeps the page, and every later render fails the same way instead of opening a new page. A page refused WebGL after a lost context is dropped, so the same failure is handled two different ways depending on whether a context was ever obtained.
- evidence: read
- severity: low
- size: function
- cause: `usable` only reports a refused context after a replacement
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
