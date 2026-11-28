# headless findings

## `holdsTypedArray` spreads whole arrays into `push`, so a large raw snapshot throws RangeError before any render
- where: packages/headless/src/protocol.ts:70 (holdsTypedArray)
- scenario: `host.render({ scene: JSON.parse(readFileSync('big.json')) , ... })` with an encoded snapshot (no typed arrays, so the walk visits everything) whose `nodes` array, or any plain array in node data (a long points/values list), holds more than roughly 100k entries. `pending.push(...v)` passes every element as a call argument and V8 throws `RangeError: Maximum call stack size exceeded`, so the render rejects with an unrelated stack error rather than rendering. It should push the array elements in a loop (or push the container and iterate it), so traversal does not depend on argument count.
- evidence: read
- severity: medium
- size: line
- cause: spread of unbounded array into function arguments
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
