## A connecting client can send a request through the previous panel's session
- where: packages/devtools/src/client.ts:153 (createDevtoolsClient)
- scenario: With panel A connected over a shared in-page transport, a subscriber on panel B requests get-state when B publishes connecting. B sends the request before its yo, A's session handles it, and B ignores the reply tagged for A. The promise stays pending even after B connects if the root is still present.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: requests are sent before handshake completion
- confidence: sure

## Closing from a connecting notification throws and still sends the handshake
- where: packages/devtools/src/client.ts:171 (createDevtoolsClient)
- scenario: A subscriber calls close when open publishes connecting, for example when a host tears the panel down while opening it. Close unsubscribes and nulls off, but open continues and sends yo anyway. With the in-page transport that opens an orphan page session. If the transport throws on that yo, open calls the now-null off in the catch block and throws again.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: open continues after synchronous teardown
- confidence: sure

## A failed handshake leaves requests pending through close
- where: packages/devtools/src/client.ts:174 (createDevtoolsClient)
- scenario: A connecting subscriber sends a request through a transport that accepts requests but throws on yo. The catch clears the subscription and publishes error without settling the request. Close then returns immediately because off is null, leaving the promise pending and state in error.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: handshake failure bypasses pending request cleanup
- confidence: sure

## An explicitly absent in-page hook leaves the panel connecting forever
- where: packages/devtools/src/inPageTransport.ts:18 (createInPagePanelTransport)
- scenario: Pass null when there is no page hook, as can happen when creating the transport outside a browser. The returned transport accepts yo and all requests through an emitter with no page listener. The client stays connecting indefinitely instead of reporting the unavailable connection.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: missing hook silently discards sends
- confidence: sure

## Closing one in-page panel clears overlays still held by another
- where: packages/devtools/src/inPageTransport.ts:20 (createInPagePanelTransport)
- scenario: Mount two panels that each create their own in-page transport for the same hook. Enable fps in A, enable fps in B, then unmount A. Both opens registered independent sessions against the same root with one override slot. Closing A writes null to that slot while B remains connected and still holds its fps override.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/hook.ts
- size: design
- cause: independent sessions mutate a shared override slot
- confidence: sure

## Server-rendering the panel throws before it can show its closed state
- where: packages/devtools/src/hooks.ts:15 (useDevtoolsClient)
- scenario: Render a page containing DevtoolsPanel on the server with a transport whose connection is deferred to effects. React's server renderer requires a getServerSnapshot argument to useSyncExternalStore and throws because this call omits it.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: missing server snapshot
- confidence: sure

## A failed lazy devtools chunk load becomes an unhandled rejection
- where: packages/devtools/src/mount.tsx:30 (lazyDevtools.attach)
- scenario: An app serves a new deployment while a tab is still running the previous bundle. Opening its first canvas with lazyDevtools can request an old chunk the deployment has removed. The import rejects while the canvas is live, the rejection handler throws into a discarded promise, and there is no attachment or handled failure.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: rejected dynamic import rethrown into discarded promise
- confidence: sure

## Reopening from a closed notification can reject requests on the new connection
- where: packages/devtools/src/client.ts:190 (createDevtoolsClient)
- scenario: On an asynchronous transport, a subscriber reopens when it hears closed and sends a request when the transport immediately delivers its cached handshake to the new session. If the request's reply is asynchronous, the original close resumes and rejects the new request along with those from the old session.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pending cleanup runs after the closed notification
- confidence: likely

## Transport errors thrown as null leave the client stuck connecting
- where: packages/devtools/src/client.ts:178 (createDevtoolsClient)
- scenario: A transport forwards a failure reason such as null from an adapter by throwing it during yo. The catch unsubscribes, then reading null.message throws a TypeError before the client can enter error. A thrown string similarly produces an undefined error message.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: unchecked cast of a thrown value
- confidence: sure

## A narrow panel hides the cause of a connection failure
- where: packages/devtools/src/DevtoolsPanel.module.css:44 (status)
- scenario: In a narrow dock, a handshake fails with a message that includes the reason and both protocol versions. The only copy is the single-line status flex item beside the canvas picker. It clips to an ellipsis with no way for a sighted user to see the remaining text, while the body only says Not connected.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.tsx
- size: line
- cause: connection error only displayed in clipped status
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

<!-- done: 10 findings, files read: 18 -->
