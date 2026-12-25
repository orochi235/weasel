## Public vertices are rounded using an already rounded bounding box
- where: packages/labkit/src/annotations/markReads.ts:55 (project)
- scenario: On a 10,000-unit wide target, draw a pencil stroke whose left edge is 1000.4 and right edge is 2000.6. Its rightmost point should round to 0.2001. The rounded origin is 0.1000 and the rounded width is 0.1000, so projecting the rightmost point through that box returns 0.2000.
- evidence: read
- severity: low
- size: line
- cause: rounding bounds before projecting vertices
- confidence: sure

## Scrollers added in open shadow roots are missed after the target is observed
- where: packages/labkit/src/annotations/targetChanges.ts:88 (useTargetChanges)
- scenario: A mounted target later reveals a web component with a scroller in its open shadow root. Scrolling it without resizing the target leaves a scroll-dependent shown rectangle stale. Even an intervening parent render skips discovery of the new root because the target element is already observed.
- evidence: read
- severity: medium
- size: function
- cause: scroll roots discovered only on initial element observation
- confidence: sure

## A target detached by its own body can leave its annotation pane active
- where: packages/labkit/src/annotations/targetChanges.ts:119 (useAttachWatch)
- scenario: A body toggles off its target element through local state while keeping the target declaration and ref object. The watcher was disconnected when all refs were filled. The target ref becomes null without a parent commit, so the overlay tile can retain the removed element and its last placement.
- evidence: read
- severity: medium
- size: function
- cause: attachment watcher only monitors previously empty refs
- confidence: likely

## An export can misplace marks when its base measures a new size
- where: packages/labkit/src/annotations/markPictures.ts:64 (capture)
- scenario: Capture a 400-by-300 target with a mark at its center. Its async base returns a newly rendered 800-by-600 source and declares that content size, as CaptureSource supports. Capture fits the scene to 400 by 300 before asking for the base, and captureTarget changes its output bounds to 800 by 600 without restating the poses. The mark appears at one quarter of each side instead of the center.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/capture.ts
- size: function
- cause: pose units chosen before the base supplies export dimensions
- confidence: sure

## Foreign scene shapes can enter the mark clipboard path
- where: packages/labkit/src/annotations/pasteMarks.ts:21 (isMark)
- scenario: Copy the rectangle from SelectionPanelDemo and paste it into an annotation pane. The demo's data has kind rect and shape equal to the string rect. The reviver accepts it and rewrites its layer and target. Reading that node through query attempts to map its string shape as a vertex array and throws. The foreign node should be dropped.
- evidence: read
- severity: medium
- size: function
- cause: mark detection accepts any node with a matching data kind
- confidence: sure

## Plain-text paste loses the clipboard text
- where: packages/labkit/src/annotations/markTools.ts:85 (insertFactories)
- scenario: With the Text tool active on a pane, paste a plain-text label. The installed text preset's content handler commits a text insert with the clipboard string in extras.text. The annotation factory omits title, so markCommands paints the dashed placeholder instead of the pasted words. With Rectangle active the same handler instead creates a rectangle.
- evidence: read
- severity: medium
- size: function
- cause: shared insert factory derives meaning from the active tool and discards text payload
- confidence: sure

## Wheel forwarding skips scrollers inside open shadow roots
- where: packages/labkit/src/annotations/wheelScroll.ts:40 (scrollUnder)
- scenario: Put a scrollable list inside an open shadow root in an annotation target and wheel over the list with an annotation tool active. Document hit testing sees the host and the geometry fallback only walks light DOM children. The inner list receives no scroll and a page or outer scroller may move instead.
- evidence: read
- severity: medium
- size: function
- cause: hit testing and ancestor traversal stop at shadow boundaries
- confidence: sure

## Diagonal wheel input loses one component across nested scrollers
- where: packages/labkit/src/annotations/wheelScroll.ts:52 (scrollUnder)
- scenario: A horizontally scrollable strip sits inside a vertically scrollable pane. A diagonal trackpad gesture over the strip applies deltaX there and returns immediately. The wheel handler prevents the default and deltaY never reaches the vertical pane despite its available scroll range.
- evidence: read
- severity: medium
- size: function
- cause: forwarding stops after the first element that can scroll either axis
- confidence: sure

## An undefined live position value is compared despite the public contract
- where: packages/labkit/src/annotations/staleness.ts:39 (isMarkStale)
- scenario: A target declares positionValues as { from: state.from }. A mark records a defined from value. Later from becomes undefined while the key remains present. The mark goes stale because changed compares the saved value against undefined, although AnnotationTargetInfo says undefined is compared with nothing. Omitting the key entirely makes the same mark current.
- evidence: read
- severity: low
- size: line
- cause: live keys include undefined values that snapshots omit
- confidence: sure

## Files read

packages/labkit/src/annotations/markPictures.ts
packages/labkit/src/annotations/markReads.ts
packages/labkit/src/annotations/markScenes.ts
packages/labkit/src/annotations/markShape.ts
packages/labkit/src/annotations/markTools.ts
packages/labkit/src/annotations/markWrites.ts
packages/labkit/src/annotations/options.ts
packages/labkit/src/annotations/overlay.fixture.tsx
packages/labkit/src/annotations/overlayCanvas.ts
packages/labkit/src/annotations/overlayOverlap.ts
packages/labkit/src/annotations/overlayPlacement.ts
packages/labkit/src/annotations/overlayTile.ts
packages/labkit/src/annotations/paint.ts
packages/labkit/src/annotations/paletteSelection.ts
packages/labkit/src/annotations/pasteMarks.ts
packages/labkit/src/annotations/preload.ts
packages/labkit/src/annotations/query.ts
packages/labkit/src/annotations/saveCapture.ts
packages/labkit/src/annotations/selectionStyle.ts
packages/labkit/src/annotations/staleness.ts
packages/labkit/src/annotations/store.ts
packages/labkit/src/annotations/svgNodes.ts
packages/labkit/src/annotations/targetChanges.ts
packages/labkit/src/annotations/toolBridge.tsx
packages/labkit/src/annotations/toolMap.ts
packages/labkit/src/annotations/types.ts
packages/labkit/src/annotations/useLabToolOptions.ts
packages/labkit/src/annotations/view.ts
packages/labkit/src/annotations/wheelScroll.ts

<!-- done: 9 findings, files read: 29 -->
