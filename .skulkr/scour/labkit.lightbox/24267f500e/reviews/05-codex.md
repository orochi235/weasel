## Closing fails to restore focus to an external opener
- where: packages/labkit/src/lightbox/useLightboxModal.ts:84 (useLightboxModal)
- scenario: Use a focused sibling button to open a controlled lightbox. Modal setup inerts that button before reading activeElement for restoration. If the browser has already cleared focus, closing tries to focus the body instead of returning to the opener.
- evidence: read
- severity: medium
- size: function
- cause: focus captured after modal setup
- confidence: likely

## Background elements mounted while the lightbox is open can receive focus
- where: packages/labkit/src/lightbox/modal.ts:65 (inertOutside)
- scenario: Open a controlled lightbox and mount a new toolbar button as a sibling of its root while it stays open. The sibling was absent when the inert claims were made, so keyboard focus can reach it while the dialog is modal.
- evidence: read
- severity: medium
- size: design
- cause: inert claims use a one-time DOM snapshot
- confidence: sure

## A kept layer is made partially inert when it contains the lightbox
- where: packages/labkit/src/lightbox/modal.ts:65 (inertOutside)
- scenario: Pass an overlay container as a lifted layer and render the lightbox and a layer toolbar inside it as siblings. Walking up from the lightbox claims inert on the toolbar despite its being inside a kept layer, so its controls become unavailable while expanded.
- evidence: read
- severity: medium
- size: function
- cause: sibling walk ignores kept ancestor subtrees
- confidence: sure

## Lifting a closed popover strips its original configuration
- where: packages/labkit/src/lightbox/modal.ts:93 (liftStack)
- scenario: Supply a closed popover element as a declared layer. Opening the lightbox changes its popover mode to manual, and closing removes its popover attribute. Its own trigger can no longer open it after teardown.
- evidence: read
- severity: medium
- size: function
- cause: teardown deletes attributes overwritten by lift
- confidence: sure

## Two controlled sibling lightboxes can make each other inert
- where: packages/labkit/src/lightbox/modal.ts:67 (inertOutside)
- scenario: Open one lightbox, then open its sibling by updating its controlled prop. Each lightbox claims inert on the other's root, so even the newest dialog's close button and contents cannot receive focus or pointer input.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/useLightboxModal.ts
- size: design
- cause: inert claims ignore modal stack ownership
- confidence: sure

## Double-clicking controls in an iframe also toggles the lightbox
- where: packages/labkit/src/lightbox/modal.ts:41 (opensLightbox)
- scenario: Render a double-click-enabled lightbox into a same-origin iframe through a portal. Double-click a button in it. The button fails the outer realm's Element check, bypassing the control filter and toggling the lightbox.
- evidence: read
- severity: medium
- size: line
- cause: cross-realm instanceof check
- confidence: sure

## Decoder accepts invalid base64url padding
- where: packages/labkit/src/link/base64url.ts:12 (fromBase64url)
- scenario: Append three equals signs to an unpadded link ending in a complete four-character block. The decoder strips all three and returns the original bytes even though no padding is valid for that block.
- evidence: read
- severity: low
- size: function
- cause: padding stripped before validation
- confidence: sure

## A legacy codec selector can throw through link reading
- where: packages/labkit/src/link/link.ts:99 (unpackLink)
- scenario: Configure migrations for versions 1 and 2 and make codecFor throw for unsupported versions. Opening a version 0 fragment with valid base64url reaches the selector outside the try block. The exception escapes instead of producing a fault and letting the hash hook apply fallback.
- evidence: read
- severity: medium
- size: line
- cause: codec selection outside error handling
- confidence: sure

## Valid unversioned links are classified as malformed without a migration
- where: packages/labkit/src/link/link.ts:90 (unpackLink)
- scenario: Open a legacy unprefixed base64url JSON link with a version 1 spec using the same JSON codec but no migration. The valid version 0 payload is reported as malformed instead of older.
- evidence: read
- severity: low
- size: function
- cause: version zero classified before decoding
- confidence: sure

## A pending hash write can overwrite the destination after client-side navigation
- where: packages/labkit/src/link/useHashLink.ts:112 (useHashLink)
- scenario: Edit a lab and use a client-side router to leave it within the debounce window. If the router pushes the destination URL before unmounting the lab, cleanup flushes the lab's state into the destination entry's fragment.
- evidence: read
- severity: medium
- size: function
- cause: pending write has no originating URL guard
- confidence: sure

## Changing the link format leaves pending writes encoded with the old format
- where: packages/labkit/src/link/useHashLink.ts:105 (useHashLink)
- scenario: Switch a mounted lab from a version 1 spec to version 2 while retaining the same state object and before a version 1 write fires. The write effect only depends on value and a stable ref, so its timer still writes the version 1 payload.
- evidence: read
- severity: medium
- size: function
- cause: write scheduling does not track format changes
- confidence: sure

## Pinching over the overview can zoom the Safari page
- where: packages/labkit/src/overview/OverviewInput.tsx:106 (OverviewDispatch)
- scenario: Pinch on a Mac trackpad over the overview in Safari. The overview disables its pinch channel and stops the native gesture events before the stage can cancel them. Stopping propagation alone leaves the browser's default page zoom available.
- evidence: read
- severity: medium
- size: function
- cause: native gesture propagation stopped without canceling the default
- confidence: likely

## A double-click in portaled content can toggle its React ancestor lightbox
- where: packages/labkit/src/lightbox/modal.ts:43 (opensLightbox)
- scenario: A child opens a menu through a React portal outside the closed lightbox's DOM root. Double-click a menu item there. The synthetic event bubbles through React to the lightbox, and the control filter accepts the event because the menu item is outside the root. The lightbox expands during menu interaction.
- evidence: read
- severity: medium
- size: line
- cause: DOM containment tests the control but never the event target
- confidence: sure

## Escape closes the outer lightbox when nested dialogs mount open together
- where: packages/labkit/src/lightbox/useLightboxModal.ts:98 (useLightboxModal)
- scenario: Mount nested controlled lightboxes with both expanded. React runs the child's effect before its parent's, so the parent claims the newest slot and receives Escape while the child is still open. Escape should close the inner dialog first.
- evidence: read
- severity: medium
- size: design
- cause: commit effect order used as dialog order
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

<!-- done: 14 findings, files read: 15 -->
