## A stalled capture response holds the Pixels request indefinitely
- where: packages/forge/src/shell/loupe/captureClient.ts:93 (take)
- scenario: A workshop behind a dev proxy requests a capture and the connection stays open without finishing the PNG body. The GET status poll has a deadline, but the POST and its body read have none, so this capture never resolves or reports a failure.
- evidence: read
- severity: medium
- size: function
- cause: capture request has no deadline
- confidence: sure

## A magnified copy can stay scrolled to the top after its content loads
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:82 (AfterCommit)
- scenario: Scroll down a story and put a Live lens over it. If the copy initially renders a short loading state, its initial scroll synchronization clamps to zero. When the copy's own state update renders the tall content, the sibling AfterCommit does not render again. The copy stays at zero until another main scroll or lens update, showing a different region under the reticle.
- evidence: read
- severity: medium
- size: function
- cause: scroll synchronization observes ancestor commits only
- confidence: sure

## Seeking a paused story leaves its stationary Pixels lens on the old frame
- where: packages/forge/src/shell/loupe/CaptureInputs.tsx:35 (CaptureInputs)
- scenario: Put a Pixels lens over an in-document timeline story, then seek using the transport while paused. The clock object is unchanged, and the trial publication only depends on that object and the other render inputs. The new playhead can be read on a later measurement, but the seek itself never notifies the capture source to measure. The old bitmap stays visible until an unrelated change.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/loupe/usePixelsSource.ts, packages/forge/src/shell/loupe/captureContext.ts
- size: design
- cause: playhead reads lack invalidation on clock changes
- confidence: sure

## A Live lens caption can retain an isolated story's previous global declaration
- where: packages/forge/src/shell/loupe/ForgeLoupe.tsx:91 (ForgeLoupe)
- scenario: In a built workshop, put a Live lens with an existing color-mode comparison over an isolated story whose next frame-ready report changes its declared mode. The updated instrument can render the lens against the previous published inputs because CaptureInputs publishes in a passive effect. ForgeLoupe only reads the registry and does not subscribe to publication changes, so the caption can keep naming the old mode until another lens render.
- evidence: read
- severity: low
- size: function
- cause: caption reads an external registry without subscribing
- confidence: likely

## Files read

packages/forge/src/shell/loupe/CaptureInputs.tsx
packages/forge/src/shell/loupe/CompareMenu.tsx
packages/forge/src/shell/loupe/ForgeLoupe.tsx
packages/forge/src/shell/loupe/LiveCopies.tsx
packages/forge/src/shell/loupe/captureClient.ts
packages/forge/src/shell/loupe/captureContext.ts
<!-- done: 4 findings, files read: 6 -->
