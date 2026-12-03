# devtools — blind review findings

## close() does nothing after a `yo` whose send threw, so the client never reaches `closed`
- where: packages/devtools/src/client.ts:182 (close)
- scenario: `open()` with a transport whose `send` throws → the catch sets `off = null` and status `error`. A caller then calls `close()` (e.g. `useDevtoolsClient`'s effect cleanup on unmount, or a caller following the `DevtoolsClientState` doc, "until the client is closed and opened again") → `if (!off) return` exits early, so status stays `error`, and `request` keeps rejecting with the transport's message instead of "the devtools connection is closed". Separately, a `close()` after a page error (`requestId: null`) sets `status: 'closed'` but leaves `error` holding the old message, because the patch omits `error: null`. The result is a closed state that still reports an error. A closed client should read `{ status: 'closed', error: null }` whichever way it got there.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts
- size: function
- cause: close gated on `off` instead of on state; close patch omits `error`
- confidence: sure

## useDevtoolsClient has no server snapshot, so rendering DevtoolsPanel on the server throws
- where: packages/devtools/src/hooks.ts:15 (useDevtoolsClient)
- scenario: a page that server-renders (or prerenders) a component holding `<DevtoolsPanel>` → `useSyncExternalStore(client.subscribe, client.state)` has no third `getServerSnapshot` argument, so React throws "Missing getServerSnapshot" during the server render. It should render the initial `closed` state, e.g. by passing `client.state` as the third argument too.
- evidence: read
- severity: low
- size: line
- cause: missing getServerSnapshot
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

<!-- done: 2 findings, files read: 18 -->
