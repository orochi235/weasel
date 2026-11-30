# Findings: devtools.page

## serialize materializes every entry of a Map or Set before applying the item cap
- where: packages/devtools/src/page/serialize.ts:186 (serialize / walk)
- scenario: a probe or a node's `data` holding a Map or Set of 200k entries (an index, a cache). Each `get-state` / `get-node` spreads all 200k into an array (`[...Map.prototype.entries.call(obj)]`), then keeps `items` (100, or 20 for history summaries). Each panel refresh costs O(size) time and memory. It should stop iterating after `items` entries and take the count from `size`, which the code already reads through the slot getters.
- evidence: read
- severity: low
- size: function
- cause: spread before slice
- confidence: sure

## A non-Date object whose Symbol.toStringTag is 'Date' makes serialize throw, which fails the whole request
- where: packages/devtools/src/page/serialize.ts:175 (serialize / walk)
- scenario: a node's `data` holds `{ [Symbol.toStringTag]: 'Date', ... }` (or a class that sets that tag). `tagOf(obj) === 'Date'` passes, then `(obj as Date).getTime()` throws a TypeError. `get-node` answers with an error instead of the node. Map and Set are told apart by their internal slot (`hasSlot`), so they are safe here; Date is not. It should check with `Date.prototype.getTime.call` inside a try, the way the Map/Set check works.
- evidence: read
- severity: low
- size: line
- cause: toStringTag trusted instead of internal slot
- confidence: sure

## A yo from a panel speaking another protocol drops the panel that is connected
- where: packages/devtools/src/page/hook.ts:79 (serveWindow)
- scenario: a panel speaking another protocol (an older or newer extension, or a second tool on the window) posts `{type:'yo', protocol: 2}`. Because `isPanelMessage` passes any `type` on a mismatched protocol, serveWindow closes the working session and connects a new one. That session only answers with a protocol-mismatch error. The connected panel loses its session, overrides and notices. serveWindow should require `protocol === DEVTOOLS_PROTOCOL` before replacing a session, or let the mismatch error go out without closing the current one.
- evidence: read
- severity: low
- size: line
- cause: mismatch path of isPanelMessage accepted as a real yo
- confidence: sure

## The protocol-mismatch error can carry `requestId: undefined`, which the panel's own check rejects
- where: packages/devtools/src/page/session.ts:107 (openSession / receive)
- fix: packages/devtools/src/page/session.ts
- scenario: a mismatched-protocol message posted with a `requestId` key whose value is undefined. Structured clone keeps undefined-valued keys, and `isPanelMessage` allows them through `optional`. `'requestId' in message` is then true and the error goes out with `requestId: undefined`. `isPageMessage` accepts only `null` or a safe integer for an error, so the panel drops the reply and never learns of the mismatch. Use `message.requestId ?? null`.
- evidence: read
- severity: low
- size: line
- cause: `in` check instead of a value check
- confidence: sure

## get-trace and get-history accept NaN, Infinity and fractional cursors
- where: packages/devtools/src/page/messageShape.ts:38 (isPanelMessage)
- fix: packages/devtools/src/page/messageShape.ts, packages/devtools/src/page/followRing.ts
- scenario: a panel's cursor turns into NaN (for example arithmetic on a missing field). `isNumber` passes it. `followRing.since` computes `Math.max(0, NaN - base)`, which is NaN, hands it to the ring, and returns `base + slice.cursor`, which may also be NaN. The panel's cursor then stays NaN and it never gets a coherent slice. `requestId` is held to `Number.isSafeInteger`, but cursors get no such check. They should get it too, and be non-negative.
- evidence: read
- severity: low
- size: line
- cause: cursor shape check too loose
- confidence: likely

## One action whose enabled or active predicate throws fails the whole get-registry
- where: packages/devtools/src/page/registry.ts:78 (actionOf)
- scenario: an app action's `enabled` or `active` predicate reads a dep that is not ready and throws. `checkEnabled` / `checkActive` inside `actionOf` throw out of `describeRegistry`, and the panel gets an error in place of the whole registry: every tool, action and dep. A throwing probe gets `[threw: …]` in `rootState`, and the same per-entry handling belongs here (for example `enabled: 'threw: …'`, `active: null`).
- evidence: read (did not open checkEnabled to see whether it catches)
- severity: low
- size: function
- cause: no per-entry isolation
- confidence: likely

## While a journal is open, get-history reports position from the engine but canUndo/canRedo from the journal
- where: packages/devtools/src/page/history.ts:48 (historySlice)
- scenario: during an ongoing edit that opens a journal, `scene.canUndo()` / `canRedo()` read the journal's stack (`stack()` in `core/scene/historyFacade.ts:122`). `index` and `total` read `scene.history.undoDepth()` / `redoDepth()`, which is the engine. The panel can show, for example, `index 3 of 3` with `canUndo: false`, or the reverse. All four should come from the same source.
- evidence: read (historyFacade.ts:112-127)
- severity: low
- size: line
- cause: two sources for one position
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
