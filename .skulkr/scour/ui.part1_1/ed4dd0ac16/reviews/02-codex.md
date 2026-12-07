## Focus tracking fails for a scope in a same-origin iframe
- where: packages/ui/src/createDomFocusScope.ts:56 (createDomFocusScope)
- scenario: Call the factory from a parent window with a root containing two buttons from an iframe. A button can take focus, but the parent's HTMLElement constructor rejects the iframe's active element, so focused stays null and successive forward steps keep returning the first button. The same cross-realm checks suppress focus-in notifications, misclassify an in-scope related target as outside, and leave iframe radios ungrouped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambient DOM constructors used for another document
- confidence: sure

## Tab traversal skips a plain contenteditable editor
- where: packages/ui/src/createDomFocusScope.ts:20 (isTabbable)
- scenario: Put a top-level div with contenteditable="true" and no tabindex between two buttons. Native Tab includes that editing host despite its tabIndex getter returning -1. The selector finds it, but the filter drops it, so moveFocus skips the editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tabIndex getter treated as the native focusability decision
- confidence: sure

## A scope rooted inside a shadow tree cannot track or advance focus
- where: packages/ui/src/createDomFocusScope.ts:55 (createDomFocusScope)
- scenario: Put a scope root with two buttons inside an open shadow root. Focusing either button makes document.activeElement the shadow host. The scope's focus call returns false after moving DOM focus, and its forward traversal tries both buttons, reports null, and leaves the last button focused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document focus queried instead of the containing tree root
- confidence: sure

## Focus traversal can restart the positive-tabindex segment after a radio entry
- where: packages/ui/src/createDomFocusScope.ts:81 (createDomFocusScope.moveFocus)
- scenario: In DOM order put two unchecked radios of one name, a button with tabindex="1", and a default button. Move backward from the default button to enter the group at the second radio, then forward. The forward list omits that radio and the document-position fallback selects the positive-tabindex button, which precedes the whole radio group in sequential order. Forward should leave the group for the default button.
- evidence: read
- severity: low
- fix: packages/ui-input/src/tabOrder.ts
- size: function
- cause: document-position fallback applied to an order sorted by tabindex
- confidence: sure

## Keyboard-focusable image-map links disappear from the tab order
- where: packages/ui/src/createDomFocusScope.ts:21 (isTabbable)
- scenario: With a visible image using a map containing an area with href, the area is a native keyboard stop. Its clickable region comes from the image, so the area itself has no layout box and the browser checkVisibility used by isRendered rejects it. The scope skips the mapped link.
- evidence: read
- severity: low
- fix: packages/ui/src/isRendered.ts
- size: function
- cause: box visibility applied to an image-map area
- confidence: likely

## Creating a measure environment for an inert document throws
- where: packages/ui/src/createDomMeasureEnv.ts:12 (createDomMeasureEnv)
- scenario: Pass an element in an HTML document built with document.implementation.createHTMLDocument while preparing detached UI. Its ownerDocument has no defaultView, so construction throws before a caller can ask for default tokens or measure text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked ownerDocument.defaultView
- confidence: sure

## Adjacent proof-size cursor samples overlap
- where: packages/ui/src/cursors/cursors.stories.module.css:62 (proof)
- scenario: Give AtProofSize a 660px-wide grid. It fits two columns of 324px after the 12px gap, but the three 96px images with 10px padding on both sides and a shared border require 350px. The centered samples extend into adjacent cells and overlap, compromising the three-background comparison.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimum proof column narrower than a proof sample
- confidence: sure

## The cursor rotation grid overflows narrow previews
- where: packages/ui/src/cursors/cursors.stories.module.css:86 (angles)
- scenario: Open Rotations in a 375px-wide preview. Its eight columns require at least eight 48px images and seven 8px gaps, or 440px before the wrapper's padding. The fixed column count forces horizontal overflow instead of wrapping the samples into the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed column count with intrinsic image widths
- confidence: sure

## An SVG tab stop takes focus but the scope reports no focused target
- where: packages/ui/src/createDomFocusScope.ts:63 (createDomFocusScope.orderFor)
- scenario: Place a rendered svg with tabindex="0" between two buttons. The tabindex selector admits it as an HTMLElement at compile time. A forward move from the first button can focus and return the SVG, but the focused getter rejects it because it is an SVGElement. The next forward move restarts at the first button and focus subscribers never hear that the SVG took focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab candidates and focus tracking accept different DOM types
- confidence: sure

## Files read

packages/ui/src/alongTrack.ts
packages/ui/src/byRank.ts
packages/ui/src/color/ColorRamp.stories.module.css
packages/ui/src/color/ColorRamp.stories.tsx
packages/ui/src/createDomFocusScope.ts
packages/ui/src/createDomMeasureEnv.ts
packages/ui/src/cssPx.ts
packages/ui/src/cursors/cursors.stories.module.css
packages/ui/src/cursors/cursors.stories.tsx
packages/ui/src/dlog.ts
packages/ui/src/dropTarget.ts
packages/ui/src/fontCascade.fixtures.tsx
packages/ui/src/handles.ts

<!-- done: 9 findings, files read: 13 -->
