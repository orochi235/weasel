## A second lightbox outside the first stays inert when opened
- where: packages/labkit/src/lightbox/useLightboxModal.ts:51 (useLightboxModal)
- scenario: Open a controlled lightbox, then have the parent open a second one in a sibling tile. The first owns an inert claim on the second tile or its ancestor, so lifting the second manual popover leaves its controls inert even though it becomes the dialog Escape acts on.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lightbox/modal.ts, packages/labkit/src/lightbox/useLightboxModal.ts
- size: design
- cause: independent inert claims do not follow the active modal
- confidence: sure

## Temporarily lifting a layer deletes its existing popover configuration
- where: packages/labkit/src/lightbox/modal.ts:92 (liftStack)
- scenario: Pass a connected layer with a closed popover="auto" that the application normally opens via its own trigger. Opening and closing the lightbox leaves the element without a popover attribute, so its original trigger can no longer open it.
- evidence: read
- severity: low
- size: function
- cause: undo deletes overwritten attributes
- confidence: sure

## Double-clicking a control inside a frame toggles the lightbox
- where: packages/labkit/src/lightbox/modal.ts:41 (opensLightbox)
- scenario: Portal a lightbox into a same-origin iframe, as in Lightbox.frame.test.tsx, enable double-click expansion, and double-click an input inside it. The iframe input fails the parent realm's Element instanceof check and is treated as eligible before the control selector runs.
- evidence: read
- severity: medium
- size: line
- cause: realm-dependent element check
- confidence: sure

## Double-clicks in a React portal outside the lightbox reach its shortcut
- where: packages/labkit/src/lightbox/modal.ts:43 (opensLightbox)
- scenario: A child of an expanded lightbox portals an input into a separately lifted layer. Double-clicking the input bubbles through the React tree to Lightbox. The input matches the control selector but lies outside root, so the shortcut closes the lightbox instead of leaving the control's double-click alone.
- evidence: read
- severity: medium
- size: line
- cause: outside targets treated as eligible
- confidence: sure

## Selecting an older link codec can throw out of the read
- where: packages/labkit/src/link/link.ts:99 (unpackLink)
- scenario: A lab supplies migrations and a codecFor lookup that throws for unsupported legacy versions. Pasting a syntactically valid link for an unsupported old version lets the exception escape instead of producing a fault and letting useHashLink report it.
- evidence: read
- severity: medium
- size: function
- cause: codec selection outside the read error boundary
- confidence: sure

## Base64url decoding accepts invalid padding
- where: packages/labkit/src/link/base64url.ts:12 (fromBase64url)
- scenario: Paste a link such as 1.e30==== into a version-1 JSON lab. The decoder accepts it as an empty object because it strips all trailing equals signs, although the padded encoding of those bytes is e30= and malformed base64url should return null.
- evidence: read
- severity: low
- size: line
- cause: padding discarded before validation
- confidence: sure

## Changing the link format leaves the old hash in place
- where: packages/labkit/src/link/useHashLink.ts:105 (useHashLink)
- scenario: Switch the hook to another versioned spec while retaining the same state object. A pending write can still publish the previous spec's bytes, and after it fires the address bar stays in the old format until the user edits state.
- evidence: read
- severity: medium
- size: function
- cause: write scheduling tracks value identity alone
- confidence: sure

## The read-only overview copy can receive keyboard focus
- where: packages/labkit/src/overview/TrialOverview.less:27
- scenario: A stage supplies a lighter DOM preview that still includes a link or button. Tab can focus and activate that duplicate inside the overview even though pointer input passes through it and the overview's keyboard target is the enclosing box.
- evidence: read
- severity: medium
- fix: packages/labkit/src/overview/TrialOverview.tsx
- size: line
- cause: pointer-events does not suppress keyboard focus
- confidence: sure

## Overview marks keep their old placement when the target moves without a store update
- where: packages/labkit/src/overview/OverviewMarks.tsx:100 (OverviewMarks)
- scenario: A marked pane moves after an image above it loads or a sibling expands within the stage, without changing the annotation data or the overview props. The HTML preview can reflow immediately, but mark positions were sampled during the previous render and stay there until an unrelated render or annotation notification.
- evidence: read
- severity: medium
- size: design
- cause: layout sampled only on React renders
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
<!-- done: 9 findings, files read: 15 -->
