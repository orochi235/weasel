## Focus scope loses active focus and radio grouping in an iframe
- where: packages/ui/src/createDomFocusScope.ts:56 (createDomFocusScope)
- scenario: Parent code creates a scope over a same-origin iframe's toolbar and focuses its first button → `focused` returns null and moving next can refocus the first button. The same realm mismatch suppresses focus-in notifications, emits null when focus moves between iframe controls, and skips grouping iframe radios. The scope should read, report and advance the iframe's own focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM type checks use the caller's realm
- confidence: sure

## Plain contenteditable editors are missing from Tab order
- where: packages/ui/src/createDomFocusScope.ts:16 (tabIndexOf)
- scenario: A toolbar scope contains a button, a top-level `<div contenteditable="true">` editor with no explicit tabindex, and another button → the editor matches the selector but its reflected `tabIndex` is -1, so moving next skips a native sequential focus stop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reflected tabindex omits editing-host focusability
- confidence: sure

## Moving from a programmatically focused radio can stop on the same group again
- where: packages/ui/src/createDomFocusScope.ts:81 (moveFocus)
- scenario: Programmatically focus the unchecked first radio of a group whose second radio is checked, with a button after the group → moving next lands on the second radio. Moving focus from a radio should skip the other members of its group and reach the button.
- evidence: read
- severity: low
- fix:
- size: function
- cause: current radio is resolved by element identity instead of group identity
- confidence: likely

## A closed details element with tabindex is excluded from its own Tab order
- where: packages/ui/src/createDomFocusScope.ts:9 (inClosedDetails)
- scenario: A scope contains a rendered `<details tabindex="0">` collapsed by the user → the visibility walk starts at the details element itself and rejects it because it is outside its own summary. Collapsing should only exclude its hidden contents, leaving the explicitly focusable container reachable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closed-ancestor check includes the target itself
- confidence: sure

## DOM measurement throws for elements in documents without a window
- where: packages/ui/src/createDomMeasureEnv.ts:12 (createDomMeasureEnv)
- scenario: A caller prepares an element in a document made with `document.implementation.createHTMLDocument()` before mounting it → creating its measurement environment dereferences a null `defaultView` before it can return any token or text measurements.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nullable owner window asserted present
- confidence: sure

## Positive tabindex can make focus skip the next element after a programmatic focus stop
- where: packages/ui/src/createDomFocusScope.ts:81 (moveFocus)
- scenario: Render a focusable div with tabindex=-1, then an ordinary button, then a button with tabindex=1. Focus the div with `scope.focus()` and call `moveFocus('next')` → the positive-tabindex button is encountered first in the sorted array and wins the DOM-position check. Sequential navigation from the excluded div should start at its DOM position and reach the ordinary button immediately after it.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/tabOrder.ts, if the out-of-order scan is fixed in the shared helper
- size: function
- cause: document-order search over a tabindex-sorted array
- confidence: likely

## Focus scope cannot track a button inside a shadow root
- where: packages/ui/src/createDomFocusScope.ts:55 (createDomFocusScope)
- scenario: A web component creates a scope on a div containing two buttons inside its shadow root → `moveFocus('next')` focuses each button while `doc.activeElement` reports the shadow host. Each focus attempt is treated as failed, so the method returns null with the second button actually focused. The scope should report and advance the focus within the shadow root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus is read from the outer document
- confidence: sure

## The cursor rotations grid overflows narrow previews
- where: packages/ui/src/cursors/cursors.stories.module.css:86 (Rotations grid)
- scenario: Open the Rotations story in a 375px-wide preview → its eight columns each need at least the 48px image width and are separated by seven 8px gaps, so the grid needs at least 440px even before the wrapper padding. Some samples lie beyond the viewport instead of wrapping to another row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed column count with intrinsic image minimums
- confidence: sure

## A row gap after a subtree ignores the horizontal drop level
- where: packages/ui/src/dropTarget.ts:58 (resolveDrop)
- scenario: Give an expanded group a last child ending at y=40 and put the next top-level row at y=50. Use a positive indent and keep the pointer at the child level. At y=39, the target is after the child inside the group. At y=41, still below that subtree and before the next row, the target jumps to the top level regardless of x. The gap should preserve the documented choice of depth from x.
- evidence: read
- severity: low
- fix:
- size: function
- cause: between-row path bypasses depth resolution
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
