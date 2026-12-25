## Closing from the corner button loses the opener's keyboard focus
- where: packages/labkit/src/lightbox/useLightboxModal.ts:84 (useLightboxModal)
- scenario: Tab to Expand and press Enter → the button is reused as Close, so returnTo points to the button that hidePopover can blur on close. With a custom opener that remains mounted outside the box, inertOutside runs before the focus snapshot and can already have displaced focus. Capture the opener before applying modal effects and restore it after teardown.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/Lightbox.tsx
- size: function
- cause: focus snapshot after modal activation
- confidence: likely

## A second sibling lightbox inherits the first lightbox's inert claim
- where: packages/labkit/src/lightbox/modal.ts:52 (inertOutside)
- scenario: Open one controlled lightbox, then open its sibling from application state while the first stays expanded → the first marks the sibling inert, and the second's top-layer popover still inherits that inertness, leaving the upper dialog's controls unusable. The upper dialog should be interactive.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/useLightboxModal.ts
- size: design
- cause: independent inert claims ignore the active dialog
- confidence: sure

## Lifting a layer erases its existing popover attribute
- where: packages/labkit/src/lightbox/modal.ts:85 (liftStack)
- scenario: Pass a closed manual popover element as a layer, then open and close the lightbox → cleanup removes its original popover attribute, so its own next showPopover call fails. Its original closed popover state should survive.
- evidence: read
- severity: medium
- size: function
- cause: cleanup deletes attributes it overwrote
- confidence: sure

## Double-clicks in a portaled control toggle its logical parent lightbox
- where: packages/labkit/src/lightbox/modal.ts:43 (opensLightbox)
- scenario: Put a React portal containing a button inside a lightbox with expandOnDoubleClick enabled, with the portal mounted in document.body. Double-click the button → React bubbles the event through the lightbox, but root.contains(owner) is false, so the box toggles. The portaled button should keep the double-click.
- evidence: read
- severity: medium
- size: line
- cause: React bubbling crosses the DOM containment boundary
- confidence: sure

## Nested lightboxes mounted open give Escape to the outer dialog
- where: packages/labkit/src/lightbox/useLightboxModal.ts:97 (useLightboxModal)
- scenario: Mount an outer and inner lightbox in the same render with both expanded props true → child effects claim first, then the parent claims last and takes Escape. Escape should close the inner dialog first.
- evidence: read
- severity: medium
- size: design
- cause: effect order is used as modal priority
- confidence: sure

## The base64url decoder accepts invalid padding
- where: packages/labkit/src/link/base64url.ts:12 (fromBase64url)
- scenario: Decode "Zg=" or "Zg===" → both return the bytes for "f", although the only valid padded spelling is "Zg==". A link with the same padding corruption can reach the codec instead of being rejected.
- evidence: read
- severity: low
- size: function
- cause: padding is stripped before validation
- confidence: sure

## A codec lookup exception escapes the link reader
- where: packages/labkit/src/link/link.ts:96 (unpackLink)
- scenario: Supply a migration and a codecFor switch that throws for unrecognized versions, then paste an older link with such a version → the exception escapes unpackLink and useHashLink never reports a fault. The reader promises a fault for unreadable links.
- evidence: read
- severity: medium
- size: line
- cause: codec selection is outside the decode error boundary
- confidence: sure

## A share-format change leaves the current URL encoded with the old spec
- where: packages/labkit/src/link/useHashLink.ts:105 (useHashLink)
- scenario: Switch a mounted lab to a different link version or codec while retaining the same state object → the write effect does not run, and a pending write can still publish the old encoding. The next share URL should use the current spec.
- evidence: read
- severity: medium
- size: function
- cause: specification changes only update the ref
- confidence: sure

## A pending write can overwrite a cleared or pasted hash before hashchange runs
- where: packages/labkit/src/link/useHashLink.ts:34 (flush)
- scenario: With a debounced write pending, assign location.hash and synchronously unmount the lab before the browser dispatches hashchange → unmount flush writes the pending state over the new fragment. The just-entered fragment should win.
- evidence: read
- severity: medium
- size: function
- cause: flush does not check whether the fragment changed
- confidence: sure

## Overview marks retain old coordinates when a target moves without a React render
- where: packages/labkit/src/overview/OverviewMarks.tsx:100 (OverviewMarks)
- scenario: Place an annotated element in a scrollable stage subtree and scroll it while leaving the camera and annotation state alone → the content moves, but the overview mark positions remain from the last render until an unrelated redraw.
- evidence: read
- severity: medium
- size: function
- cause: DOM geometry is sampled only on React renders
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
