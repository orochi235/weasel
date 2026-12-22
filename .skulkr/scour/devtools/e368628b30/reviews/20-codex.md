## A replaced panel can have an in-flight command executed by the new session
- where: packages/devtools/src/client.ts:181 (request)
- scenario: Two panels share an asynchronous transport as documented for the client. The second panel's yo reaches the page, then a Select from the first panel arrives before it hears the replacement sup. Requests carry no session, so the page applies the selection to the new session's canvas and tags the reply for the new panel. The first panel's selection should be discarded once its session ends.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/page/session.ts, packages/devtools/src/page/messageShape.ts
- size: design
- cause: session identity missing from requests
- confidence: sure

## An expired handshake can reconnect on a late reply
- where: packages/devtools/src/client.ts:121 (end)
- scenario: A slow extension handshake crosses the five-second timeout. The client publishes an error, then the matching sup arrives and changes it to connected without close or open. The documented terminal error should persist until explicit reconnect.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: terminal error leaves receive active
- confidence: sure

## The client drops the extension relay's own root and error messages
- where: packages/devtools/src/client.ts:132 (receive)
- scenario: The extension relay forwards a tagged sup from the top frame. An iframe then greets the relay, which synthesizes an untagged root-added for its canvas. The client ignores it, so the canvas never appears in the picker. The same branch discards the relay's untagged root-removed and request errors, leaving stale roots or pending requests after a frame goes.
- evidence: read
- severity: high
- fix: apps/devtools-extension/src/background/relay.ts, apps/devtools-extension/src/panel/portTransport.ts
- size: design
- cause: relay messages bypass session tagging
- confidence: sure

## The connection error is cut off in a short panel
- where: packages/devtools/src/DevtoolsPanel.module.css:9 (.panel)
- scenario: A devtools panel docked in a short container fails to connect. The toolbar and empty-state padding can fill the available height before the error paragraph fits. The outer panel clips the paragraph and provides no scrollable error body, so the user cannot read the connection failure.
- evidence: read
- severity: low
- fix: packages/devtools/src/DevtoolsPanel.tsx
- size: function
- cause: clipped overflow around unscrollable error content
- confidence: sure

## An old greeting can reject a new session's request
- where: packages/devtools/src/client.ts:141 (receive)
- scenario: On an asynchronous transport a state subscriber sees a greeting with no canvases, closes and reopens the client, and requests state for a known canvas on the replacement page while connecting. After the subscriber returns, the old greeting checks the new pending request against the old empty root list and rejects it as gone, even if the replacement page has that canvas and answers the request.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending requests filtered after synchronous state notification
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
