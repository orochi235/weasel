## Stopping the content bridge leaves the page session active
- where: apps/devtools-extension/src/content/bridge.ts:40 (createContentBridge)
- scenario: After the bridge forwards yo and the panel enables an overlay, a caller invokes the documented stop function. Stop removes the disconnect listener before disconnecting, and local disconnect would only notify the peer anyway. The page never receives bye and keeps its overlay. Stopping should tear down the page session as remote disconnect does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit teardown skips session cleanup
- confidence: sure

## Stopping a presence watch from its absent callback leaves polling alive
- where: apps/devtools-extension/src/hookPresence.ts:41 (watchHookPresence)
- scenario: A caller uses the returned stop function inside its report callback after the initial probe window reports false. The current timer has already fired, so stop cannot cancel a successor. On returning from the callback, the watcher starts another timer and calls probe once after disposal. The navigation callback has the same scheduling problem if the caller stops when it reports false.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rescheduling after a callback can invalidate the watch
- confidence: sure

## A canvas that mounts late in an already-connected iframe never appears
- where: apps/devtools-extension/src/background/relay.ts:158 (connectPage)
- scenario: The top document already has a canvas, so the panel opens while a loaded iframe is still fetching data for its first canvas. The iframe connects and receives the one replayed yo before its hook installs the window listener. After the canvas mounts, the iframe has a live port but no page session, so the panel misses its roots and changes until reopened.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/content/bridge.ts, packages/devtools/src/page/hook.ts
- size: design
- cause: one-shot handshake sent before the frame can receive it
- confidence: sure

## One incompatible iframe shuts down inspection of compatible canvases
- where: apps/devtools-extension/src/background/relay.ts:90 (fromPage)
- scenario: A page has a compatible top-frame hook and embeds an app built against a hook with a different devtools protocol. The iframe rejects the broadcast yo with a session-tagged error with a null request id. The relay forwards that error as if the whole tab refused the greeting, and the panel client ends its connection and clears its roots even when the top frame greets it successfully.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame handshake failure forwarded as a tab-wide failure
- confidence: sure

## Delayed greetings from a replaced panel can end its successor
- where: apps/devtools-extension/src/background/relay.ts:64 (fromPage)
- scenario: Open a second panel while the first panel's greeting is still reaching a slow iframe. After the second panel has greeted a faster frame and shows its roots, the slow iframe's queued sup for the first session arrives. The relay sends it to the second panel, whose client treats the foreign sup as a new takeover and enters its terminal error state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: stale relay-owned greetings are indistinguishable from external takeovers
- confidence: sure

## A frame can connect after the last panel closes and remain connected
- where: apps/devtools-extension/src/background/relay.ts:142 (connectPage)
- scenario: A loading content script receives true from HELLO, or receives an already-in-flight wake message, just as the panel closes. The new page port arrives after the panel disconnect handler cleared the tab. The relay recreates the tab with no panel and holds the port until the document unloads, keeping the page bridge active in a tab nobody inspects.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/background/wake.ts, apps/devtools-extension/src/content/start.ts
- size: design
- cause: delayed connection authorization outlives the panel
- confidence: sure

## A lost connection can leave the panel showing stale canvases indefinitely
- where: apps/devtools-extension/src/panel/portTransport.ts:71 (createPortTransport)
- scenario: A panel has received sup and displays the tab's canvases. The background disconnects, and the extension is reloaded or removed before the reconnect attempt. If runtime.connect throws, the transport marks itself closed and silently returns. Pending requests may fail, but the client already cancelled its handshake deadline after sup, so it still shows a connected panel with the old roots. A replacement port that opens but never receives sup likewise leaves the connected state stale.
- evidence: read
- severity: medium
- fix: packages/devtools/src/client.ts
- size: design
- cause: reconnect has no terminal connection notification or handshake deadline
- confidence: sure

## Closing a port transport strands its pending requests
- where: apps/devtools-extension/src/panel/portTransport.ts:129 (createPortTransport)
- scenario: A caller closes the transport while its connected client is waiting on a get-state request. Close clears the live port before disconnecting, so the disconnect handler cannot settle the request, and no reply can arrive. The client promise stays pending and the closed transport retains its request entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit close bypasses pending-request cleanup
- confidence: sure

## A replacement panel can inherit the old panel's open page session
- where: apps/devtools-extension/src/background/relay.ts:171 (connectPanel)
- scenario: A panel has enabled a page overlay when a second panel connects. The relay sends REPLACED, then installs the new port. The old panel disconnects in response, but its disconnect handler now ignores it. If the second panel is still checking for its first hook or never sends yo, the old session and its overlays stay on the page until the replacement port closes or eventually greets it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacing the port leaves the previous greeting and session active
- confidence: sure

## Files read

apps/devtools-extension/manifest.ts
apps/devtools-extension/scripts/build.ts
apps/devtools-extension/scripts/gen-icons.ts
apps/devtools-extension/scripts/safari.ts
apps/devtools-extension/scripts/zip.ts
apps/devtools-extension/src/background/badge.ts
apps/devtools-extension/src/background/frames.ts
apps/devtools-extension/src/background/main.ts
apps/devtools-extension/src/background/relay.ts
apps/devtools-extension/src/background/wake.ts
apps/devtools-extension/src/browserApi.ts
apps/devtools-extension/src/content/bridge.ts
apps/devtools-extension/src/content/main.ts
apps/devtools-extension/src/content/start.ts
apps/devtools-extension/src/devtools/main.ts
apps/devtools-extension/src/envelope.ts
apps/devtools-extension/src/hookPresence.ts
apps/devtools-extension/src/panel/PanelHost.tsx
apps/devtools-extension/src/panel/main.tsx
apps/devtools-extension/src/panel/panel.css
apps/devtools-extension/src/panel/panel.module.css
apps/devtools-extension/src/panel/portTransport.ts
apps/devtools-extension/src/popup/main.ts
apps/devtools-extension/src/popup/popup.css
apps/devtools-extension/src/popup/status.ts
apps/devtools-extension/src/tabWeasel.ts
apps/devtools-extension/src/testing/fakePorts.ts
apps/devtools-extension/vite.config.ts

<!-- done: 9 findings, files read: 28 -->
