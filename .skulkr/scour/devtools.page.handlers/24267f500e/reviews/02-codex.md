## A late inspection leaves coordinate recording on the placeholder
- where: packages/devtools/src/page/attach.ts:108 (canvasRoot)
- scenario: A production panel follows a canvas before its inspection dep publishes. The coordinate watch and subscription bind to NO_COORDS. Publishing inspection syncs dispatch trace and history only, so subsequent coordinate conversions are not recorded or announced until a panel reads the coordinate ring and moves the watch.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: coordinate follower omitted from inspection replacement callback
- confidence: sure

## Closing during transport subscription leaves its listener attached
- where: packages/devtools/src/page/hook.ts:70 (createDevtoolsHook.connect)
- scenario: An embedder supplies a PageTransport that drains its queued messages when onMessage subscribes, including the panel's bye. Closing invokes the cleanup before onMessage returns its unsubscribe. The returned unsubscribe is then stored in the already closed connection and subsequent closes leave it attached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup can run before unsubscribe assignment
- confidence: sure

## A typed optional overlay value is rejected on the wire
- where: packages/devtools/src/page/messageShape.ts:17 (isOverlays)
- scenario: A typed client builds `{ bounds: props.showBounds }` from an optional boolean prop. With the prop omitted, the declared DevtoolsOverlays type accepts the object and structured clone preserves its undefined value, but the page rejects the request. Omitting the property entirely succeeds.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/page/session.ts
- size: design
- cause: optional wire properties and runtime validation disagree on explicit undefined
- confidence: sure

## Repeated window greetings clear the same panel's overlays
- where: packages/devtools/src/page/hook.ts:94 (serveWindow)
- scenario: A panel enables bounds or holds a highlight, then the extension relay repeats that panel's yo when its frame wakes, as described in serveWindow. The same-session check suppresses the replacement error but still closes the live session, dropping its overrides. The newly greeted session has no override, so the visualization disappears.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: repeated handshake uses replacement teardown
- confidence: sure

## The History tab keeps the previous scene's steps after a scene swap
- where: packages/devtools/src/page/attach.ts:63 (canvasRoot.followHistory)
- scenario: With History open on a canvas, make an edit, then replace the canvas's scene with a fresh one. The history ring changes and triggers a read with the existing cursor. The reply contains the fresh stack position and no steps, so HistoryView keeps the old scene's rows and later appends the fresh scene's edits beside them.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/history.ts, packages/devtools/src/page/protocol.ts, packages/devtools/src/views/HistoryView.tsx
- size: design
- cause: ring replacement preserves cursors without communicating a scene boundary
- confidence: sure

## A synchronous metadata notification can send a change for a removed root
- where: packages/devtools/src/page/notices.ts:46 (createNotices.flush)
- scenario: An in-page client reacts to a root-added metadata update by removing that canvas synchronously. If the flush also contains a dirty area, the panel receives root-removed from the nested call and then a changed message for the removed root when the flush resumes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: followed root checked only before a reentrant send
- confidence: sure

## A failed opening handshake leaves its connection subscribed
- where: packages/devtools/src/page/hook.ts:73 (createDevtoolsHook.connect)
- scenario: A transport disconnects after its listener is installed and its send throws while connect processes the opening yo. The greeting throws before connect returns its close function, leaving the transport and root listeners attached and the trace watches active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no rollback for a failed opening greeting
- confidence: sure

## Canvas label changes inside a shadow root go unobserved
- where: packages/devtools/src/page/canvasSubscribe.ts:89 (watchLabelAttributes)
- scenario: Mount a canvas in a web component's shadow root and change the canvas's aria-label while the panel is open. The getter reads the new label, but the document-element observer cannot see the mutation inside the shadow tree. Without another root event the panel keeps the old label.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer is rooted outside the canvas's DOM tree
- confidence: sure

## Returning to a previous trace ring replays its old records
- where: packages/devtools/src/page/followRing.ts:31 (followRing.sync)
- scenario: A canvas follows a dispatch trace, reads its records, then temporarily has a different trace registered above the first. When that source is removed and the original ring is visible again, the next read rebases it at cursor zero, replaying surviving records already delivered from that ring, even if it recorded nothing new.
- evidence: read
- severity: low
- fix:
- size: design
- cause: rolling cursor tracks the current ring offset but forgets previous ring positions
- confidence: sure

## A single group deletion bypasses the per-step history size limits
- where: packages/devtools/src/page/history.ts:14 (opOf)
- scenario: Delete a group containing thousands of nodes. The kit:remove op carries all those nodes in its snapshot. The serialized summary is capped, but targets contains every snapshot node id, so one operation can send thousands of ids and repeated large deletions can retain all those ids in the rolling history buffer.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/views/HistoryTable.tsx
- size: function
- cause: target expansion is outside the record limits
- confidence: sure

## Files read

packages/devtools/src/page/attach.ts
packages/devtools/src/page/canvasSubscribe.ts
packages/devtools/src/page/followRing.ts
packages/devtools/src/page/handlers.ts
packages/devtools/src/page/history.ts
packages/devtools/src/page/hook.ts
packages/devtools/src/page/messageShape.ts
packages/devtools/src/page/notices.ts
packages/devtools/src/page/overrides.ts

<!-- done: 10 findings, files read: 9 -->
