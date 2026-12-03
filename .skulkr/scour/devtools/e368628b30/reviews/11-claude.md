## A connection-level `error` (requestId null) leaves pending requests hanging forever
- where: packages/devtools/src/client.ts:131 (createDevtoolsClient → receive, case 'error')
- scenario: a view's `get-state` is in flight when the page sends `{type:'error', requestId:null}` (e.g. a protocol mismatch). The client sets `status:'error'` but does not reject `pending`; the page will not answer (the state's own doc says the connection is over), so the promise never settles. In `useRootQuery` the read runs through `coalesced`, whose `busy` flag then never clears, so that view never reads again even after the page recovers with a fresh `sup`. `replaced()` and `close()` both `rejectAll`; this path should too.
- evidence: read
- severity: medium
- fix: packages/devtools/src/client.ts
- size: line
- cause: rejectAll missing on connection error
- confidence: sure

## Connection-level `error` keeps `roots`, while `replaced()` clears them: the two "connection over" paths disagree
- where: packages/devtools/src/client.ts:132 (receive, case 'error') vs client.ts:96 (replaced)
- scenario: after a requestId-null error, `state.roots` still lists the canvases, so `DevtoolsPanel` keeps the picker enabled and every tab mounted, each view showing a rejection message, while the bar shows the error; after a replacement the same "connection is over" state shows "Not connected." with no roots. `kitVersion` is likewise kept on one path and nulled on the other. One decision answered two ways.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: two terminal-error paths set different state
- confidence: sure

## `close()` after a failed `yo` send is a no-op, leaving the client in `error` instead of `closed`
- where: packages/devtools/src/client.ts:182 (close)
- scenario: `transport.send` throws on `yo`; `open()` sets `off = null` and `status:'error'`. A caller then calls `close()` (as `useDevtoolsClient`'s cleanup does on unmount or a transport swap): `if (!off) return` skips it, so `state()` still reports `error` and subscribers never hear `closed`, though the docs say close stops the connection and requests should reject with "the devtools connection is closed".
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: close gated on listener presence, not on status
- confidence: sure

## An unstable `transport` prop reconnects on every render, looping
- where: packages/devtools/src/hooks.ts:10 (useDevtoolsClient); packages/devtools/src/DevtoolsPanel.tsx:13 (DevtoolsPanelProps.transport)
- scenario: `<DevtoolsPanel transport={createInPagePanelTransport()} />` — the natural inline form, and nothing in the prop's doc says otherwise. Each render makes a new transport, `useMemo` makes a new client, the effect opens it, the synchronous in-page `sup` changes state, which re-renders, which makes another transport: an endless yo/bye/re-render loop. The story avoids it only by wrapping in `useMemo`. Either the doc should require a stable transport or the hook should not key the client on transport identity alone.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.tsx, packages/devtools/src/hooks.ts
- size: line
- cause: client memoized on transport identity, undocumented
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
