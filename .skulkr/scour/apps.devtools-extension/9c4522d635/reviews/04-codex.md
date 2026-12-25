## One incompatible iframe can shut down inspection of compatible frames
- where: apps/devtools-extension/src/background/relay.ts:93 (fromPage)
- scenario: Inspect a page whose main canvas uses the panel's protocol and whose embedded app uses a kit that replies to the same yo with a session-tagged protocol-mismatch error. The relay forwards the iframe's requestId-null error to the tab-wide client, which clears every root and ignores subsequent messages. Compatible frames should stay inspectable.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/panel/portTransport.ts
- size: design
- cause: frame handshake failures forwarded as tab-wide terminal errors
- confidence: sure

## A denied iframe can hide weasel in an accessible Chrome frame
- where: apps/devtools-extension/src/tabWeasel.ts:53 (probeTab)
- scenario: An inspectable Chrome page has a weasel canvas and embeds a frame where script injection is denied. Chrome can reject the entire all-frames injection. The probe reports no hook, so the toolbar and devtools page miss the accessible canvas too.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/browserApi.ts, apps/devtools-extension/manifest.ts
- size: design
- cause: all-frame injection failure treated as tab-wide absence
- confidence: likely

## Waking an already loaded tab can skip every accessible frame
- where: apps/devtools-extension/src/background/wake.ts:12 (wakeTab)
- scenario: Open DevTools after loading the extension on an existing Chrome tab with an accessible canvas and an iframe where injection is denied. If Chrome rejects the all-frames injection, the subsequent broadcast finds no content script on the already loaded canvas page. Waking should reach frames where the extension can run.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/browserApi.ts, apps/devtools-extension/manifest.ts
- size: design
- cause: no per-frame recovery on all-frames injection failure
- confidence: likely

## Closing a content bridge explicitly leaves its page session active
- where: apps/devtools-extension/src/content/bridge.ts:40 (createContentBridge)
- scenario: Call the documented stop function after a yo with an active inspector overlay. It removes the bridge before disconnecting, and local disconnect does not fire lost. The hook never gets its bye and keeps the overlay until another session changes it.
- evidence: read
- severity: low
- size: function
- cause: explicit and remote teardown use different session cleanup
- confidence: sure

## Closing a transport leaves in-flight requests unresolved
- where: apps/devtools-extension/src/panel/portTransport.ts:129 (createPortTransport)
- scenario: Call the transport's documented close while a client request awaits a frame reply. The disconnect handler is bypassed and outstanding requests are retained without emitting errors. The client's already-connected request has no timeout and stays pending.
- evidence: read
- severity: low
- size: function
- cause: explicit close bypasses request settlement
- confidence: sure

## A popup probe can display the page that just navigated away
- where: apps/devtools-extension/src/tabWeasel.ts:71 (refreshBadge)
- scenario: Open the popup on a weasel tab while the page navigates away. The loading handler invalidates the probe, but refreshBadge still sends its old positive result to the popup, which renders that result once and keeps showing it for the new page.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/popup/main.ts, apps/devtools-extension/src/background/badge.ts
- size: function
- cause: freshness check guards badge writes only
- confidence: likely

## An old bridge's goodbye can close the page session after reconnect
- where: apps/devtools-extension/src/panel/portTransport.ts:56 (createPortTransport)
- scenario: The background goes away and the panel reconnects while an iframe's old content port is also being torn down. The transport replays the same session token. If the old bridge's queued bye is delivered after the new bridge's yo, the hook accepts the bye as belonging to the new connection. The panel can still show the roots from the new sup while requests go unanswered.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/content/bridge.ts
- size: design
- cause: reconnect reuses the session token named by delayed teardown
- confidence: likely

## The panel's version label depends on which iframe replies first
- where: apps/devtools-extension/src/background/relay.ts:71 (fromPage)
- scenario: A top page and an iframe run distinct kit versions that share a protocol. The panel keeps the kitVersion from whichever frame answers first and converts later handshakes to root deltas without version information. If that first frame is removed, the label still advertises its version while only another version's roots remain.
- evidence: read
- severity: low
- fix: packages/devtools/src/client.ts, packages/devtools/src/page/protocol.ts
- size: design
- cause: first frame's metadata used as tab-wide metadata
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
