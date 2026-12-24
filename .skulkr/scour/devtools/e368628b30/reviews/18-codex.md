## Tagged extension sessions ignore frame removal and leave dead canvases in the picker
- where: packages/devtools/src/client.ts:132 (receive)
- scenario: Open the browser extension on a page with a canvas in an iframe, then remove that iframe. The page's tagged greeting sets tagged, but the background relay's frame disconnect handler synthesizes untagged root-removed messages and request errors. The client discards both, retaining the canvas and leaving its outstanding requests pending even after the port transport has discarded their mappings.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/background/relay.ts, apps/devtools-extension/src/panel/portTransport.ts
- size: function
- cause: relay-generated messages omit the active session tag
- confidence: sure

## Replacement and restart errors disappear on the way from the extension port to the client
- where: packages/devtools/src/client.ts:132 (receive)
- scenario: Connect the browser extension panel successfully, then open another extension panel for the same tab, or let the MV3 background stop with a request in flight. The port transport emits untagged terminal and per-request errors, which the client drops after its tagged greeting. The replaced panel can keep showing Connected, and reads pending during a restart can remain unresolved even when the new greeting contains the same roots.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/panel/portTransport.ts
- size: function
- cause: port-generated errors omit the active session tag
- confidence: sure

## A stale asynchronous greeting can restore an ended client
- where: packages/devtools/src/client.ts:138 (receive)
- scenario: Use the extension on a busy page whose first greeting arrives after five seconds. The timeout puts the client in error and rejects its requests, but the still-installed listener accepts the late greeting and silently reconnects the same session. The published error-state contract says requests stay rejected until close and reopen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: terminal error state has no receive guard
- confidence: sure

## Changing the number of query dependencies can clear the answer without reading again
- where: packages/devtools/src/hooks.ts:68 (useRootQuery)
- scenario: A hook caller passes [] for an unfiltered read and [filter] after a filter is enabled. The render-time comparison sees the added dependency and clears data and error. React compares the common prefix of the effect dependency arrays and can retain the current subscription without running its initial ask. A view with no poll or subsequent notice stays empty until refreshed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variable-length effect dependencies disagree with the query identity check
- confidence: sure

## Closing a replaced untagged in-page panel also closes its successor
- where: packages/devtools/src/inPageTransport.ts:31 (createInPagePanelTransport)
- scenario: A protocol caller opens a shared in-page transport with a yo that omits the optional session, then a DevtoolsClient opens the same transport and receives its tagged greeting. When the first caller tears down with its untagged bye, the current session accepts it and the adapter closes the new connection. The successor still shows connected, but requests now have no page listener.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: a missing bye tag acts as a wildcard for an explicitly tagged session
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
