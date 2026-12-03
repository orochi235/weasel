## A page error about no request leaves every pending request hanging, and the views' reads stuck behind them
- where: packages/devtools/src/client.ts:131 (createDevtoolsClient, receive, `case 'error'` with `requestId === null`)
- scenario: requests are out (a view's `get-state`, a trace read) when the page sends `{ type: 'error', requestId: null }`. The client goes to `status: 'error'` and, per its own doc, the page "will not answer", but `pending` is not rejected (unlike `replaced()`, which calls `rejectAll`). Those promises never settle. `useRootQuery`'s `coalesced` stays `busy` forever, so that view never reads again; `followTrace`/`followHistory` chain every later `read()` behind the hung one. Because this path also keeps `roots` (where `replaced()` clears them), the panel keeps the views mounted showing stale data with no error. Expected: reject pending with the message, as `replaced()` does. The two error paths make this decision two ways.
- evidence: read
- severity: medium
- size: line
- cause: missing rejectAll on connection-level error
- confidence: sure

## `coalesced` locks up for good if `run` throws synchronously
- where: packages/devtools/src/views/coalesced.ts:15 (coalesced), reached from packages/devtools/src/hooks.ts:48 (useRootQuery)
- scenario: a view's `read` throws before it returns a promise (for example, it builds a request body from data that is not there yet). `busy` was already set to true, `run().then` never runs, and `done` is never called. Every later `ask()` only sets `again`, so the query never reads again, and the throw escapes from inside the effect or the change listener. Expected: treat a sync throw as a rejection (for example `Promise.resolve().then(run)`, or try/catch that calls `done`).
- evidence: read
- severity: low
- fix: packages/devtools/src/views/coalesced.ts
- size: line
- cause: sync throw skips the busy reset
- confidence: sure

## `stubWebGL` overwrites `HTMLCanvasElement.prototype.getContext` and nothing restores it
- where: packages/devtools/src/testing/mountCanvas.tsx:17 (stubWebGL)
- scenario: a test file calls `stubWebGL()`. It assigns the prototype method directly rather than through `vi.spyOn`, so `vi.restoreAllMocks()` and teardown leave the stub in place. Every later test in that worker, and every call after that, gets the recorder's context, or `null` for '2d'. All canvases also share one recorder. Expected: `vi.spyOn(proto, 'getContext')`, so restore undoes it.
- evidence: read
- severity: low
- size: line
- cause: direct prototype assignment, no restore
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
