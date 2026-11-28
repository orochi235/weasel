## holdsTypedArray spreads every array into `push`, so a snapshot read from a file with a large path throws RangeError
- where: packages/headless/src/protocol.ts:73 (holdsTypedArray)
- scenario: a caller passes a snapshot loaded from disk (`JSON.parse` of a saved file, the encoded form the README says passes as is). Its paths' typed arrays are tagged as `{ __ta: 'f32', data: [ …numbers ] }`, plain arrays. A traced or imported path with a few hundred thousand coords reaches `pending.push(...data)`, which passes every element as a call argument and exceeds V8's argument/stack limit → `RangeError: Maximum call stack size exceeded` from `sceneToWire`, so `render`/`renderPng` reject for a valid scene. The same holds for a large plain array anywhere in a raw snapshot's node data or doc. It should push elements in a loop (or skip arrays of primitives) instead.
- evidence: read
- severity: medium
- size: line
- cause: spread of unbounded array into push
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
