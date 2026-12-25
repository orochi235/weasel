## Late shadow scrollers never refresh the annotation camera
- where: packages/labkit/src/annotations/targetChanges.ts:87 (useTargetChanges)
- scenario: An already mounted target reveals a component with an open shadow root containing a scroller. Scrolling it leaves the marks at their old offset. The scroll event ends at the root and later renders skip rediscovering roots for the same target element.
- evidence: read
- severity: medium
- size: function
- cause: scroll roots are discovered only on initial observation
- confidence: sure

## Removing a nested target can disable its remaining ancestor's scroll tracking
- where: packages/labkit/src/annotations/targetChanges.ts:82 (useTargetChanges)
- scenario: An outer and inner target share an open shadow scroller. Stop declaring the inner target while leaving its DOM in place. Both targets registered the same callback and capture flag on the shadow root, so removing the inner target's registration removes the only listener and the outer marks stop tracking the scroll.
- evidence: read
- severity: medium
- size: function
- cause: listener ownership is tracked per target while registration is deduplicated per root
- confidence: sure

## Wheel handoff skips scrollers inside open shadow roots
- where: packages/labkit/src/annotations/wheelScroll.ts:40 (scrollUnder)
- scenario: Wheel over a scrollable panel inside a web component's shadow root with Select active. Document hit testing exposes the host and the fallback only visits light DOM children. The panel stays still and an outer ancestor may scroll instead.
- evidence: read
- severity: medium
- size: function
- cause: hit testing omits shadow descendants
- confidence: sure

## An inner scroller consumes both wheel axes when it can move on only one
- where: packages/labkit/src/annotations/wheelScroll.ts:52 (scrollUnder)
- scenario: Make a diagonal trackpad gesture over a horizontal strip inside a vertically scrollable target. The strip moves horizontally, but returning success immediately discards the vertical motion the outer target could handle.
- evidence: read
- severity: medium
- size: function
- cause: consumption is tracked once for both axes
- confidence: sure

## Wheel handoff refuses negative scroll offsets in reverse-flow columns
- where: packages/labkit/src/annotations/wheelScroll.ts:19 (scrolls)
- scenario: Wheel up over a scrollable chat panel arranged with flex-direction: column-reverse. Its vertical range runs from a negative offset to zero. The handoff assumes zero is the minimum, so it skips the panel for upward motion even when there is content above.
- evidence: read
- severity: medium
- size: function
- cause: negative scroll ranges are handled only on the horizontal RTL axis
- confidence: sure

## Mark input types accept style fields the mark never uses
- where: packages/labkit/src/annotations/types.ts:81 (AnnotationInit), :115 (AnnotationPatch)
- scenario: Add a point with width 12 or fontSize 24. Both calls typecheck and get() reports the values, but the ring always uses a fixed width and has no text. The same fields can be supplied on update.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/types.ts, packages/labkit/src/annotations/markWrites.ts
- size: design
- cause: style fields are accepted uniformly across mark kinds
- confidence: sure

## Capture uses the new base dimensions but leaves marks in the old dimensions
- where: packages/labkit/src/annotations/markPictures.ts:64 (capture)
- scenario: Capture a 100×100 target with a mark halfway across and a base callback that reports a 200×200 content box after rendering the base. The wrapper fits the live scene to 100×100. captureTarget switches the export world to 200×200 without rescaling the poses, so the mark lands a quarter of the way across the base.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/markPictures.ts, packages/labkit/src/annotations/capture.ts
- size: function
- cause: pose fitting precedes resolution of the export content box
- confidence: sure

## A capture can combine a base from before a resize with mark poses from after it
- where: packages/labkit/src/annotations/markPictures.ts:65 (capture)
- scenario: Start a capture with an asynchronous base, then resize the target while the base is pending. The overlay fits the same scene to the new size. When the old-size base resolves, export still uses the original draw dimensions and reads the live resized poses, so marks are displaced. Each export needs a consistent base and mark coordinate system.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/markPictures.ts, packages/labkit/src/annotations/capture.ts
- size: function
- cause: asynchronous export retains a live mutable scene alongside a fixed draw box
- confidence: sure

## A target that disappears on its own stops being watched for reattachment
- where: packages/labkit/src/annotations/targetChanges.ts:115 (useAttachWatch)
- scenario: A body's local state hides a mounted annotated element, then reveals it with a replacement element without rerendering AnnotationTargets. The attachment watcher was disconnected as soon as all refs were full. Neither the null ref nor the new element is tracked if no resize callback or parent render intervenes, so the tile and scroll subscriptions keep tracking the detached element.
- evidence: read
- severity: medium
- size: function
- cause: the mutation watch is conditioned on a ref having been empty at the preceding commit
- confidence: likely

## Plain-text paste depends on the active drawing tool instead of inserting a label
- where: packages/labkit/src/annotations/markTools.ts:85 (insertFactories)
- scenario: Paste a plain-text string with Select active. The mounted text preset's content handler asks the insert dep to commit a text node, but the annotation factory returns null because Select has no mark kind. With Text active the factory still omits the pasted string, producing an untitled box instead of a label.
- evidence: read
- severity: medium
- size: function
- cause: the shared insertion factory reads the rail tool and ignores text carried by the insert
- confidence: likely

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

<!-- done: 10 findings, files read: 29 -->
