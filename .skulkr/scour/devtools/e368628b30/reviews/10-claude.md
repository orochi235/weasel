# devtools findings

## A connection-level `error` (requestId null) leaves requests already in flight pending forever
- where: packages/devtools/src/client.ts:134 (createDevtoolsClient → receive, case 'error')
- scenario: a view has a `get-state` out; the page sends `{type:'error', requestId:null, message}` (e.g. a protocol complaint). The client goes to `status: 'error'` and rejects every *new* request, but the pending one is never answered (the state doc says the page "will not answer") and never rejected, so its promise hangs and `coalesced` in `useRootQuery` stays busy for that root, never asking again. `replaced()` and `close()` both `rejectAll(pending, …)`; this path should too.
- evidence: read
- severity: medium
- size: line
- cause: two answers to "connection ended": replaced() rejects pending, the null-requestId error does not
- confidence: sure

## `useRootQuery` carries the previous root's/deps' data and error into the next read
- where: packages/devtools/src/hooks.ts:45 (useRootQuery)
- scenario: a caller changes `rootId` or a `deps` entry (say a node id in a detail view) without remounting. `data` and `error` keep the old values until the new read settles: the old node's detail is shown as the new one's, and if the new read fails, the old data stays beside the new error; an old error stays shown until a new read succeeds. The effect should reset `data`/`error` when its key changes. DevtoolsPanel keys views by root, so a stale root only reaches consumers using the hook directly, but stale `deps` reaches any view.
- evidence: read
- severity: low
- size: function
- cause: state not reset when the query key changes
- confidence: likely

## `close()` keeps a stale `error` in the closed state
- where: packages/devtools/src/client.ts:190 (createDevtoolsClient → close)
- scenario: the client goes to `error` ("another devtools panel connected…"), then is closed. `state()` reads `{status:'closed', error:'another devtools panel…'}`, so a `connectDevtools` user reading `state().error` sees a failure on a connection it closed on purpose. `close` resets `kitVersion` and `roots` but not `error`.
- evidence: read
- severity: low
- size: line
- cause: close's patch omits `error: null`
- confidence: sure

## `createInPagePanelTransport(null)` leaves its client stuck at `connecting`
- where: packages/devtools/src/inPageTransport.ts:20 (createInPagePanelTransport → send)
- scenario: `installDevtoolsHook()` returns null (or a caller passes `null`). A `yo` isn't connected to any page, `panel.send` delivers it to nobody, and the client says "Connecting…" forever with no error. The send should throw (the client turns a throwing `yo` into `status: 'error'`) or the transport should report that no hook is present.
- evidence: read
- severity: low
- size: line
- cause: a missing hook is silently ignored on `yo`
- confidence: likely

## `stubWebGL` patches `HTMLCanvasElement.prototype.getContext` with no way back
- where: packages/devtools/src/testing/mountCanvas.tsx:16 (stubWebGL)
- scenario: a test file calls `stubWebGL()`. Every later test in that file, including one that expects jsdom's real `getContext` (null for `2d`) or its own stub, gets the recorder instead, because nothing restores the original. The helper should return a restore function, or tests should use `vi.spyOn` so that `restoreAllMocks` undoes it.
- evidence: read
- severity: low
- size: function
- cause: a prototype is overwritten without saving the original
- confidence: sure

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

<!-- done: 5 findings, files read: 18 -->
