## A request whose handler throws a non-Error is never answered, or throws out of `receive`
- where: packages/devtools/src/page/session.ts:125 (openSession → receive)
- scenario: `answer` calls app code (a source getter, `scene.get`, a registry's describers, `select`/`setTool` through the selection or tools API). If that code throws a string or other non-Error, `(err as Error).message` is `undefined`, so the page sends `{ type: 'error', message: undefined }`. `isPageMessage` requires a string `message`, so the panel drops the reply and its request waits forever. If the code throws `null` or `undefined`, `.message` itself throws a TypeError out of `receive`, which escapes into the window `message` listener, and again no reply is sent. It should reply with an error whose message is the thrown value as text (serialize.ts already has `describeThrown` for this).
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/serialize.ts
- size: line
- cause: non-Error throw assumed to be an Error
- confidence: sure

## A probe that throws a non-Error breaks `get-state`, or reports `[threw: undefined]`
- where: packages/devtools/src/page/handlers.ts:69 (rootState)
- scenario: a test-hook probe that throws `null` makes `(err as Error).message` throw a TypeError inside the catch, so the whole `get-state` request fails rather than only that probe's entry. A probe that throws a string shows `[threw: undefined]`. serialize.ts answers the same question ("what did this throw, as text") with `describeThrown`. Two code paths answer it two different ways.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/handlers.ts, packages/devtools/src/page/serialize.ts
- size: line
- cause: non-Error throw assumed to be an Error; duplicate thrown-value formatting
- confidence: sure

## Two panels steering one canvas overwrite and clear each other's overrides
- where: packages/devtools/src/page/session.ts:46 (openSession → dropOverride / steer)
- scenario: `hook.connect` serves any number of transports at once, for example an in-page panel and the extension's window transport. Each session keeps its own `overrides` map, but both write the canvas's single `setOverride` slot. Panel A turns on `hitboxes`, then panel B highlights a node: B's `setOverride({overlays:{}, highlight:[id]})` wipes A's hitboxes. When B closes, `dropOverride` calls `setOverride(null)` and clears A's override too, while A still believes it is in force. The hook should merge the overrides of every session per root, or else allow only one steering session.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/hook.ts
- size: design
- cause: per-session overrides written to one per-root slot
- confidence: likely

## A second `yo` on a live session keeps the previous panel instance's overrides
- where: packages/devtools/src/page/session.ts:113 (openSession → receive, `yo` branch)
- scenario: a panel on a persistent transport (in-page or extension port) reloads and sends `yo` again on the same session. `greet` sends a fresh `sup`, but the overlays and highlight the old panel instance laid stay on the canvas. The new panel has no record of them and cannot see that they come from a panel override. Over the window transport, `serveWindow` closes the old session first, so overrides are dropped there: the two transports answer this differently.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts
- size: line
- cause: re-greet does not reset session state
- confidence: likely

## Serializing a large Map or Set copies every entry before applying the item cap
- where: packages/devtools/src/page/serialize.ts:183 (serialize → walk)
- scenario: a node whose `data` holds a Map with 1,000,000 entries: `get-node` spreads all of them into an array (`[...Map.prototype.entries.call(obj)]`) only to keep the first 100. Each request then costs time and memory in proportion to the whole Map, not to the cap. Arrays are sliced first. Maps and Sets should iterate only up to `items` and take the count from `size`.
- evidence: read
- severity: low
- size: function
- cause: materialize before slice
- confidence: sure

## A `Float16Array` is serialized as an object of index keys, not as a typed-array tag
- where: packages/devtools/src/page/serialize.ts:72 (TYPED / isTyped)
- scenario: `TYPED` leaves out `Float16Array`, which current Chrome, Firefox and Safari ship. A node's data holding one fails `isTyped`, falls through to the generic object path and comes out as `{ $class: 'Float16Array', '0': …, '1': …, $more: … }`, where it should be `{ $type: 'Float16Array', length }`.
- evidence: read
- severity: low
- size: line
- cause: hard-coded constructor list
- confidence: sure

## A canvas's label or dimension change is announced only when some other area also changes
- where: packages/devtools/src/page/notices.ts:39 (createNotices → flush)
- scenario: a canvas's `aria-label` is changed, or its `<DevtoolsLabel>` value changes, while nothing else moves. Nothing calls `root.notify`, so no flush runs and the panel keeps the old name until an unrelated scene, selection or trace change triggers a flush. The re-announce check exists only inside that flush.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/attach.ts
- size: function
- cause: info change not a notice source
- confidence: likely

## Files read
packages/devtools/src/page/attach.ts
packages/devtools/src/page/followRing.ts
packages/devtools/src/page/handlers.ts
packages/devtools/src/page/history.ts
packages/devtools/src/page/hook.ts
packages/devtools/src/page/messageShape.ts
packages/devtools/src/page/notices.ts
packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 7 findings, files read: 13 -->
