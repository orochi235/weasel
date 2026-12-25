## A legacy iframe's roots stop updating after a tagged frame answers
- where: apps/devtools-extension/src/background/relay.ts:91 (fromPage)
- scenario: Inspect a page with a current hook in the main frame and a same-protocol hook from before session tagging in an iframe. The iframe's initial roots appear because the relay tags its synthesized root-added messages. Subsequent iframe changes, removals and request replies reach the client untagged and are ignored once the client has seen tagged traffic. A read of the listed iframe root can remain pending after its reply arrives.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/panel/portTransport.ts
- size: design
- cause: session tagging is negotiated across the tab despite frame-local capability
- confidence: sure

## An incompatible iframe ends inspection of compatible frames
- where: apps/devtools-extension/src/background/relay.ts:91 (fromPage)
- scenario: Inspect a tab with a current main-frame hook and an embedded demo speaking a different devtools protocol. The iframe answers the broadcast greeting with a protocol mismatch error with no request ID. Forwarding it to the shared client ends the entire connection and clears the usable main-frame roots, even when the main frame has already greeted.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame handshake failures are forwarded as tab-wide failures
- confidence: sure

## A delayed greeting from a replaced extension panel can end its successor
- where: apps/devtools-extension/src/background/relay.ts:63 (fromPage)
- scenario: Replace a panel while one of its frame greetings is still in flight. The new panel's session can receive its own greeting from a fast frame before a slow iframe delivers the previous panel's greeting. The relay forwards that old greeting and the connected client treats it as a fresh takeover, clearing the new panel's roots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: superseded relay sessions are indistinguishable from external takeovers
- confidence: sure

## Closing a transport leaves outstanding reads pending
- where: apps/devtools-extension/src/panel/portTransport.ts:129 (close)
- scenario: Close a transport with a read awaiting a frame's response. The transport nulls the port before disconnecting and never calls answerAll. The client receives no terminal reply for the read and the closed transport retains its request record, unlike a remote disconnect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit close skips pending-request teardown
- confidence: sure

## Stopping the content bridge explicitly leaves the page session open
- where: apps/devtools-extension/src/content/bridge.ts:40 (createContentBridge)
- scenario: Call the returned stop after forwarding a greeting and an overlay request. It removes the disconnect handler and hangs up without posting bye. The page keeps the session and overlay, which are cleared when the remote port instead hangs up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local and remote stops take different cleanup paths
- confidence: sure

## A refused iframe injection hides a hook in the accessible main frame
- where: apps/devtools-extension/src/tabWeasel.ts:53 (probeTab)
- scenario: In Chrome, grant the extension access to a site running weasel and open a page there that embeds a cross-origin iframe the extension cannot access. Chrome rejects the all-frames injection when it lacks permission for a target frame. The catch returns null for the entire tab, so the badge and popup report absence and the DevTools entry never creates its panel despite having access to the main-frame hook.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a single all-frames injection treats partial access as total failure
- confidence: likely

## A popup can display the previous page's probe result after navigation
- where: apps/devtools-extension/src/tabWeasel.ts:71 (refreshBadge)
- scenario: Open the toolbar popup while the inspected tab is navigating. A probe that read the outgoing page can finish after the loading event invalidates it. The badge correctly ignores the result, but the background sends that stale result to the popup, which renders the old version and canvas count without checking again.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/background/badge.ts, apps/devtools-extension/src/background/main.ts, apps/devtools-extension/src/popup/main.ts
- size: design
- cause: probe invalidation guards the badge write but leaves the returned value current-looking
- confidence: sure

## Stopping from an absence callback still schedules another poll
- where: apps/devtools-extension/src/hookPresence.ts:41 (watchHookPresence)
- scenario: A caller stops watching when the first absent report arrives. Its stop cancels the already fired timeout, then the promise continuation schedules another poll and calls probe again after the stop. The eventual response is discarded, but the probe still runs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generation is checked before the callback but not after it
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

<!-- done: 8 findings, files read: 28 -->
