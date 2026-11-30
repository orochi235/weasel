## `dispose` rejects, and keeps rejecting, when closing the page or browser fails
- where: packages/headless/src/host.ts:196 (dispose)
- scenario: a host on a caller's `browser` (or its own launched one) whose browser has since gone away; the first render opened a page, then the browser disconnects while idle; the caller runs `await host.dispose()`. `close(opened)` (`context.close()` / `browser.close()`) can reject on a browser already gone, as `open`'s own catch says ("A cleanup that fails too, as on a browser already gone"), but `dispose` awaits it bare inside `Promise.all`, so `dispose` rejects, and since `disposing` is memoized every later `dispose()` / `[Symbol.asyncDispose]` rejects with the same error (an `await using` block throws on exit). `drop` and `open` both swallow this failure; `dispose` answers the same question the other way. Should: settle once the close has been attempted, as the doc promises ("every call settles once the first has closed them").
- evidence: read
- severity: low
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

<!-- done: 1 findings, files read: 11 -->
