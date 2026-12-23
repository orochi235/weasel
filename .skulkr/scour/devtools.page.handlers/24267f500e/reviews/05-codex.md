## Returning to a previously followed ring replays its retained entries
- where: packages/devtools/src/page/followRing.ts:29 (followRing)
- scenario: A dispatcher trace is temporarily shadowed by another dispatchTrace dep and then restored when the overriding source unregisters. The original ring retains entries the panel already read. The panel's latest cursor translates to zero in that restored ring, so those entries appear again as new dispatches.
- evidence: read
- severity: medium
- size: function
- cause: each ring switch assumes the incoming ring has never been read
- confidence: sure

## Publishing inspection after attachment can leave coordinate recording on the fallback ring
- where: packages/devtools/src/page/attach.ts:108 (canvasRoot)
- scenario: A production canvas attaches and the panel greets before inspection publishes. Its coordinate watch and push subscription attach to NO_COORDS. Inspection publication synchronizes dispatch trace only. Coordinate conversions cannot wake the panel until a request happens to read the coordinate follower and move its watch to the real ring.
- evidence: read
- severity: medium
- size: line
- cause: missing coordinate ring synchronization on inspection changes
- confidence: sure

## History slices cannot tell the panel to discard records from a previous scene
- where: packages/devtools/src/page/history.ts:44 (historySlice)
- scenario: Keep History open and swap a canvas to another scene under the same root. The history ring is replaced, but historySlice returns an ordinary incremental slice with the new scene's stack position. HistoryView retains and displays the old scene's rows alongside the new scene's position and subsequent steps.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/attach.ts, packages/devtools/src/page/protocol.ts, packages/devtools/src/views/HistoryView.tsx
- size: design
- cause: slice protocol carries no scene reset identity
- confidence: sure

## Disconnecting a panel can leave an override on an inspection that has been replaced
- where: packages/devtools/src/page/attach.ts:84 (canvasRoot)
- scenario: A panel turns on bounds through a published inspection. A stacked inspection dep then becomes active. The replacement receives no replay of bounds, and closing the panel sends null only to that replacement. Removing the stacked source restores the original inspection with the departed panel's override still applied.
- evidence: read
- severity: medium
- size: function
- cause: override writes follow the current inspection without transferring or clearing ownership
- confidence: sure

## Optional overlay properties are rejected when explicitly undefined
- where: packages/devtools/src/page/messageShape.ts:16 (isOverlays)
- scenario: A typed client builds an overlay patch from an optional bounds preference and sends { bounds: undefined, fps: true }. DevtoolsOverlays admits the patch, but validation refuses the entire request and fps never turns on.
- evidence: read
- severity: low
- size: design
- cause: overlay wire validation disagrees with the optional property type
- confidence: sure

## A transport that delivers a queued bye during subscription leaves a listener behind
- where: packages/devtools/src/page/hook.ts:72 (createDevtoolsHook.connect)
- scenario: A conforming in-page PageTransport drains queued messages synchronously from onMessage, including an untagged yo followed by bye. The session closes before onMessage returns its unsubscribe. The unsubscribe is then stored too late and calling the returned close again cannot release the listener.
- evidence: read
- severity: low
- size: function
- cause: close can run before subscription teardown is assigned
- confidence: sure

## A synchronous label update can send a change for a root that was just removed
- where: packages/devtools/src/page/notices.ts:46 (createNotices.flush)
- scenario: An in-page client's state subscriber reacts to a root rename by unmounting that canvas. The same flush has queued scene changes. The rename send synchronously triggers root-removed, then the flush resumes and emits changed for the removed root.
- evidence: read
- severity: low
- size: line
- cause: followed root identity is checked only before the first synchronous send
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

<!-- done: 7 findings, files read: 9 -->
