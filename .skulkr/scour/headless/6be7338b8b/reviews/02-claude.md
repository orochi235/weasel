## sceneToWire throws a RangeError for a snapshot holding a large plain array, before any render
- where: packages/headless/src/protocol.ts:73 (holdsTypedArray)
- scenario: `host.render({ scene: snapshot, ... })` with an encoded snapshot (as read from a file with `JSON.parse`, the form `sceneToWire` is documented to take) holding one path of ~65 000+ points: its tagged `coords` are `{ __ta: 'f32', data: [130 000 numbers] }`. `holdsTypedArray` walks it with `pending.push(...v)`, spreading every array as call arguments; past V8's argument/stack limit (on the order of 10^5 entries) this throws `RangeError: Maximum call stack size exceeded`, so the render rejects with a stack-overflow message instead of rendering. A scene whose `nodes` array holds that many entries fails the same way. Should push each element (or push the array onto the stack and iterate it) so the walk's cost is independent of array length.
- evidence: read
- severity: medium
- size: line
- cause: spread of an unbounded array into push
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
