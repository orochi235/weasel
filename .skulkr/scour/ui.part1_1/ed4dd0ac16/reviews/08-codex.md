## Focus subscribers miss the move from an HTML control to an SVG target
- where: packages/ui/src/createDomFocusScope.ts:104 (subscribeFocus)
- scenario: Tab from a button to an SVG element with tabindex inside the same root. The scope's focused getter becomes null because SVG is outside its target type. The outgoing event is suppressed because the SVG is contained by the root, and the incoming event is ignored because it is SVG. Subscribers keep the previous button.
- evidence: read
- severity: medium
- size: line
- cause: containment test omits target type
- confidence: sure

## Invalid contenteditable values create phantom tab stops
- where: packages/ui/src/createDomFocusScope.ts:7 (EDITABLE)
- scenario: An editor wrapper uses contenteditable="false" and contains a child with contenteditable="False". HTML treats the child value as false, but the case-sensitive selector admits it and isEditingHost assigns it a zero tab index. The scope's tabOrder lists a target the browser skips. The same occurs with an invalid value such as "inherit" outside any editing host.
- evidence: read
- severity: low
- size: function
- cause: attribute selector substitutes for enumerated editing state
- confidence: sure

## An inert shadow host leaves its controls in the scope's tab order
- where: packages/ui/src/createDomFocusScope.ts:32 (isTabbable)
- scenario: Mount a scope with buttons in a custom element's shadow root, then make the host inert while a modal is open. The buttons remain rendered, and closest stops at the shadow boundary, so tabOrder still reports controls the browser excludes.
- evidence: read
- severity: medium
- size: function
- cause: light DOM ancestor lookup for inherited inertness
- confidence: sure

## A quoted font name matching a generic measures in the generic family
- where: packages/ui/src/createDomMeasureEnv.ts:40 (cssFamilyList)
- scenario: A themed host declares a custom font called "System-UI" with @font-face and selects it with font-family: "System-UI", sans-serif. The element renders in that font. The measurement helper drops the quotes and serializes the name as a bare generic, so button and menu sizing use the platform UI font's metrics.
- evidence: read
- severity: low
- size: function
- cause: parsing discards whether a family was quoted
- confidence: sure

## An outdented drop draws its indicator above the rows the pointer is below
- where: packages/ui/src/dropTarget.ts:87 (gapAfter)
- scenario: With an expanded top-level folder and two children, drag over the lower half of the last child at the top-level indent. The resolver correctly targets the slot after the folder and its subtree, but returns the folder's row ID for the after marker. The indicator belongs below the last child at the top-level indent.
- evidence: read
- severity: medium
- fix: packages/ui/src/dropTarget.ts, packages/ui/src/components/Tree/Tree.tsx
- size: design
- cause: insertion depth and indicator row share one anchor
- confidence: likely

## Proof-size cursor samples clip in a narrow preview
- where: packages/ui/src/cursors/cursors.stories.module.css:38 (.grounds)
- scenario: Open AtProofSize in a 320px-wide preview. After the wrapper padding, the grid track is 272px wide. The three fixed 96px images already need 288px before ground padding and borders. The fixed-size comparison strip overflows its column, and its overflow rule clips the samples if the strip shrinks.
- evidence: read
- severity: low
- size: function
- cause: fixed sample dimensions inside a responsive grid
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

<!-- done: 6 findings, files read: 15 -->
