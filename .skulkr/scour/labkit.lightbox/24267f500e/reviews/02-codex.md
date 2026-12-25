## Changing layers while open can lose focus inside the lightbox
- where: packages/labkit/src/lightbox/useLightboxModal.ts:51 (useLightboxModal)
- scenario: Focus an input inside the expanded lightbox and change the layer list when a layer mounts. Cleanup hides the popover, which can clear focus from its descendants. The next setup reads activeElement after that cleanup, so it cannot restore the input as promised.
- evidence: read
- severity: medium
- size: function
- cause: focus captured after teardown
- confidence: likely

## A nested lightbox makes parts of the outer lightbox inert
- where: packages/labkit/src/lightbox/modal.ts:65 (inertOutside)
- scenario: Open an outer lightbox with a shared layer rendered inside its frame but beside the inner lightbox, then open the inner lightbox. The modal inerting must preserve all explicitly kept elements, including kept ancestors' content. Walking paths from descendants currently makes siblings inside those explicitly kept ancestors inert.
- evidence: read
- severity: medium
- size: function
- cause: ancestor path and kept subtree treated identically
- confidence: sure

## Closing a lightbox strips the layer's original popover attribute
- where: packages/labkit/src/lightbox/modal.ts:90 (liftStack)
- scenario: Pass a connected, currently closed element with popover="auto" as a layer. Expand and close the lightbox, then try its original popover toggle. The layer no longer has a popover attribute and cannot be toggled.
- evidence: read
- severity: medium
- size: function
- cause: cleanup deletes overwritten attributes
- confidence: sure

## A stale context handler can reopen a disabled lightbox on re-enable
- where: packages/labkit/src/lightbox/useLightboxState.ts:51 (useLightboxState)
- scenario: Content schedules its context open callback to run after an animation. Disable the lightbox before it runs. The callback sets own to true and reports an opening while disabled. Enabling then opens it despite the disabling contract.
- evidence: read
- severity: medium
- size: line
- cause: setter checks masked expanded state without checking disabled
- confidence: sure

## Double-clicking an input inside an iframe can expand its lightbox
- where: packages/labkit/src/lightbox/modal.ts:41 (opensLightbox)
- scenario: Render a lightbox into a same-origin iframe using a portal from the parent document and enable double-click expansion. Double-click a text input to select a word. The input fails the parent realm's Element check, so the lightbox opens.
- evidence: read
- severity: medium
- size: line
- cause: cross-realm instanceof check
- confidence: sure

## Extra or misaligned padding passes base64url validation
- where: packages/labkit/src/link/base64url.ts:12 (fromBase64url)
- scenario: A pasted payload ending in YQ= or YQ=== decodes to the same byte as the valid YQ or YQ==. Both invalid padded forms should return null.
- evidence: read
- severity: low
- size: line
- cause: padding stripped without checking its length
- confidence: sure

## A legacy codec lookup can throw out of unpackLink
- where: packages/labkit/src/link/link.ts:96 (unpackLink)
- scenario: A version 3 lab supplies a migration and a codecFor that throws for unknown versions, such as version 1 when it only has a version 2 codec. A pasted version 1 link with valid base64url makes unpackLink throw before reaching its catch. The read should return a fault per the documented contract.
- evidence: read
- severity: medium
- size: function
- cause: codec selection outside error handling
- confidence: sure

## A malformed payload can be reported as an unsupported version
- where: packages/labkit/src/link/link.ts:84 (unpackLink)
- scenario: Paste 3.! into a version 2 lab. The reader reports a link written by a newer lab even though the payload is invalid base64url. The same bypass reports 1.! as older when migration is absent.
- evidence: read
- severity: low
- size: line
- cause: version faults precede payload validation
- confidence: sure

## Changing the link format leaves the address bar on the old format
- where: packages/labkit/src/link/useHashLink.ts:95 (useHashLink)
- scenario: A lab switches its active link spec from version 1 to version 2 while keeping the same state object. The hook updates its ref but never reruns the write effect, leaving the old link or flushing an already scheduled version 1 write. The address bar should reflect the current spec.
- evidence: read
- severity: medium
- size: function
- cause: write effect only tracks value identity
- confidence: sure

## A codec that decodes to undefined cannot restore that state through the hash hook
- where: packages/labkit/src/link/useHashLink.ts:85 (useHashLink)
- scenario: A lab models an empty selection as undefined and supplies a codec that round-trips it. Paste a valid link for an empty selection while a selection is active. The read succeeds but the hook treats undefined as absence and never calls apply, so the selection stays active.
- evidence: read
- severity: low
- size: function
- cause: undefined used for both valid state and absent fallback
- confidence: sure

## Pinching over the overview can zoom the browser page
- where: packages/labkit/src/overview/OverviewInput.tsx:106 (OverviewDispatch)
- scenario: Pinch on a trackpad over the overview in an embedded stage. The overview disables its pinch and wheel channels and stops the native gesture events before the stage can handle them, but does not cancel their browser defaults. The pinch can magnify the page instead of leaving the overview and stage alone.
- evidence: read
- severity: medium
- size: function
- cause: gesture isolation stops propagation without canceling zoom defaults
- confidence: likely

## Overview marks retain stale positions when their targets move without an annotation change
- where: packages/labkit/src/overview/OverviewMarks.tsx:100 (OverviewMarks)
- scenario: Resize or reflow a marked target inside the stage with CSS while leaving the stage size, camera state and annotation data unchanged. Its overview marks keep the last measured DOM rectangle until some React update happens to rerender the overview. They should follow the target.
- evidence: read
- severity: medium
- size: design
- cause: DOM geometry measured only on render with no geometry invalidation
- confidence: sure

## Files read

packages/labkit/src/lightbox/Lightbox.tsx
packages/labkit/src/lightbox/LightboxContext.ts
packages/labkit/src/lightbox/LightboxLayers.tsx
packages/labkit/src/lightbox/index.ts
packages/labkit/src/lightbox/modal.ts
packages/labkit/src/lightbox/useLightboxModal.ts
packages/labkit/src/lightbox/useLightboxState.ts
packages/labkit/src/link/base64url.ts
packages/labkit/src/link/index.ts
packages/labkit/src/link/link.ts
packages/labkit/src/link/useHashLink.ts
packages/labkit/src/overview/OverviewInput.tsx
packages/labkit/src/overview/OverviewMarks.tsx
packages/labkit/src/overview/TrialOverview.less
packages/labkit/src/overview/TrialOverview.stories.tsx

<!-- done: 12 findings, files read: 15 -->
