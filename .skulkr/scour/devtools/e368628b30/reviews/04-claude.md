# Findings: devtools

## A page error about no request leaves in-flight requests pending forever
- where: packages/devtools/src/client.ts:128 (createDevtoolsClient, receive `error` case)
- scenario: a request is out when the page sends `{type:'error', requestId:null}` (protocol mismatch, or any connection-level error). `set({status:'error'})` runs, but `pending` is not rejected, unlike `replaced()`, which calls `rejectAll`. The page will not answer after this error (the comment on `request` says so), so the promise never settles until `close()`. In `useRootQuery` the hung read keeps `coalesced`'s `busy` set, so that view never reads again or shows the error. It should `rejectAll(pending, new Error(m.message))`, as `replaced()` does.
- evidence: read
- severity: medium
- fix: packages/devtools/src/client.ts
- size: line
- cause: connection-level error path skips rejectAll
- confidence: sure

## close() after a failed open() leaves the state at `error`, not `closed`
- where: packages/devtools/src/client.ts:176 (close)
- scenario: `open()` whose `yo` send throws sets `off = null` and status `error`. A later `close()` returns early on `!off`, so `state().status` stays `'error'` after the caller has closed. The doc says close stops the connection, and `request` then rejects with the stale transport message instead of "the devtools connection is closed". close() should still set `status: 'closed'` when it has nothing to unsubscribe.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: early return on !off skips the state update
- confidence: sure

## stubWebGL replaces HTMLCanvasElement.prototype.getContext with no way back
- where: packages/devtools/src/testing/mountCanvas.tsx:16 (stubWebGL)
- scenario: a test file calls `stubWebGL()`. The prototype's `getContext` is assigned directly, not through `vi.spyOn`, so `vi.restoreAllMocks()` does not undo it. Every later test in that worker gets the recorder (or `null` for '2d'), and one recorder is shared by every canvas. The helper should use `vi.spyOn(proto, 'getContext')` or return a restore function.
- evidence: read
- severity: low
- size: function
- cause: direct prototype assignment, no teardown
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

<!-- done: 3 findings, files read: 18 -->
