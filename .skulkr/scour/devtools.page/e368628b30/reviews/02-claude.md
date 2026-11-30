# devtools.page findings

## A window `yo` from a second panel, or one speaking another protocol, silently ends the panel being served
- where: packages/devtools/src/page/hook.ts:79 (serveWindow)
- scenario: panel A is connected over the window transport. Another panel posts `{type:'yo'}`. It may be a second extension, or a stale extension build whose `protocol` differs. `isPanelMessage` passes any `type` for a foreign protocol, so that `yo` passes too. `serveWindow` calls `close()` on A's session, which drops A's overrides, and opens a new session. A gets no `bye` or error. A's later requests are answered by the new session, tagged with the new session id (or, for a mismatched protocol, refused). A filters those replies out as not its own, so every request A sends hangs. With a foreign-protocol `yo`, no panel is served at all. Expected: a `yo` that cannot open a session (protocol mismatch) leaves the live one alone, and a replaced session tells its panel it was dropped.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/hook.ts, packages/devtools/src/page/session.ts
- size: function
- cause: replacement before validating the opener; no notice to the replaced panel
- confidence: likely

## A probe that throws a non-Error is reported as `[threw: undefined]`
- where: packages/devtools/src/page/handlers.ts:68 (rootState)
- scenario: a test-hook probe does `throw 'not ready'` (or throws an object without `message`). `get-state` reports `"[threw: undefined]"`. serialize's own getter path reports the same throw as `String(error)` (`describeThrown`), so one thrown value is shown two ways. Expected: `[threw: not ready]`.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/handlers.ts, packages/devtools/src/page/serialize.ts (export describeThrown)
- size: line
- cause: `(err as Error).message` cast instead of the serializer's describer
- confidence: sure

## `serialize` doesn't recognize `Float16Array` as a typed array
- where: packages/devtools/src/page/serialize.ts:81 (TYPED / isTyped)
- scenario: a node's data holds `new Float16Array(1000)`, which current Chrome, Firefox and Safari ship. `isTyped` checks the tag against a fixed list that lacks `Float16Array`, so the value falls through to the plain-object path. It comes out as `{$class:'Float16Array', '0':…, …'99':…, $more:900}` instead of `{$type:'Float16Array', length:1000}` like every other typed array.
- evidence: read
- severity: low
- size: line
- cause: hard-coded constructor list; `ArrayBuffer.isView && !DataView` alone already identifies a typed array
- confidence: sure

## `serialize` copies every entry of a Map or Set before applying the item cap
- where: packages/devtools/src/page/serialize.ts:184 (serialize, Map/Set branch)
- scenario: a node's data holds a `Map` of 1e6 entries. Each `get-node` spreads all 1e6 `[k, v]` pairs into an array, then keeps 100. The work and garbage grow with the map's size, not the cap, on every inspector refresh. Expected: iterate and stop after `items` entries, taking the count from `size`.
- evidence: read
- severity: low
- size: function
- cause: `[...entries()]` materialized before `slice(0, items)`
- confidence: sure

## History records give entry ids as numbers, the same slice's stack listing gives them as strings
- where: packages/devtools/src/page/history.ts:24 (recordOf) vs packages/devtools/src/page/history.ts:52 (historySlice)
- scenario: a `get-history` slice with `historyEntries: true` returns `entries[i].entries[j].id === 3` (number, from `HistoryStep`) beside `historyEntries[k].id === '3'` (string, `scene.historyEntries()` stringifies it). A panel matching a recorded step to its row on the stack with `===` never matches. The protocol (protocol.ts:186 vs :207) types the same id two ways.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/page/history.ts
- size: line
- cause: one id answered in two representations
- confidence: sure

## `DevtoolsRootInfo.label`'s doc gives a label order the code does not follow
- where: packages/devtools/src/page/protocol.ts:17 (DevtoolsRootInfo.label)
- scenario: the doc says the label is the canvas's `aria-label`, else its DOM id, else its root id. `labelOf` (attach.ts:21) also takes the nearest `<DevtoolsLabel>`'s value, then the nearest labeled ancestor's `aria-label`, before falling back to the root id (root.ts:107). A canvas inside a `<DevtoolsLabel value="Minimap">` is listed as "Minimap", which the doc says can't happen.
- evidence: read
- severity: low
- size: line
- cause: stale doc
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
