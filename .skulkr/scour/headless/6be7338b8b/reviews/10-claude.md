## A page script that serves and then throws can fail `open` or succeed, depending on which event reaches Node first
- where: packages/headless/src/host.ts:85 (open)
- scenario: a page script calls `serveHeadlessPage(...)` and then throws in a later statement or later in the same task, for example an optional font registration that fails after serving. `ready` resolves `true` on its first poll. The `pageerror` event for the throw is already in flight, so `Promise.race([ready, thrown])` can settle either way. Some runs reject with "the page script threw before calling `serveHeadlessPage`", which is false because the page does serve. Other runs open normally. The same script should get the same answer every time: either refuse because the script threw, or accept because it served.
- evidence: read
- severity: low
- fix: packages/headless/src/host.ts
- size: function
- cause: race between the readiness poll and the pageerror listener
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
