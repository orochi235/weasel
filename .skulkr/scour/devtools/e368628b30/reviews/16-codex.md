## The panel promises history navigation but only displays history
- where: packages/devtools/src/DevtoolsPanel.tsx:23 (DevtoolsPanel)
- scenario: After making an edit, open History to step backward as the component documentation promises. HistoryView displays the records and undo availability but offers no undo, redo, or jump control. The panel should describe the history inspection it actually provides.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: documentation describes a steering capability absent from HistoryView
- confidence: sure

## The client discards extension-generated errors and canvas removals
- where: packages/devtools/src/client.ts:132 (createDevtoolsClient.receive)
- scenario: Open the browser extension on a tagged page and inspect a canvas in an iframe. Navigate or remove the iframe while a read is in flight. The relay emits untagged request errors and root removals, which the client ignores, leaving a departed canvas selectable and an unanswered read pending. Likewise, when a second extension panel replaces the first, portTransport emits an untagged terminal error and the first panel still reports itself connected even though its transport has closed. Locally generated notices need to reach the active client.
- evidence: read
- severity: medium
- fix: apps/devtools-extension/src/background/relay.ts, apps/devtools-extension/src/panel/portTransport.ts
- size: design
- cause: extension-generated messages omit the active session tag
- confidence: sure

## A late greeting revives a timed-out client without reopening it
- where: packages/devtools/src/client.ts:138 (createDevtoolsClient.receive)
- scenario: Open the extension while the inspected page's main thread is busy for over five seconds. The client enters error and rejects pending requests, but a delayed greeting for the same session then switches it back to connected. The documented terminal error should persist until the caller closes and opens the client.
- evidence: read
- severity: low
- fix:
- size: line
- cause: receive still handles greetings after a terminal error
- confidence: sure

## A greeting can reject a request made by a newly reopened connection
- where: packages/devtools/src/client.ts:141 (createDevtoolsClient.receive)
- scenario: A subscriber hears a greeting with no roots, closes the client, reopens it, then requests a previously known root while the second greeting is in flight. The first greeting resumes after the subscriber and rejects the fresh request against its own empty root list. Only requests pending in the connection that received the first greeting should be checked against that list.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending requests are filtered after publishing to reentrant subscribers
- confidence: sure

## An outgoing request can be answered by the panel session that replaced its sender
- where: packages/devtools/src/client.ts:181 (createDevtoolsClient.request)
- scenario: Two clients use the same asynchronous window transport. As the second client opens, the first submits an overlay change before it receives the replacement notification. The page processes the second greeting first, then applies the first client's untagged request to the second session. An old panel's request should have no effect on the replacement session.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/page/messageShape.ts, packages/devtools/src/page/session.ts
- size: design
- cause: session identity travels on greetings and replies but is absent from requests
- confidence: sure

## An untagged in-page panel can close the tagged panel that replaced it
- where: packages/devtools/src/inPageTransport.ts:29 (createInPagePanelTransport.send)
- scenario: An in-page inspector using the supported untagged greeting shares a transport with a DevtoolsPanel that opens afterward. When the first inspector unmounts and sends its untagged bye, the page session accepts it and the transport also clears its current connection. The replacement panel still displays its roots, but its next read gets no reply. Teardown for a replaced inspector should leave the newer session open.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: a missing session tag is treated as matching a tagged session on bye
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

<!-- done: 6 findings, files read: 18 -->
