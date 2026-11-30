## A session's close or `bye` clears an override another session laid on the same canvas
- where: packages/devtools/src/page/session.ts:58 (dropOverride / steer)
- scenario: two sessions are connected to one hook (the window panel plus an in-page panel over `createInPageTransports`, or any second `hook.connect`). Session A sets `set-overlays {bounds:true}` on root-1; session B sets `highlight ['n1']` on root-1 — B's `setOverride` replaces A's flags wholesale, so A's bounds overlay vanishes while A's panel still shows it on. Later A closes: `dropOverride` calls `root.source.setOverride(null)`, wiping B's highlight that B still holds. Each session keeps its own `overrides` map but writes to one shared canvas slot, so whichever wrote last wins and any close clears all. Should: the hook composes every session's override per root (or the source keeps one per session) and a close removes only its own.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts
- size: design
- cause: per-session override state over a single shared canvas override
- confidence: sure

## A non-`Error` throw in a handler yields an `error` reply with no `message`, which the panel discards, so the request hangs
- where: packages/devtools/src/page/session.ts:125 (receive)
- scenario: an app's `selection.set`, a tool's `setActive`, or anything `answer` reaches throws a string or a plain object (`throw 'not ready'`). `(err as Error).message` is `undefined`; the page sends `{type:'error', message: undefined}`; `isPageMessage` requires `typeof m.message === 'string'` and rejects it, so the panel never hears a reply and its pending request never settles. A `throw null` makes the catch itself throw a TypeError out of `receive`, into the transport's listener. Should: describe the thrown value as `rootState`'s probe path should too (`String(err)` guarded, as serialize's `describeThrown` does).
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/handlers.ts
- size: line
- cause: unchecked `as Error` cast on caught value
- confidence: sure

## A probe that throws a non-`Error` is reported as `[threw: undefined]`
- where: packages/devtools/src/page/handlers.ts:70 (rootState)
- scenario: a test-hook probe throws `'missing'` → `get-state` shows `probes.x = "[threw: undefined]"` instead of what it threw; `throw null` makes `get-state` itself fail with a TypeError. serialize.ts already has `describeThrown` for exactly this; the two paths describe a throw two ways.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/handlers.ts, packages/devtools/src/page/serialize.ts (export describeThrown)
- size: line
- cause: `(err as Error).message` instead of the shared thrown-value description
- confidence: sure

## `get-registry` reports `shortcut: null` for every action whose keys come from its bindings
- where: packages/devtools/src/page/registry.ts:88 (actionOf)
- scenario: an action bound to `Mod+D` through its bindings with no display `shortcut` string (the common case; `Action.shortcut` is documented as only an override of "the keys the action's bindings name", see `actionItemShortcuts`/`actionShortcuts` in routing) shows no shortcut in the panel, while menus and palettes show `⌘D`. Tools in the same reply get their shortcut computed from live keys (`formatShortcut(shortcuts[id])`). Should: answer the action's shortcut through the same routine the kit's surfaces use (`actionShortcuts`/`actionItemShortcuts`), falling back to it when `action.shortcut` is absent.
- evidence: read
- severity: low
- size: line
- cause: display override read in place of the kit's shortcut resolution
- confidence: likely

## A `yo` from a second window panel silently takes over the shared transport; the first panel's requests are then answered under the other session's tag and hang
- where: packages/devtools/src/page/hook.ts:79 (serveWindow)
- scenario: panel A sends `yo {session:'a'}`, then panel B (another content-script connection on the same page) sends `yo {session:'b'}`. serveWindow closes A's session without telling A and opens B's on the same window transport. A's next `get-state` reaches B's session, whose reply is tagged `session:'b'`; A ignores it as another panel's, so A's request never settles and A shows stale state with no error. A `yo` naming another protocol does the same: it closes the working session and opens one that only answers "protocol mismatch". The protocol's session tags (protocol.ts:44) promise that panels sharing a channel each hear only their own, which this path contradicts. Should: either keep one session per `session` tag, or send the displaced session a closing message (`root-removed` for each root / an `error`) before replacing it, and not replace on a mismatched-protocol `yo`.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/hook.ts, packages/devtools/src/page/session.ts
- size: function
- cause: single-session window serving vs. per-session tagging in the protocol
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
