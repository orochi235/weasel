## A queued request can run under the replacement client's session
- where: packages/devtools/src/client.ts:181 (createDevtoolsClient.request)
- scenario: On the window transport, open a second client while the first is connected, then have the first issue select in the same JavaScript turn. The page processes the second yo before the untagged select and runs the selection in the new session. The first client rejects on replacement even though its selection takes effect.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/page/protocol.ts, packages/devtools/src/page/messageShape.ts
- size: design
- cause: session filtering applies to replies and bye but not ordinary requests
- confidence: sure

## Root removal can reject requests issued after a subscriber reconnects
- where: packages/devtools/src/client.ts:146 (createDevtoolsClient.receive)
- scenario: On root-removed, a state subscriber closes and reopens the same client, and requests the canvas again on a new connection that already lists the same root ID. With an asynchronous reply, the old removal handler resumes and rejects the new request. The old sup handler can similarly reject new requests for roots absent from its own snapshot.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: pending requests filtered after synchronous state notification
- confidence: sure

## History entry toggles also affect already queued reads
- where: packages/devtools/src/history.ts:23 (followHistory)
- scenario: Call read(), then setHistoryEntries(true), then read() again in the same turn. Both reads request entries because the flag is consulted in the queued promise callback. The first was issued before the toggle, which is documented to apply from the next read.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: option read at dispatch instead of at call time
- confidence: sure

## A late handshake can revive a connection after it timed out
- where: packages/devtools/src/client.ts:129 (createDevtoolsClient.receive)
- scenario: An extension transport takes longer than five seconds to deliver sup. The client reports a terminal error and rejects pending reads. When the delayed sup arrives, the same client silently changes to connected and accepts requests again, although the documented error requires close and open. Root notices delivered during the error can also repopulate its canvas picker.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: terminal error leaves the receive path active
- confidence: sure

## Enabling coordinate records changes trace reads already queued
- where: packages/devtools/src/trace.ts:32 (followTrace)
- scenario: Call read() with coords off, then setCoords(true) and read() again before the first promise callback runs. The first read requests and consumes the retained coordinate records, so the first read issued after enabling them starts after those records instead of at the oldest retained record.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: queued reads choose the coordinate run at dispatch time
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
