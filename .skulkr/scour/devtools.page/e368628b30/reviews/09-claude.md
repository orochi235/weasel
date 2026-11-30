## A request whose handler throws a non-Error sends an `error` the panel rejects, so the request never settles
- where: packages/devtools/src/page/session.ts:127 (openSession receive)
- scenario: a source getter throws a string or plain object (`throw 'not ready'`, `inspection().tools()` from app code, an action's `active` predicate under `get-registry`). `(err as Error).message` is `undefined`, so the page sends `{ type: 'error', message: undefined }`. `isPageMessage` (messageShape.ts:59) requires `typeof m.message === 'string'`, so the panel drops it and its pending request waits forever instead of showing the failure. Same cast in handlers.ts:69 turns a probe's thrown string into `[threw: undefined]`.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/handlers.ts
- size: line
- cause: `(err as Error).message` assumes an Error
- confidence: sure

## Two sessions on one canvas overwrite each other's override, and one closing wipes the other's
- where: packages/devtools/src/page/session.ts:51 (dropOverride, steer)
- scenario: an in-page panel (`inPageTransport`) and the extension (window transport) are both connected, each a session of its own. Each session keeps its own `overrides` map but writes the canvas's single `setOverride` slot: panel A turns on `hitboxes`, panel B highlights a node, and A's overlays vanish; B sending `bye` calls `setOverride(null)` and drops A's overlays and highlight though A is still open. The overrides should be combined across sessions in the hook (or held per session and merged) before reaching the canvas.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts
- size: function
- cause: per-session override state over a single per-canvas slot
- confidence: likely

## `get-registry` reports an action's shortcut only from its display-text override, unlike tools and the kit's own menus
- where: packages/devtools/src/page/registry.ts:83 (actionOf)
- scenario: an action such as undo bound to Mod+Z with no `shortcut` string shows an empty "Shortcut" row in the registry view (RegistryEntryDetail.tsx:58), while a tool's row gets formatted keys (`formatShortcut`, registry.ts:66) and the kit's bars/menus derive the action's keys from its bindings (`actionItemShortcuts`, per Action.shortcut's doc). The same question, what keys run this entry, is answered two ways.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/registry.ts
- size: line
- cause: reads the override text, not the bindings-derived shortcut
- confidence: likely

## A large Map or Set in node data is copied whole on every serialize, before the item cap applies
- where: packages/devtools/src/page/serialize.ts:182 (serialize walk)
- scenario: a node whose `data` holds a 1e6-entry Map: each `get-node` spreads all entries into an array (`[...Map.prototype.entries.call(obj)]`) only to keep the first 100. Arrays already slice first; maps and sets should iterate and stop at `items`, counting the rest via `size`.
- evidence: read
- severity: low
- size: function
- cause: materializes all entries before capping
- confidence: sure

## Float16Array is not recognized as a typed array and serializes as an object of index keys
- where: packages/devtools/src/page/serialize.ts:64 (TYPED)
- scenario: a `Float16Array` (shipping in current Chrome, Firefox and Safari) fails `isTyped`, falls to the plain-object path, and arrives as `{ $class: 'Float16Array', 0: …, 1: …, … $more }` instead of `{ $type: 'Float16Array', length }`.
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
