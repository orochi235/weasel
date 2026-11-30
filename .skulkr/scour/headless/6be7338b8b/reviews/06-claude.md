## Any page error during the ready wait fails the open, even one after `serveHeadlessPage` was called or unrelated to it
- where: packages/headless/src/host.ts:80 (open)
- scenario: a page script calls `serveHeadlessPage(...)` and then, in the same script or a later task inside the 30 s window, raises an uncaught error or unhandled rejection that does not stop it serving (a font that fails to load, a stray handler error). `pageerror` resolves `thrown`, which usually reaches Node before the `ready` evaluate's reply, so `Promise.race` takes it and `open` throws "the page script threw before calling `serveHeadlessPage`" and closes a page that was ready to serve. The error should fail the open only when `PAGE_GLOBAL` is still unset when it arrives.
- evidence: read
- severity: low
- size: function
- cause: race against any pageerror, not one that arrives before the global is set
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
