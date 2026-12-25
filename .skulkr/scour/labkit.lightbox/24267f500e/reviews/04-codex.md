## A second lightbox opened in a sibling tile is inert
- where: packages/labkit/src/lightbox/modal.ts:68 (inertOutside)
- scenario: A gallery controls two sibling Lightboxes and opens the second from a control in the first. The first keeps an inert claim on the second tile or its ancestor. The second becomes the top popover and takes Escape ownership, but remains inert, so its close button and content cannot receive focus or clicks.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/useLightboxModal.ts
- size: design
- cause: independent inert claims conflict with modal order
- confidence: sure

## A declared layer inside the lightbox makes ordinary content inert
- where: packages/labkit/src/lightbox/modal.ts:64 (inertOutside)
- scenario: Declare an overlay element inside the lightbox frame as an above layer, alongside its canvas. When expanded, the overlay's ancestor path includes the frame, and the sibling walk marks the canvas and the close button inert even though both are inside the kept lightbox root.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/modal.ts
- size: function
- cause: sibling walk crosses a kept subtree
- confidence: sure

## Closing a lightbox removes a layer's preexisting popover attribute
- where: packages/labkit/src/lightbox/modal.ts:92 (liftStack)
- scenario: Pass an existing closed popover as an above layer. Opening the lightbox changes its popover mode to manual. Closing removes the attribute entirely, so the layer no longer hides or responds to its original popover trigger.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/modal.ts
- size: function
- cause: destructive restoration of attributes
- confidence: sure

## Double-click expansion fails to recognize controls in a same-origin frame
- where: packages/labkit/src/lightbox/modal.ts:41 (opensLightbox)
- scenario: Mount a double-click-enabled Lightbox in an iframe and double-click an input in it. The input fails the containing JavaScript realm's Element check, so the handler expands the lightbox despite the input exclusion.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/modal.ts
- size: line
- cause: realm-dependent element check
- confidence: sure

## Invalid base64url padding is accepted as a valid link
- where: packages/labkit/src/link/base64url.ts:12 (fromBase64url)
- scenario: Decode `Zg====`, or paste a current-version link whose payload has extra trailing equals signs. The decoder strips all padding and accepts it. Padded base64url for this byte permits exactly two equals signs.
- evidence: read
- severity: low
- fix: packages/labkit/src/link/base64url.ts
- size: function
- cause: padding removed before validation
- confidence: sure

## A version-specific codec lookup can throw out of the hash reader
- where: packages/labkit/src/link/link.ts:99 (unpackLink)
- scenario: A lab migrates version 1 to version 3 and uses a codec lookup that throws for unknown versions. A pasted version 2 hash with valid base64url escapes unpackLink and bypasses useHashLink's fallback and report, despite the documented never-throws contract.
- evidence: read
- severity: medium
- fix: packages/labkit/src/link/link.ts
- size: line
- cause: codec selection outside the error boundary
- confidence: sure

## Updating the link spec leaves an unchanged state's hash at the old version
- where: packages/labkit/src/link/useHashLink.ts:105 (useHashLink)
- scenario: A mounted lab switches from one link spec to another while retaining the same state object, such as when switching the active lab mode. The existing timer can still publish the old encoding, and a settled hash stays in the old format until a state edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/link/useHashLink.ts
- size: function
- cause: write effect omits format changes
- confidence: sure

## Navigating away before hashchange can overwrite the incoming hash
- where: packages/labkit/src/link/useHashLink.ts:33 (flush)
- scenario: Edit lab state to queue a write, then use a same-page link whose handler also unmounts the lab before the asynchronous hashchange event. The cleanup flush replaces the destination fragment with the old lab's pending state. The incoming hash should win just as it does when hashchange reaches take first.
- evidence: read
- severity: medium
- fix: packages/labkit/src/link/useHashLink.ts
- size: function
- cause: deferred write never checks the current fragment
- confidence: sure

## Double-clicks in portaled controls toggle the containing lightbox
- where: packages/labkit/src/lightbox/modal.ts:43 (opensLightbox)
- scenario: With double-click expansion enabled, render a menu or input in a React portal outside the lightbox DOM root. Double-click that control. React bubbles the event through the owning Lightbox but root.contains(owner) is false, so the exclusion is reversed and the lightbox toggles.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/modal.ts
- size: line
- cause: React event ancestry differs from DOM containment
- confidence: sure

## Overview marks stay at their old position when a target moves without changing size
- where: packages/labkit/src/overview/OverviewMarks.tsx:108 (OverviewMarks)
- scenario: Put an annotation target in a scrollable DOM stage and scroll its inner scroller while the stage camera and overview props stay fixed. The target bounding rect moves and the existing marks should follow it, but the overview only samples the rect on render and neither scrolling nor a position-only change updates its annotation subscription.
- evidence: read
- severity: medium
- fix: packages/labkit/src/overview/OverviewMarks.tsx
- size: design
- cause: DOM placement sampled only during React renders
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

<!-- done: 10 findings, files read: 15 -->
