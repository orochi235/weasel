## A focus scope can report an invalid contenteditable attribute as a Tab stop
- where: packages/ui/src/createDomFocusScope.ts:23 (isEditingHost)
- scenario: A visible div with contenteditable="inherit" under a noneditable parent matches the selector and gets effective tab index zero. The browser treats that attribute as inherited and the div is not editable or tabbable, so tabOrder advertises a stop moveFocus skips.
- evidence: read
- severity: low
- size: function
- cause: editing host inferred from attribute presence
- confidence: sure

## A scoped Tab order treats an unchecked radio as the group stop when the checked radio is outside the scope
- where: packages/ui/src/createDomFocusScope.ts:53 (oneRadioPerGroup)
- scenario: A form holds two same-name radios, one inside the scoped panel and the checked one in another panel. The scope promotes the unchecked radio because it sees no checked member in its local candidates. The browser's radio group spans both panels and Tab skips the unchecked member.
- evidence: read
- severity: medium
- size: function
- cause: grouping only local candidates
- confidence: sure

## Focus subscribers miss the transition from an HTML control to a focusable SVG element
- where: packages/ui/src/createDomFocusScope.ts:105 (subscribeFocus)
- scenario: Focus moves from a button to an SVG element with tabindex="0" under the same root. The out handler sees an in-root destination and the in handler ignores SVG, so the subscriber retains the button while scope.focused reads null.
- evidence: read
- severity: medium
- size: function
- cause: exit handler ignores target type
- confidence: sure

## Canvas measurement loses the distinction between a quoted font name and a generic family
- where: packages/ui/src/createDomMeasureEnv.ts:39 (cssFamilyList)
- scenario: An app defines an @font-face named "system-ui" and sets font-family: "system-ui", sans-serif on a measured label. fontFamilies strips the quotes and isGenericFamily serializes it bare, so canvas measures the platform UI font while the DOM renders the named face.
- evidence: read
- severity: low
- size: function
- cause: quote provenance lost during font parsing
- confidence: sure

## Tab order includes controls in a shadow tree whose host becomes inert
- where: packages/ui/src/createDomFocusScope.ts:32 (isTabbable)
- scenario: A web component mounts the scope inside its shadow root and the app makes the host inert while a modal is open. The buttons still have layout boxes, and closest('[hidden], [inert]') stops at the shadow root. tabOrder keeps returning the buttons even though the browser excludes them from focus.
- evidence: read
- severity: medium
- size: function
- cause: inert ancestry checked in the DOM tree instead of the flat tree
- confidence: sure

## The proof-size cursor sheet overflows a narrow preview
- where: packages/ui/src/cursors/cursors.stories.module.css:38 (Sheet)
- scenario: Open AtProofSize in a 320px-wide preview. The grid track can narrow to the available width, but the centered grounds still has three 96px images, six 10px side paddings and two border pixels. The 350px strip extends past the track, leaving swatches outside the preview instead of keeping all three visible.
- evidence: read
- severity: low
- size: function
- cause: responsive track holds a fixed intrinsic-width strip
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
