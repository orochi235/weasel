## A restricted iframe can hide an accessible weasel canvas in Chromium
- where: apps/devtools-extension/src/tabWeasel.ts:53 (probeTab)
- scenario: Inspect a weasel page with an iframe Chromium bars the extension from scripting. Chromium can reject the entire all-frames injection, so the probe returns null and the DevTools tab and toolbar badge miss the hook in the accessible top frame.
- evidence: read
- severity: medium
- size: design
- cause: one injection failure becomes a negative answer for the entire tab
- confidence: likely

## A wake that outlives its panel can leave idle frame ports attached
- where: apps/devtools-extension/src/background/wake.ts:16 (wakeTab)
- scenario: Close DevTools while the initial content-script injection is pending. Panel disconnect clears the relay's frames, then the completed wake broadcasts a connect request. Content scripts connect with no panel and the relay retains those connections until the documents leave.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/background/relay.ts, apps/devtools-extension/src/content/start.ts
- size: function
- cause: wake completion and frame admission lack a current-panel check
- confidence: sure

## Explicit bridge teardown leaves the page session open
- where: apps/devtools-extension/src/content/bridge.ts:40 (createContentBridge)
- scenario: Call the documented stop function after a greeting and a steering request. It removes the local disconnect handler and disconnects without posting the tracked goodbye, leaving page overrides or subscriptions active. A remotely initiated disconnect takes the cleanup path.
- evidence: read
- severity: low
- size: function
- cause: explicit stop bypasses page-side session cleanup
- confidence: sure

## An incompatible iframe can terminate inspection of compatible canvases
- where: apps/devtools-extension/src/background/relay.ts:90 (fromPage)
- scenario: Inspect a top-level canvas and an iframe running an older protocol. The top frame can greet successfully, but the iframe's request-less protocol mismatch is forwarded as a fatal error for the whole client. The client drops the compatible roots and ignores further replies.
- evidence: read
- severity: medium
- size: design
- cause: frame-local handshake failure is forwarded as a tab-wide failure
- confidence: sure

## A previous panel session's delayed greeting can terminate the new panel session
- where: apps/devtools-extension/src/background/relay.ts:63 (fromPage)
- scenario: Navigate and remount the panel while a subframe's old greeting is queued. If another frame answers the new greeting first, the old greeting is then forwarded to the already connected client as a foreign sup. The client treats it as replacement and enters terminal error even though the subframe can still accept the new greeting.
- evidence: read
- severity: medium
- size: function
- cause: retired sessions and competing live sessions share the same forwarding path
- confidence: likely

## Closing a panel transport can leave an outstanding request unresolved
- where: apps/devtools-extension/src/panel/portTransport.ts:129 (createPortTransport.close)
- scenario: Close the transport after its client has sent a request and before the reply arrives. Local disconnect bypasses the disconnect listener's rejection path, so the request remains pending and its mapping stays in the closed transport.
- evidence: read
- severity: low
- size: function
- cause: explicit close skips pending-request settlement
- confidence: sure

## Removing the only weasel iframe leaves the panel in its connected view
- where: apps/devtools-extension/src/hookPresence.ts:39 (watchHookPresence)
- scenario: Open the panel on a plain top-level page containing one iframe with a hook, then remove the iframe through normal app rendering. The top-level page does not navigate. The relay removes the frame's roots, but presence remains true indefinitely and PanelHost keeps rendering the inspector instead of its absent-page view.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/panel/PanelHost.tsx
- size: design
- cause: positive presence stops probing until a top-level navigation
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

<!-- done: 7 findings, files read: 28 -->
