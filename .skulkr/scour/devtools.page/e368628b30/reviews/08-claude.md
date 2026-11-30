## Two sessions on one root overwrite and drop each other's override
- where: packages/devtools/src/page/session.ts:57 (steer), packages/devtools/src/page/session.ts:48 (dropOverride)
- scenario: `hook.connect` serves any number of sessions at once (an in-page panel over `createInPageTransports` plus the extension's window transport, or two in-page panels). Session A sends `set-overlays {bounds:true}`; session B sends `highlight ['n1']`. B's `steer` builds its override from B's own empty map entry and calls `root.source.setOverride({overlays:{}, highlight:['n1']})`, which replaces A's flags, so the bounds overlay disappears while A's panel still shows it on. When B then sends `bye`, `dropOverride` calls `setOverride(null)` and A's override is gone too, though A is still connected. Expected: the root's override is what all open sessions have laid over it, and a session that closes removes only its own part.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts (or root.ts: keep each session's override on the root and merge them there)
- size: design
- cause: per-session override written straight to a single shared per-canvas slot
- confidence: likely

## A `yo` naming another protocol closes the live window session before it gets refused
- where: packages/devtools/src/page/hook.ts:79 (serveWindow)
- scenario: a panel is connected over the window transport. A stale content script or an older extension build posts `{type:'yo', protocol:2}`. `isPanelMessage` accepts any `type` when the protocol differs, so serveWindow calls `close?.()` on the working session, opens a new one, and that new session replies with only a protocol-mismatch error. The working panel loses its session, its overlays and its notices. Expected: a `yo` the page can't speak gets its error reply and leaves the current session open.
- evidence: read
- severity: low
- size: line
- cause: protocol not checked before the old session is closed
- confidence: sure

## serialize throws on an object that claims `Date` through `Symbol.toStringTag`
- where: packages/devtools/src/page/serialize.ts:170 (serialize/walk)
- scenario: a node's `data` holds an instance of a class with `get [Symbol.toStringTag]() { return 'Date' }` (for example a date wrapper). `tagOf(obj) === 'Date'` passes, then `(obj as Date).getTime()` throws "getTime is not a function". The exception escapes `serialize`, so `get-node` on that node returns an error rather than its detail. The rest of the walk is careful here: map and set check their internal slot so a fake tag is safe. Expected: check for a real Date's internal slot (`Date.prototype.getTime.call(obj)` in a try), as `hasSlot` already does for Map and Set.
- evidence: read
- severity: low
- size: line
- cause: tag trusted without a slot check
- confidence: sure

## serialize copies a whole Map or Set before applying the item limit
- where: packages/devtools/src/page/serialize.ts:180 (serialize/walk)
- scenario: a node's `data` or a probe holds a Map with 1,000,000 entries. Each `get-node` or `get-state` spreads every entry into an array (`[...Map.prototype.entries.call(obj)]`) and then keeps only `items` (100). That costs time and memory in proportion to the collection's size, on every poll. Arrays (`obj.slice(0, items)`) and objects cut before copying. Expected: iterate and stop at `items`, taking the count from `size`.
- evidence: read
- severity: low
- size: function
- cause: materialize before slice
- confidence: sure

## A label change is announced only when some other area of the same root changes
- where: packages/devtools/src/page/notices.ts:40 (flush)
- scenario: the canvas's `<DevtoolsLabel>` value or its `aria-label` changes, and nothing else changes. The inspection emits nothing for a label change, so the root's subscriber never fires and nothing gets queued. `flush` is the only place that compares `infoKey` against `announced`, so the panel keeps listing the old name until an unrelated scene, view or trace change happens on that root. The comment on `announced` gives label changes as its reason for existing.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/notices.ts, packages/core/src/canvas/deps/inspection.ts (emit a change when the label changes)
- size: function
- cause: info re-check rides on unrelated change notices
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

<!-- done: 5 findings, files read: 13 -->
