## A restricted iframe can hide weasel in the top frame on Chromium
- where: apps/devtools-extension/src/tabWeasel.ts:53 (probeTab)
- scenario: Inspect a Chromium tab with a weasel canvas in its ordinary HTTPS top document and a child frame the extension lacks permission to script. Chromium can reject the entire all-frames injection, so the catch reports no weasel, suppressing the DevTools tab and clearing the badge despite the accessible canvas.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/manifest.ts, apps/devtools-extension/src/browserApi.ts
- size: design
- cause: one injection gates every frame's result
- confidence: likely

## A restricted iframe can prevent retroactive attachment to the top frame
- where: apps/devtools-extension/src/background/wake.ts:13 (wakeTab)
- scenario: Enable the extension in Chromium with a suitable tab already open and a child frame the extension cannot script. Even if presence detection or a previously created panel opens the panel, the all-frames injection can reject without installing content.js in the top frame. Broadcasting connect afterward cannot reach a script that was never installed.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/manifest.ts, apps/devtools-extension/src/browserApi.ts
- size: design
- cause: no injection fallback for accessible frames
- confidence: likely

## One incompatible iframe ends inspection of the entire tab
- where: apps/devtools-extension/src/background/relay.ts:91 (fromPage)
- scenario: Inspect a page with a current weasel canvas and an embedded app using an older protocol that replies to the tagged greeting with a protocol-mismatch error. The relay forwards its requestId-null error directly, so the client ends the whole session and clears the current canvas too. The incompatible frame should fail independently.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/background/relay.ts
- size: function
- cause: frame-level failure forwarded as tab-level failure
- confidence: sure

## A tagged frame can make otherwise compatible untagged frames unusable
- where: apps/devtools-extension/src/background/relay.ts:91 (fromPage)
- scenario: Inspect a tab whose top frame sends session tags and whose embedded canvas uses the compatible untagged protocol supported by the client. After the tagged greeting, the client rejects raw untagged messages. The iframe's roots may appear via the relay's tagged synthetic announcements, but the iframe's untagged results and subsequent root events are ignored, leaving requests pending and roots stale.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/background/relay.ts
- size: design
- cause: per-frame tagging capability treated as tab-wide
- confidence: sure

## The first frame to answer after reconnect can temporarily switch the inspected canvas
- where: apps/devtools-extension/src/background/relay.ts:74 (fromPage)
- scenario: With a subframe canvas selected, let the MV3 worker restart while both frame documents remain live. If the top frame answers first, its sup briefly omits the live subframe. DevtoolsPanel falls back to the first root and inspects the top canvas until the subframe is announced and the selected root returns.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/background/relay.ts, apps/devtools-extension/src/panel/portTransport.ts
- size: design
- cause: partial frame inventory published as a full replacement
- confidence: likely

## Closing a port transport leaves requests pending
- where: apps/devtools-extension/src/panel/portTransport.ts:129 (createPortTransport.close)
- scenario: Create a client over this transport, issue a read, and close the transport before the reply. The explicit close nulls the port before disconnecting and never calls answerAll. The outstanding request stays in both maps and its promise stays pending until the client is separately closed.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/panel/portTransport.ts
- size: line
- cause: explicit close bypasses outstanding request cleanup
- confidence: sure

## Stopping a content bridge explicitly leaves its page session active
- where: apps/devtools-extension/src/content/bridge.ts:40 (createContentBridge)
- scenario: Call the returned stop after the panel has enabled a canvas overlay. It removes the disconnect listener before disconnecting and never sends the local bye. The background's reply cannot reach the stopped bridge, so the page can retain the overlay and trace subscriptions after the stop.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/content/bridge.ts
- size: function
- cause: explicit stop bypasses page teardown
- confidence: sure

## An absent-hook callback can stop the watcher and still leave one timer behind
- where: apps/devtools-extension/src/hookPresence.ts:41 (watchHookPresence)
- scenario: Start watching a page with no hook, give it a finite final retry delay, and stop the watcher from its first false report. After the stop returns, the old callback schedules one more probe. The generation guard runs after that probe, so stopping still leaves a live timer and a later browser message.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/hookPresence.ts
- size: line
- cause: retry scheduled after a callback invalidates its generation
- confidence: sure

## A failed content-script connection is reported as successful
- where: apps/devtools-extension/src/content/start.ts:14 (startContentScript)
- scenario: A wake message arrives just as the extension context is invalidated. The script acknowledges the wake before runtime.connect throws. It has no port even though it responded true and set connected. If the attempt came from the hello continuation, the throw becomes an unhandled rejection.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/content/start.ts
- size: function
- cause: connection recorded before the runtime call succeeds
- confidence: likely

## The fake port hides writes to disconnected browser ports
- where: apps/devtools-extension/src/testing/fakePorts.ts:39 (portPair)
- scenario: A peer disconnects just before an in-flight send. The fake drops the send silently, while a Chromium port can throw when used after disconnection. A test of relay or transport teardown using this fake can pass even when the production send throws.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/testing/fakePorts.ts
- size: line
- cause: disconnected-port behavior differs from Chromium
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
<!-- done: 10 findings, files read: 28 -->
