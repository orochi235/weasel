## Invalid contenteditable attributes add phantom Tab stops
- where: packages/ui/src/createDomFocusScope.ts:22 (isEditingHost)
- scenario: A div with contenteditable="FALSE" or contenteditable="invalid" below an ordinary noneditable root appears in tabOrder even though it is not an editing host. The selector matches both and tabIndexOf assigns zero.
- evidence: read
- severity: low
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: attribute presence substituted for HTML enumerated state
- confidence: sure

## An inert shadow host does not exclude its controls from tabOrder
- where: packages/ui/src/createDomFocusScope.ts:32 (isTabbable)
- scenario: Create the scope on a div inside a visible shadow host with inert set. Buttons in the div appear in tabOrder even though the browser bars focus on the host's flat-tree descendants. The closest check stops at the shadow root and inert leaves layout intact.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: DOM ancestor check for flat-tree inertness
- confidence: sure

## Focus subscribers retain the old target when an SVG control takes focus
- where: packages/ui/src/createDomFocusScope.ts:106 (subscribeFocus)
- scenario: Focus a button in the scope, then focus an SVG element with tabindex in the same root. The focused getter becomes null, but focusout suppresses null because the SVG element is contained, and focusin ignores it because it is not HTML.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: exit detection uses containment alone
- confidence: sure

## Font measurement treats quoted family names as CSS keywords or functions
- where: packages/ui/src/createDomMeasureEnv.ts:39 (cssFamilyList)
- scenario: An element computes font-family: "monospace", Arial. The DOM looks for the named face and then tries Arial, but the measurement shorthand switches to generic monospace. A quoted name such as "Demo(Regular)" instead becomes a bare CSS function and can leave the shared canvas using its preceding font.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomMeasureEnv.ts, packages/font/src/cssFamily.ts
- size: function
- cause: reserialization loses quoted-token identity
- confidence: sure

## A checked radio outside the scope leaves an extra Tab stop inside it
- where: packages/ui/src/createDomFocusScope.ts:41 (oneRadioPerGroup)
- scenario: A form wraps a scope containing an unchecked Size radio and also contains a checked Size radio outside that scope. The browser uses the checked member as the group's Tab stop. The scope can instead move focus to its unchecked member because it builds the group from scoped candidates alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: radio group membership truncated at the scope boundary
- confidence: likely

## Cursor proof samples overflow their cells in narrow story panes
- where: packages/ui/src/cursors/cursors.stories.module.css:38 (grounds)
- scenario: Open AtProofSize in a 320px story pane. The wrapper padding leaves 272px for a cell, but its centered grounds row needs 350px for three 96px images, their padding, and the border. The left sample extends past the pane's left edge, taking part of the proof comparison out of view.
- evidence: read
- severity: low
- fix: packages/ui/src/cursors/cursors.stories.module.css
- size: line
- cause: responsive grid track around fixed-width samples
- confidence: sure

## Slotted content in a closed shadow tree skips its layout ancestors
- where: packages/ui/src/drawnParentOf.ts:4 (drawnParentOf)
- scenario: Put a light-DOM overlay container into the slot of a closed shadow root, with a transformed clipping wrapper around the slot. The container's assignedSlot getter returns null for the closed root. The ancestor walk in overlayFrame jumps directly to the host and misses the containing block and clipping wrapper used by the browser.
- evidence: read
- severity: low
- fix: packages/ui/src/drawnParentOf.ts, packages/ui/src/overlays/overlayFrame.ts, packages/ui/src/overlays/blockFrame.ts
- size: design
- cause: closed shadow assignment is opaque to the DOM walk
- confidence: sure

## Files read

packages/ui/src/alongTrack.ts
packages/ui/src/byRank.ts
packages/ui/src/color/ColorRamp.stories.module.css
packages/ui/src/color/ColorRamp.stories.tsx
packages/ui/src/createDomFocusScope.ts
packages/ui/src/createDomMeasureEnv.ts
packages/ui/src/cursors/cursors.stories.module.css
packages/ui/src/cursors/cursors.stories.tsx
packages/ui/src/dlog.ts
packages/ui/src/drawnParentOf.ts
packages/ui/src/dropTarget.ts
packages/ui/src/focusNear.ts
packages/ui/src/fontCascade.fixtures.tsx
packages/ui/src/handles.ts
packages/ui/src/holdPointer.ts

<!-- done: 7 findings, files read: 15 -->
