# devtools — blind review findings

## A page error about no request leaves in-flight requests unsettled forever, wedging every view's reads
- where: packages/devtools/src/client.ts:126 (createDevtoolsClient → receive, case 'error')
- scenario: connected client with requests in flight (a view's `get-state`, a `followTrace` read). The page sends `{ type: 'error', requestId: null }` (e.g. its session was closed under it and a new session's protocol-mismatch error arrives untagged, see `page/session.ts:107`). The client goes to `status: 'error'` but never rejects `pending`. Those promises never settle until `close()`: `coalesced` in `useRootQuery` stays `busy` so the view never asks again, and `followTrace`/`followHistory` chain every later `read()` behind the stuck one. `replaced()` (line 97) does `rejectAll` for the same "the page will not answer" condition; this path should too (and clear `roots`/`kitVersion` the way `replaced()` does, since the doc says the connection is over).
- evidence: read
- severity: medium
- fix: packages/devtools/src/client.ts
- size: line
- cause: error path skips rejectAll, unlike replaced()
- confidence: sure

## A page message with no `session` is taken as this client's own, so a session-less panel replacing it goes unnoticed and requests hang
- where: packages/devtools/src/client.ts:103 (createDevtoolsClient → receive)
- scenario: two panels on the window channel; ours is connected with a session tag. Another panel posts a `yo` without `session` (allowed by the protocol: "A `yo` or `bye` without one is any panel's"). `serveWindow` closes our page session and opens one for it, whose `sup` is untagged. Our client passes the `m.session !== undefined` test, treats that `sup` as its own (stays `connected`, never calls `replaced()`), and every request it sends afterwards is answered to nobody it hears — requests hang with no error. Replacement is detected only when the newcomer's `sup` carries a different tag.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: function
- cause: untagged messages accepted unconditionally after a tagged yo
- confidence: likely

## `DevtoolsPanel` given a transport created during render reconnects on every render, looping
- where: packages/devtools/src/hooks.ts:10 (useDevtoolsClient)
- scenario: `<DevtoolsPanel transport={createInPagePanelTransport()} />` (nothing in `DevtoolsPanelProps.transport`'s doc asks for a stable value). Each render makes a new transport → new client (`useMemo([transport])`) → effect closes the old and opens the new → `sup` changes state → re-render → new transport again. The panel never settles and each pass closes the previous page session. Either document that `transport` must be stable or hold the first transport per mount.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.tsx, packages/devtools/src/hooks.ts
- size: line
- cause: client identity keyed on an unstable prop
- confidence: likely

## `stubWebGL` replaces `HTMLCanvasElement.prototype.getContext` for good, with no restore
- where: packages/devtools/src/testing/mountCanvas.tsx:16 (stubWebGL)
- scenario: a test file calls `stubWebGL()`; the assignment (not a `vi.spyOn`) survives `vi.restoreAllMocks()` and the file's teardown, so any later test in the same worker that expects jsdom's real `getContext` (null for webgl2, or a 2D stub) gets the recorder, and every canvas in the run shares one recorder's `gl`. Use `vi.spyOn(proto, 'getContext')` or return a restore.
- evidence: read
- severity: low
- fix: packages/devtools/src/testing/mountCanvas.tsx
- size: line
- cause: prototype assigned instead of spied
- confidence: likely

## Files read
packages/devtools/src/DevtoolsPanel.browser.module.css
packages/devtools/src/DevtoolsPanel.module.css
packages/devtools/src/DevtoolsPanel.stories.module.css
packages/devtools/src/DevtoolsPanel.stories.tsx
packages/devtools/src/DevtoolsPanel.tsx
packages/devtools/src/RootPicker.tsx
packages/devtools/src/client.ts
packages/devtools/src/history.ts
packages/devtools/src/hook.ts
packages/devtools/src/hooks.ts
packages/devtools/src/icons.gen.ts
packages/devtools/src/inPageTransport.ts
packages/devtools/src/index.ts
packages/devtools/src/mount.tsx
packages/devtools/src/protocol.ts
packages/devtools/src/tabs.ts
packages/devtools/src/testing/mountCanvas.tsx
packages/devtools/src/trace.ts

<!-- done: 4 findings, files read: 18 -->
