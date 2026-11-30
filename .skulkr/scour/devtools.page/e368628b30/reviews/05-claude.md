# devtools.page findings

## canvasRoot reads the `inspection` dep once at attach for its scene and dep subscriptions, so a canvas whose inspection publishes later never follows a scene swap or a republished trace
- where: packages/devtools/src/page/attach.ts:131 (canvasRoot)
- scenario: `offScene = inspection()?.subscribe(...)` and `offDeps = inspection()?.deps().subscribe?.(...)` run once, when the contribution attaches. The file's own `NO_TRACE`/`NO_COORDS` fallbacks ("what a canvas reads before its dispatcher, or its inspection, has published its own") say inspection can be absent then. If it is, both stay undefined for the canvas's life: a later `scene` prop change never calls `followHistory`, so history keeps recording the old scene (or never starts recording when the scene arrived after attach), and `trace.sync()` never runs on a dispatcher republish, so the root stays subscribed to `NO_TRACE` and the panel never hears `trace` notices until something else reads the trace. Expected: subscribe lazily, or resubscribe when `inspection` appears in the dep registry.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/attach.ts
- size: function
- cause: dep read once at construction
- confidence: likely

## A root subscribed while the canvas has no inspection hears no view changes either, though view needs no inspection
- where: packages/devtools/src/page/attach.ts:105 (canvasRoot, source.subscribe)
- scenario: `subscribe` returns `() => {}` when `inspection()` is undefined. That also skips `api.subscribeView`, which needs only `api`. The root keeps that no-op subscription until every listener leaves, so a panel that connected before inspection was published never gets `view`, `selection`, `tool` or `registry` notices for that canvas, even after inspection appears. Expected: subscribe to the view unconditionally, and pick up the inspection's changes once it is published.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/attach.ts
- size: function
- cause: early return covers an unrelated subscription
- confidence: likely

## Two sessions steering one root overwrite each other's override, and the first to close wipes the other's
- where: packages/devtools/src/page/session.ts:52 (openSession, dropOverride/steer)
- scenario: `hook.connect` can serve several sessions at once: an in-page panel through `createInPageTransports` plus the extension through `serveWindow`. Each session keeps its own `overrides` map, but `root.source.setOverride` writes the canvas's one override slot. If panel A highlights node `n1` and panel B turns on `bounds`, B's `setOverride` replaces A's highlight. When B closes, `dropOverride` calls `setOverride(null)`, which clears A's live override even though A's map still lists it. Expected: overrides from all sessions merged per root by the hook, with the merge recomputed when one session drops its part.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts
- size: design
- cause: per-session state over a single shared slot
- confidence: likely

## `serialize` copies a whole Map or Set into an array before cutting it to `items`
- where: packages/devtools/src/page/serialize.ts:186 (serialize, walk)
- scenario: `[...Map.prototype.entries.call(obj)]` builds the full entry list, and only then does `.slice(0, items)` cut it. A node whose `data` holds a 1M-entry Map (a spatial index, a cache) allocates 1M two-element arrays on every `get-node`, and once per level wherever such Maps nest, even though at most 100 entries go out. The output is bounded but the work is not. Expected: iterate and stop at `items`, taking `size` from the size getter.
- evidence: read
- severity: low
- size: line
- cause: materialize before limit
- confidence: sure

## A `Float16Array` serializes as a plain object of indices, not as a typed-array tag
- where: packages/devtools/src/page/serialize.ts:73 (TYPED)
- scenario: `TYPED` leaves out `Float16Array`, which current Chrome, Firefox and Safari ship. `isTyped` is false for one, so it takes the object path: `{$class: 'Float16Array', '0': …, '1': …, …, $more}`. Every other typed array arrives as `{$type, length}`, so the panel shows this one differently. Expected: include `Float16Array` when the global exists.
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

<!-- done: 5 findings, files read: 13 -->
