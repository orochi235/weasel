## A connection-level `error` (requestId null) leaves every pending request unsettled forever
- where: packages/devtools/src/client.ts:137 (createDevtoolsClient → receive, case 'error')
- scenario: requests are in flight when the page sends `{ type: 'error', requestId: null }` (e.g. session.ts's refusal of a message whose requestId it cannot read, or a protocol mismatch). The client moves to `status: 'error'` but only `replaced()` and `close()` call `rejectAll`; this path does not. The page will not answer those requests, so their promises never settle, and a `followTrace`/`followHistory` cursor or a `coalesced` `useRootQuery` stays `busy` behind them for good (later reads chain behind `last`, which never resolves). New requests reject at once, so the stuck ones are the only ones that never report. It should `rejectAll(pending, new Error(m.message))` as `replaced()` does.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: error path skips rejectAll
- confidence: sure

## `close()` from the `error` state keeps the stale error message in a `closed` state
- where: packages/devtools/src/client.ts:183 (createDevtoolsClient → close)
- scenario: the client is replaced by another panel (`status: 'error'`, `error: 'another devtools panel connected…'`), then the panel unmounts or calls `close()`. The state becomes `{ status: 'closed', error: 'another devtools panel…' }`, because `close` patches status/kitVersion/roots but not `error`. A subscriber that reads `state().error` without checking status reports an error for a connection that closed cleanly. `open()` clears it, so it lasts only until a reconnect. `close` should also set `error: null`.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: close patch omits error
- confidence: sure

## `stubWebGL` overwrites `HTMLCanvasElement.prototype.getContext` and never restores it
- where: packages/devtools/src/testing/mountCanvas.tsx:16 (stubWebGL)
- scenario: a test file calls `stubWebGL()`. The function assigns a `vi.fn` straight onto the prototype rather than using `vi.spyOn`, so `vi.restoreAllMocks()` cannot undo it, and nothing is returned to undo it with. Every later test in that worker sees a canvas whose `getContext('2d')` returns null and whose `webgl2` context is one recorder that all tests share. Each call also stacks a new recorder and replaces the last one. It should use `vi.spyOn(proto, 'getContext')` or return a restore function.
- evidence: read
- severity: low
- fix: packages/devtools/src/testing/mountCanvas.tsx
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
