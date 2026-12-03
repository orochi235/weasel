## A connection-level `error` (requestId null) leaves every pending request hanging until close
- where: packages/devtools/src/client.ts:139 (createDevtoolsClient, receive, case 'error')
- scenario: requests are in flight (a view's `useRootQuery` read, a `followTrace`/`followHistory` read) when the page sends `{ type: 'error', requestId: null }` (e.g. a protocol mismatch). The client moves to `error` but the pending promises are never settled: the page will not answer them, so they hang until `close()`. Meanwhile `coalesced` in `useRootQuery` stays `busy` and the follower's `last` chain never moves on, so the view sits on its last answer or on "Loading…" instead of showing the error. `replaced()` handles the same kind of situation by calling `rejectAll`; this path should too (`rejectAll(pending, new Error(m.message))`).
- evidence: read
- severity: medium
- fix: packages/devtools/src/client.ts
- size: line
- cause: connection error path skips rejectAll
- confidence: sure

## `useDevtoolsClient` passes no `getServerSnapshot`, so a server render of `DevtoolsPanel` throws
- where: packages/devtools/src/hooks.ts:15 (useDevtoolsClient)
- scenario: an SSR app (Next.js, a static site prerender) renders a page that holds `<DevtoolsPanel>`. React's `useSyncExternalStore` on the server with no third argument throws "Missing getServerSnapshot", and the whole render fails instead of showing a closed panel. Passing `client.state` as the third argument too fixes it (the initial state is `closed`).
- evidence: read
- severity: low
- fix: packages/devtools/src/hooks.ts
- size: line
- cause: missing server snapshot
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
