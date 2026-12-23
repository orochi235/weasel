## An info subscriber can miss a canvas dimension change made by editing the scene
- where: packages/devtools/src/page/canvasSubscribe.ts:96 (subscribeCanvasInfo)
- scenario: On a canvas with no camera3d dep, insert the first 3D root into an empty scene, or remove the first 3D root. The root's dimension changes but the info subscription observes neither scene content nor scene replacement. A normal panel may get a scene notice for content edits, but a consumer listening through subscribeInfo alone misses the dimension change promised by that API.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dimension watch omits the scene input
- confidence: sure

## Canvas label updates inside a shadow root are missed
- where: packages/devtools/src/page/canvasSubscribe.ts:83 (watchLabelAttributes)
- scenario: Mount SceneCanvas in a web component's shadow root and update the canvas aria-label or its labeled wrapper. labelOf reads the new label but the documentElement observer cannot see mutations inside the shadow tree, so an idle panel keeps the old name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer is attached outside the canvas's DOM tree
- confidence: sure

## A coordinate ring published after following starts does not receive existing watches
- where: packages/devtools/src/page/attach.ts:107 (canvasRoot)
- scenario: A panel follows a canvas before inspection is published, so its coordinate watch and subscription attach to NO_COORDS. When inspection appears, only history and dispatch are synced. Until an explicit coordinate read, the new ring has no watch in production and coordinate conversions are lost. A coordinate read with no further activity should not be required to start recording.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inspection publication leaves the coordinate follower on its fallback
- confidence: sure

## A repeated greeting from the same window panel drops its active overrides
- where: packages/devtools/src/page/hook.ts:94 (serveWindow)
- scenario: Turn on bounds or FPS from the extension, then have the relay replay the same tagged yo when a frame wakes. The same-session check suppresses the replacement error but still closes the old session and clears its flags and highlight. The greeting should reannounce roots while retaining the same panel's steering state.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts
- size: design
- cause: repeated greetings use the session replacement lifecycle
- confidence: sure

## Explicitly undefined optional overlay flags reject otherwise valid requests
- where: packages/devtools/src/page/messageShape.ts:17 (isOverlays)
- scenario: A typed client builds a patch with bounds set to a checkbox value and fps set to an optional boolean from its settings. When fps is undefined the entire patch is refused, so bounds is never updated. DevtoolsOverlays permits that assignment under the repository's TypeScript options. The wire check and declared input should agree on whether undefined is allowed.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/page/session.ts
- size: design
- cause: optional overlay values are treated as required booleans once present
- confidence: sure

## History step details show forward ops for undo and cumulative ops for coalesce
- where: packages/devtools/src/page/history.ts:25 (recordOf)
- scenario: Move a node from A to B, then undo. The Undo row's details describe the forward A-to-B op instead of the B-to-A change. A coalesced edit likewise shows the merged entry's forward operations rather than the ops the latest coalesce applied, which can include targets the latest step never touched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: step records read stored forward ops instead of applied ops
- confidence: sure

## A removed root can receive steering during its replacement notice
- where: packages/devtools/src/page/hook.ts:60 (register)
- scenario: Register a replacement under the same id over the synchronous in-page transport. A panel handler for root-removed sends set-overlays with bounds false to clean up. The session already dropped its override, but host.root still resolves to the departing root, so the request succeeds and installs an override that stays on the old canvas until the session closes. Requests made during removal should no longer resolve to the old root.
- evidence: read
- severity: low
- fix:
- size: line
- cause: removal is broadcast before the old root leaves the live map
- confidence: sure

## A change notice can follow a removal for the same root
- where: packages/devtools/src/page/notices.ts:42 (createNotices flush)
- scenario: With the in-page transport, a pending batch contains both a new label and a selection change. A root-added listener unmounts that canvas in response to the new label. The nested removal is delivered before flush resumes, then flush sends changed for the removed root anyway. It should discard that batch item if the root stopped being followed while sending the label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flush checks membership only before the first synchronous send
- confidence: sure

## Overlay changes acknowledged before inspection publishes never reach the canvas
- where: packages/devtools/src/page/attach.ts:84 (canvasRoot setOverride)
- scenario: A panel follows a canvas during the supported interval before its inspection dep publishes and enables bounds. setOverride returns without writing and the request reports success. Once inspection publishes, the saved session override is not replayed, so bounds stay off until another steering request. The root should retain and apply the pending override or report that steering is unavailable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override writes have no late-binding path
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

<!-- done: 9 findings, files read: 9 -->
