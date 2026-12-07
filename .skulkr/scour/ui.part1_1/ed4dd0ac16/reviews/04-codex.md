## Focus inside an iframe is invisible to the scope
- where: packages/ui/src/createDomFocusScope.ts:56 (focusedIn), packages/ui/src/createDomFocusScope.ts:89 (subscribeFocus), packages/ui/src/createDomFocusScope.ts:28 (oneRadioPerGroup)
- scenario: Create a scope over a same-origin iframe's body from the parent application. Focusing an iframe button can return true while focused stays null, focus subscribers miss the button, and moveFocus starts over. Radio groups in the iframe also produce multiple stops. The scope should use the iframe's DOM constructors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM instanceof checks use the caller's realm
- confidence: sure

## Focus inside an open shadow root appears to fail
- where: packages/ui/src/createDomFocusScope.ts:55 (focusedIn), packages/ui/src/createDomFocusScope.ts:60 (focusEl)
- scenario: Pass a div inside an open shadow root containing two buttons. scope.focus(first) visibly focuses it but returns false and scope.focused is null because document.activeElement is the host. moveFocus can focus both buttons in succession and return null. The scope should track and report the focused button within its own root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: activeElement read from the document instead of the target's tree root
- confidence: sure

## A tabbable SVG can take focus while the scope reports no target
- where: packages/ui/src/createDomFocusScope.ts:63 (orderFor), packages/ui/src/createDomFocusScope.ts:56 (focusedIn), packages/ui/src/createDomFocusScope.ts:89 (subscribeFocus)
- scenario: Place a rendered SVG with tabindex="0" inside the scope as its only stop. moveFocus can return the SVG and leave it focused, but focused reads null, focus(null) cannot blur it, and subscribers never receive it. The same focus target should be recognized by all scope operations.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selector admits SVG targets while runtime guards accept only HTML
- confidence: sure

## Editing hosts with implicit tab stops are filtered out
- where: packages/ui/src/createDomFocusScope.ts:17 (tabIndexOf)
- scenario: Put a top-level contenteditable div with no tabindex between two buttons. Browsers tab to the editing host even though its tabIndex property can read -1. The selector finds it, then the filter drops it, so moveFocus jumps directly between the buttons.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit focusability inferred solely from tabIndex for editing hosts
- confidence: likely

## Moving focus from a script-focused element can jump into the positive tabindex tier
- where: packages/ui/src/createDomFocusScope.ts:81 (moveFocus)
- scenario: In DOM order, place a tabindex="-1" heading, an ordinary button, and a tabindex="2" button. Focus the heading programmatically and move next. The search chooses the last button because it follows the heading and comes first in the sorted array, skipping the ordinary button immediately following the nonsequential starting point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document-order fallback searches a mixed tabindex order
- confidence: likely

## A legal escaped CSS font family measures under a different name
- where: packages/ui/src/createDomMeasureEnv.ts:24 (createDomMeasureEnv.text)
- scenario: Pass String.raw`\41 rial` as the FontSpec family. CSS interprets the unquoted identifier as Arial. The helper turns it into a quoted string with a doubled backslash, so the canvas looks for a family literally named \41 rial and can measure a fallback font instead of Arial.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS family list passed through a helper that treats a single unquoted entry as a raw family name
- confidence: sure


## Adjacent cursor proof tiles cover each other at common gallery widths
- where: packages/ui/src/cursors/cursors.stories.module.css:57 (.proof)
- scenario: AtProofSize draws three 96px images with 20px horizontal padding each, plus a 2px frame, giving each centered comparison a width of 350px. With a 660px-wide grid, it fits two 324px columns separated by 12px. The 350px comparisons then overlap by 14px, hiding part of a neighboring proof tile.
- evidence: read
- severity: low
- fix:
- size: line
- cause: proof track minimum is smaller than its fixed-width comparison
- confidence: sure

## Cursor rotations overflow narrow preview panes
- where: packages/ui/src/cursors/cursors.stories.module.css:86 (.angles)
- scenario: Open Rotations in a 400px-wide preview. Eight 48px images and seven 8px gaps require at least 440px before the wrapper's padding. The grid overflows and the later angles disappear beyond the preview edge unless the viewer scrolls horizontally. The angles should wrap into the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed column count with intrinsic image widths
- confidence: sure

## Row spacing cancels an indented drop below a subtree
- where: packages/ui/src/dropTarget.ts:58 (resolveDrop)
- scenario: An expanded group G has a last child whose row ends at y=40, followed by a root sibling whose row starts at y=50. Hold x one indent deep. At y=39 the drop appends inside G. At y=41, still in the gap below that subtree and at the same x, the drop targets the root before the sibling. The gap should use the same depth choice as the trailing band of the subtree's last child, while retaining the flat list's before-next behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: physical gap bypasses indentation resolution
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
