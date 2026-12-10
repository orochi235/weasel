## A connection-state subscriber can close a client before its handshake and leave the page session open
- where: packages/devtools/src/client.ts:171 (createDevtoolsClient.open)
- scenario: Subscribe before opening and call close when the client reports connecting, as when the owner cancels the connection. The subscriber removes the listener and sends bye before yo. Once it returns, open still sends yo, creating a page session with no listening client. A later close returns immediately, so the page session keeps its root subscriptions. The canceled open should leave both ends closed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handshake proceeds after synchronous state notification invalidates the open
- confidence: sure

## A failed handshake can strand requests and leave the client stuck in error after close
- where: packages/devtools/src/client.ts:174 (createDevtoolsClient.open)
- scenario: A custom transport queues outbound requests, and a subscriber requests a known root on the connecting notification. If sending yo throws, open removes the listener and publishes error while leaving the request pending. Calling close then returns at the missing-listener guard, leaving the promise pending and the status at error. The failed open should settle the request, and close should move the client to closed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure clears the listener without settling requests, and close equates listener presence with client state
- confidence: sure

## A request sent from the connecting notification can lose its reply at the extension port
- where: packages/devtools/src/client.ts:152 (createDevtoolsClient.request)
- scenario: Subscribe before opening a client over the extension panel transport and request a known root when the client reports connecting. The request is sent before yo. The extension transport clears its request ID map when yo is sent, so it ignores the earlier request's asynchronous reply, including a refusal. A later sup listing the root leaves the client's promise pending. The request should wait for the handshake or reject promptly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: request treats connecting as ready to send
- confidence: sure

## Closing a connection can reject requests issued by its replacement
- where: packages/devtools/src/client.ts:190 (createDevtoolsClient.close)
- scenario: A state subscriber reacts to closed by reopening, and asks for state when the new connection's greeting arrives synchronously. If the transport delivers the new request's reply asynchronously, the request is still pending when the original close resumes and rejects it with "the devtools connection is closed." The original close should settle only requests from the connection it closed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closing drains the shared pending map after publishing the closed state
- confidence: sure

## A connection-wide error leaves stale canvases and controls on screen
- where: packages/devtools/src/client.ts:136 (createDevtoolsClient.receive)
- scenario: After a panel lists a canvas, the page sends an error with requestId null, as when a window session closes with a reason. The client stops accepting requests but retains the last canvases and kit version, so DevtoolsPanel still renders canvas tabs and steering controls. Once the connection is unusable, the client should clear its connection metadata as it does for a replacement greeting.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fatal error changes status without clearing connected state
- confidence: sure

## An incompatible greeting displaces the working in-page panel
- where: packages/devtools/src/inPageTransport.ts:18 (createInPagePanelTransport)
- scenario: A working panel shares the transport with a consumer that sends a yo with an older protocol. The transport closes the working session before the page validates the greeting. The incompatible consumer gets a refusal, but the original panel still shows connected because it receives neither a replacement greeting nor a session error. Its subsequent requests cannot be served. An incompatible greeting should preserve the working session, as on the window transport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transport replaces the session before checking protocol compatibility
- confidence: sure

## Closing one in-page panel can clear another panel's active overlays
- where: packages/devtools/src/inPageTransport.ts:19 (createInPagePanelTransport)
- scenario: Two panel instances each create their own in-page transport over the same hook, and both enable an overlay on the same canvas. Both page sessions retain their overrides, but the canvas holds one override value. Closing the first panel calls setOverride(null), clearing the second panel's overlay while it is still connected. The active panel's override should survive teardown of the other panel.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts
- size: design
- cause: per-session ownership over a shared single override slot
- confidence: sure

## A narrow panel visually hides the reason the connection failed
- where: packages/devtools/src/DevtoolsPanel.module.css:39 (.status)
- scenario: Open the panel in a narrow sidebar and receive a protocol mismatch or session replacement message. The canvas picker shares the row, and the status is clipped to one ellipsized line. There is no expansion, tooltip, or alternate visible rendering, so a sighted user cannot read the full failure reason from the panel. The full error should be available within the narrow layout.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.tsx
- size: function
- cause: connection details are rendered only in a clipped status label
- confidence: sure

## A failed lazy import becomes an unhandled promise rejection
- where: packages/devtools/src/mount.tsx:24 (lazyDevtools.attach)
- scenario: A mounted canvas requests the lazy hook chunk after a dev server refresh invalidates the chunk URL. The import rejects, its handler throws into a discarded promise, and the canvas stays unregistered while the browser emits unhandledrejection. The lazy attach should handle and surface the failure without leaving an unhandled rejection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: detached promise chain rethrows the load error
- confidence: sure

## A page with no devtools hook leaves the panel connecting indefinitely
- where: packages/devtools/src/client.ts:167 (createDevtoolsClient.open)
- scenario: Connect through the window transport to a page that has no devtools contribution, or through an in-page transport explicitly given a null hook. Sending yo succeeds without a recipient, no sup arrives, and the client stays connecting until manually closed. The panel should eventually report that it could not connect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handshake has no completion path when the peer is absent
- confidence: sure

## Rendering DevtoolsPanel on the server throws before effects can open its connection
- where: packages/devtools/src/hooks.ts:15 (useDevtoolsClient)
- scenario: A React app renders a page containing DevtoolsPanel on the server with an in-page transport. Hook installation safely returns null without a window, but React's useSyncExternalStore call throws because it has no getServerSnapshot. The panel can render its initial closed state on the server and open after hydration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: external store omits its server snapshot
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

<!-- done: 11 findings, files read: 18 -->
