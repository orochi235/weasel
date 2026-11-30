## Two sessions on one canvas overwrite and clear each other's override
- where: packages/devtools/src/page/session.ts:58 (steer), packages/devtools/src/page/session.ts:49 (dropOverride)
- scenario: the hook's `connect` serves any number of transports (the window panel plus an in-page panel, or two in-page panels). Each session keeps its own `overrides` map but writes the canvas's single `setDebugOverride` slot. Session A turns on `hitboxes`; session B highlights a node → `setOverride({overlays:{}, highlight:[id]})` replaces A's overlays, so hitboxes go off while A's panel still shows them on. When B closes, `dropOverride` calls `setOverride(null)` and also clears A's still-held override. The overrides should compose across sessions (or be held per hook), and one session's close should remove only its own.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts
- size: design
- cause: per-session override state over a per-canvas single slot
- confidence: likely

## A canvas whose inspection dep is absent when the root is made never follows scene swaps or trace republishes
- where: packages/devtools/src/page/attach.ts:121 (canvasRoot), packages/devtools/src/page/attach.ts:101 (source.subscribe)
- scenario: `offScene` and `offDeps` are subscribed once, through `inspection()` read at `canvasRoot` time; `source.subscribe` likewise reads `inspection()` once and returns a no-op when it is missing (the file itself plans for a canvas that "has not published its inspection" yet: `NO_TRACE`, `NO_COORDS`). If the inspection appears later, `followHistory` never runs again, so the history ring never records a scene that arrives afterward, and a republished `dispatchTrace` is never synced, so the root's trace subscription stays on `NO_TRACE` and no `trace` notice fires until some read happens to call `sync`. While a panel stays subscribed, no `scene` / `selection` / `tool` / `registry` / `view` notice arrives at all, because the no-op `subscribe` is never retried. The subscriptions should be made, or remade, once the inspection dep appears (for example by listening on the dep registry).
- evidence: read
- severity: medium
- size: function
- cause: one-shot subscription to a dep read lazily everywhere else
- confidence: likely

## A dep registry that cannot list itself turns every selection change into a `registry` notice
- where: packages/devtools/src/page/attach.ts:105 (source.subscribe → onDeps)
- scenario: `depListingKey` returns null when `registry.list` is absent. `onDeps` returns early only when `next !== null && next === listed`, so with no `list`, every notification from the dep registry, including every selection value change (which the comment says the registry reports), fires `listener('registry')`. The panel then refetches and reserializes the whole registry on each click. When both keys are null, the listing cannot be compared, and that case should not count as a change.
- evidence: read
- severity: low
- size: line
- cause: null key treated as always changed
- confidence: likely

## `get-trace` / `get-history` cursors accept NaN, Infinity and fractions
- where: packages/devtools/src/page/messageShape.ts:37 (isPanelMessage)
- scenario: `isNumber` is `typeof v === 'number'`, so `{type:'get-trace', cursor: NaN}` passes validation. In `followRing.since`, `Math.max(0, NaN - base)` is NaN and goes into the ring's `since`, and the returned `cursor` (`base + slice.cursor`) can come back NaN or fractional. The panel then echoes that cursor back, and every later slice is wrong. The `requestId` check already uses `Number.isSafeInteger`; a cursor should be held to a non-negative safe integer the same way.
- evidence: read
- severity: low
- size: line
- cause: cursor shape check too loose
- confidence: likely

## serialize materializes a whole Map or Set before applying the item cap
- where: packages/devtools/src/page/serialize.ts:183 (serialize → walk)
- scenario: a node's `data` holding a large Map (for example a 200k-entry lookup table) is fully spread into an array (`[...Map.prototype.entries.call(obj)]`) on every `get-node`, only to keep the first `items` (100). Arrays are sliced first, and objects are only partly bounded (the full `Object.keys` list is still built), but the Map/Set path allocates an array of every entry plus a pair array for each Map entry. It should iterate and stop at `items`, taking the count from `size`.
- evidence: read
- severity: low
- size: function
- cause: spread before slice
- confidence: sure

## Float16Array is serialized as a plain object of index keys, not tagged as a typed array
- where: packages/devtools/src/page/serialize.ts:66 (TYPED), packages/devtools/src/page/serialize.ts:103 (isTyped)
- scenario: `Float16Array` now ships in current browsers. `isTyped` checks the tag against a fixed list that leaves it out, so a `Float16Array` in node data comes out as `{ $class: 'Float16Array', '0': …, '1': …, …, $more: N }` instead of `{ $type: 'Float16Array', length }`, the shape every other typed array gets. `ArrayBuffer.isView(v) && !(v instanceof DataView)` already identifies every typed array, so the list is not needed.
- evidence: read
- severity: low
- size: line
- cause: hard-coded constructor list
- confidence: sure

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

<!-- done: 6 findings, files read: 13 -->
