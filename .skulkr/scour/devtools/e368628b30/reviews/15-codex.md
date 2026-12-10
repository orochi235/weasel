## A failed handshake leaves close unable to close the client
- where: packages/devtools/src/client.ts:182 (createDevtoolsClient.close)
- scenario: A disconnected transport throws while sending the initial yo. The caller then calls close to shut down the client. The handshake catch has already cleared the subscription, so close returns immediately and state() still reports error instead of closed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscription presence doubles as lifecycle state
- confidence: sure

## Closing from a connecting-state subscriber still opens a page session
- where: packages/devtools/src/client.ts:171 (createDevtoolsClient.open)
- scenario: A client subscriber closes the client when it first sees connecting, for example when cancelling an obsolete connection. The callback sends bye and detaches before open has sent yo. On return from the callback, open sends yo anyway. With the synchronous in-page transport the page now has a greeted session following canvas changes, but the client is closed and another close does nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handshake continues after synchronous cancellation
- confidence: sure

## Terminal connection errors leave stale canvases available
- where: packages/devtools/src/client.ts:136 (createDevtoolsClient.receive)
- scenario: The extension transport reports a request-independent error when a second panel replaces the first. The first client refuses all requests but keeps its roots and kit version, so its panel still offers the old canvas picker and keeps the selected tab mounted. The in-page replacement path clears those roots and unmounts the tab for the same loss of connection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: divergent terminal-error state updates
- confidence: sure

## An unresponsive handshake leaves requests pending indefinitely
- where: packages/devtools/src/client.ts:154 (createDevtoolsClient.request)
- scenario: Connect a window transport on a page without an installed hook, then ask for a known root from a previous connection. postMessage succeeds but nothing answers yo or the read, and the read remains in pending until the caller closes the client. Further reads accumulate in the map. A request issued before a connection is ready needs to reject or wait for a handshake that can fail.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: requests admitted without an established session
- confidence: sure

## Independent in-page panels clear each other's overlays on close
- where: packages/devtools/src/inPageTransport.ts:20 (createInPagePanelTransport.send)
- scenario: Mount two panels on the same hook using two calls to createInPagePanelTransport. Both report connected. The first highlights a node and the second enables bounds on the same canvas. When the first closes, its session clears the canvas's single debug override, taking the second panel's bounds with it while the second is still connected.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/hook.ts, packages/devtools/src/page/session.ts
- size: design
- cause: connection ownership per transport but override ownership per canvas
- confidence: sure

## The protocol entry loads core at runtime
- where: packages/devtools/src/protocol.ts:10 (protocol barrel)
- scenario: Import isPanelMessage from the documented standalone protocol entry in an extension worker. Its validator imports DEBUG_FEATURES from the root of @weasel-js/core at runtime. The library build externalizes core, so protocol consumers must resolve and load the core module graph despite the entry's explicit no-core contract.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/messageShape.ts
- size: design
- cause: runtime overlay validation depends on the core barrel
- confidence: sure

## Lazy devtools load failures reject without a handler
- where: packages/devtools/src/mount.tsx:24 (lazyDevtools.attach)
- scenario: A development canvas stays mounted while the lazy hook chunk fails to load, such as after a deployment invalidates the chunk URL. The failure callback throws into the ignored promise returned by then, producing an unhandled rejection and leaving the canvas unregistered with no surfaced attach result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rethrow from a detached promise chain
- confidence: sure

## The panel truncates the only copy of a connection error
- where: packages/devtools/src/DevtoolsPanel.module.css:39 (.status)
- scenario: A user opens the panel in the 225px sidebar layout and gets a protocol mismatch or panel-replacement error. The status line shares the width with the canvas picker, clips its message to one line, and has no way to expose the full text. The empty body only says “Not connected”, leaving the user without the details needed to tell why.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.tsx
- size: function
- cause: connection diagnostic rendered only in an ellipsized status line
- confidence: sure

## The WebGL test stub gives separate canvases the same device and loss target
- where: packages/devtools/src/testing/mountCanvas.tsx:17 (stubWebGL)
- scenario: Mount two canvases to test inspecting them separately. Both get the same recording WebGL2 context, so openWebGL reuses the same device and listens for loss on the same gl.canvas event target. Simulating loss on one mocked context reaches both renderers, whereas two real canvases have independent contexts and loss events.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a single recorder backs every canvas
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

<!-- done: 9 findings, files read: 18 -->
