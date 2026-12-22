## A root removal can reject a request from a freshly reopened connection
- where: packages/devtools/src/client.ts:148 (receive)
- scenario: A state subscriber sees the selected canvas disappear, closes the client and opens it on a transport that answers asynchronously. The subscriber requests the same canvas ID on the new connection while it is connecting. The old root-removed handler resumes and rejects the new request as gone. The new connection's reply should settle that request.
- evidence: read
- severity: low
- size: function
- cause: pending requests filtered after notifying reentrant subscribers
- confidence: sure

## The extension panel ignores canvases added or removed by frame lifecycle events
- where: packages/devtools/src/client.ts:132 (receive)
- scenario: Open the browser extension panel on a page with a Weasel canvas, then load an iframe with a second canvas or remove an already listed iframe. The first tagged greeting makes the client discard the synthetic untagged root-added and root-removed messages from the extension relay. The picker should add the new canvas and drop the departed one.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/background/relay.ts
- size: function
- cause: relay-generated root updates omit the active session tag
- confidence: sure

## The extension panel leaves interrupted requests pending on a port restart
- where: packages/devtools/src/client.ts:132 (receive)
- scenario: After the extension panel receives its tagged greeting, its background port drops while a query is in flight. The port transport reports the restart as an untagged request error, which the client drops. A fresh greeting containing the same root leaves the old promise pending forever, so a coalesced view query keeps waiting and cannot refresh. The interrupted query should reject so the view can read again. The same filter also discards the port transport's untagged terminal replacement error, leaving a replaced panel looking connected.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/panel/portTransport.ts
- size: function
- cause: transport-generated errors omit the active session tag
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

<!-- done: 3 findings, files read: 18 -->
