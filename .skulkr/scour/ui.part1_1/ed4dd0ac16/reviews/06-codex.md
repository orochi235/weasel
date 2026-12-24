## Invalid contenteditable values introduce tab stops
- where: packages/ui/src/createDomFocusScope.ts:22 (isEditingHost)
- scenario: A div with contenteditable="inherit" outside an editing host is included in tabOrder as a zero-index editing host, although the browser treats the invalid value as inherited and the div is not editable or tabbable.
- evidence: read
- severity: low
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: attribute presence substituted for effective editability
- confidence: sure

## Focusing an SVG element leaves the focus subscriber on the old HTML target
- where: packages/ui/src/createDomFocusScope.ts:106 (subscribeFocus)
- scenario: A button in the scope has focus, then a sibling SVG element with tabindex receives focus through native Tab or focus(). The outgoing event is ignored because the destination is contained, and the incoming event is ignored because its target is SVG. focused now reads null but the subscriber never hears that the button lost scope focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: containment test differs from the focus target contract
- confidence: sure

## Measuring a quoted generic family uses the browser generic instead
- where: packages/ui/src/createDomMeasureEnv.ts:39 (cssFamilyList)
- scenario: A themed element uses font-family: "system-ui", Arial to select a named face with Arial as fallback. family() returns the computed list, but text() strips the quotes around "system-ui" and emits the system-ui keyword. The measurement can use a different face and produce a different width from the DOM label.
- evidence: read
- severity: low
- fix: packages/font/src/cssFamily.ts, packages/ui/src/createDomMeasureEnv.ts
- size: design
- cause: decoded family names discard the distinction between strings and keywords
- confidence: sure

## Radio groups split by the focus scope gain a false tab stop
- where: packages/ui/src/createDomFocusScope.ts:78 (createDomFocusScope)
- scenario: A form places an unchecked named radio inside the scoped div and its checked same-name sibling outside the div. The scoped order includes the unchecked radio and moveFocus can focus it directly. Browser Tab skips it because the checked member owns the group's tab stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: radio grouping starts after scope filtering
- confidence: sure

## The cursor proof sheet clips its samples in a narrow preview
- where: packages/ui/src/cursors/cursors.stories.module.css:24 (.sheet)
- scenario: Open AtProofSize in a 320px preview. After the wrapper padding the single grid track is 272px wide, while the unwrapped comparison row requires 350px. The row cannot fit and overflows the preview horizontally, so all three grounds cannot be inspected together.
- evidence: read
- severity: low
- fix: packages/ui/src/cursors/cursors.stories.module.css
- size: function
- cause: the grid track shrinks but its sample row has a fixed intrinsic width
- confidence: sure

## A shadow-root scope lists controls under an inert host
- where: packages/ui/src/createDomFocusScope.ts:32 (isTabbable)
- scenario: Put a scoped div with a button in a custom element's shadow root, then mark the host inert while a modal is open. The button remains rendered and closest cannot cross to the host, so tabOrder still lists it even though browser focus cannot reach it.
- evidence: read
- severity: medium
- fix: packages/ui/src/createDomFocusScope.ts
- size: function
- cause: inert ancestry uses DOM ancestors instead of flat-tree ancestors
- confidence: sure

## Explicitly focused document body is treated as lost focus
- where: packages/ui/src/focusNear.ts:19 (focusIsNowhere)
- scenario: A page gives its body tabindex="-1" and intentionally focuses it as a fallback while removing a focused list row. useRemovedRowFocus sees body as nowhere and can move focus back into the list, overriding the explicit fallback.
- evidence: read
- severity: low
- fix: packages/ui/src/focusNear.ts
- size: line
- cause: the activeElement body fallback is conflated with explicitly focused body
- confidence: likely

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
