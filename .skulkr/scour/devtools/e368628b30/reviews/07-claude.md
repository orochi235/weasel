## A connection-level `error` (requestId null) leaves pending requests unsettled forever
- where: packages/devtools/src/client.ts:139 (createDevtoolsClient, receive `error` case)
- scenario: requests are in flight when the page sends `{ type: 'error', requestId: null }` (a protocol mismatch, or a refusal of a panel message about no request). The client goes to `error` but `pending` is not rejected. The page will not answer those requests (the state doc says so), so their promises never settle. A `useRootQuery` whose read is one of them stays `busy` in `coalesced`, so every later ask folds into `again` and never runs. The view stays on its loading state and never shows the error. `replaced()` and `close()` both call `rejectAll`; this path should too.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: missing rejectAll on connection error
- confidence: sure

## `close()` leaves the last `error` message in a `closed` state
- where: packages/devtools/src/client.ts:186 (close)
- scenario: the client is replaced by another panel (status `error`, error = "another devtools panel connected…"), then `close()` runs. State becomes `{ status: 'closed', error: '<replaced message>' }` because the patch leaves out `error: null`. A reader of `state().error` sees an error in a closed connection. The `DevtoolsClientState` doc ties `error` to the `error` status, and `open()` clears it.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: line
- cause: patch omits error reset
- confidence: sure

## `useRootQuery` keeps the previous answer when `deps` change, and pairs it with the new read's error
- where: packages/devtools/src/hooks.ts:44 (useRootQuery)
- scenario: a view passes a node id in `deps`. When that id changes, the effect re-runs, but `data` and `error` are not reset. Until the new read answers, the view shows the old node's detail as if it were the new one's. If the new read rejects, `data` still holds the old node's detail next to the new error. The panel keys views by `rootId`, which covers root changes, but `deps` changes are not covered.
- evidence: read
- severity: low
- fix: packages/devtools/src/hooks.ts
- size: function
- cause: no reset of data/error on dependency change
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
