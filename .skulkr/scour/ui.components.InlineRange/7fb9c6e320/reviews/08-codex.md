## The fill can keep pointing the old way after a hidden slider is shown
- where: packages/ui/src/components/InlineRange/rangeFlow.ts:57 (useRangeFlow)
- scenario: Mount a left-to-right range, hide its containing panel with CSS display:none, then switch the panel to right-to-left while hidden and show it again without rendering the range. The native thumb follows the new direction, but the fill and marks keep their old direction because the border-color transition does not run across the hidden interval. A caller setting transition:none through the documented native style prop similarly leaves stylesheet-only flow changes undetected.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: computed-flow invalidation depends on a CSS transition
- confidence: likely

## A key held across a temporary hold can commit an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:219 (hold)
- scenario: Start an unset range at its minimum, press Home without releasing it, and have the parent turn readOnly on and then off before keyup. Home emits no native value event and focus stays on the reachable range. The hold leaves the pending key armed, so releasing Home calls onValueChange and establishes a value after the hold should have ended the pending edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold never clears the pending in-place key
- confidence: sure

## A drag can commit a value outside the range after its bounds change
- where: packages/ui/src/components/InlineRange/rangeSession.ts:111 (letGo)
- scenario: Render a commit-only range with value 20 and max 100, drag to 80, then lower max to 50 while the pointer is still down. The browser clamps the displayed thumb to 50 as the max attribute changes, without an input event. Release without moving again. The session commits its last draft, 80, even though the final displayed value is 50. Changing the step mid-drag can likewise commit a value off the new grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release commits the cached draft without applying the current range constraints
- confidence: sure

## A vetoed pointer press can consume Escape
- where: packages/ui/src/components/InlineRange/rangeSession.ts:164 (onPress)
- scenario: Put an InlineRange with onValueChange in a dialog and use its native onMouseDown prop to prevent a particular mouse press from starting a slider edit. Keep the mouse down and press Escape. The session registered Escape on pointerdown, before the veto, so the key is swallowed even though the browser never started dragging and no edit can be canceled. The same veto is already honored when deciding whether to commit a no-motion click.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press veto is consulted only at click completion
- confidence: sure

## Disabling a surrounding fieldset leaves the slider edit active
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:46 (useRangeEdit)
- scenario: Start dragging an InlineRange inside an enabled fieldset and preview a value. Disable the fieldset through its React disabled prop while leaving the slider's props alone. The browser disables the slider, but the session still sees refuses=false and keeps the preview and press active. A release delivered to the document can commit the draft after the control became disabled, when it should have canceled and rolled the preview back.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx, packages/ui/src/components/InlineRange/rangeSession.ts
- size: design
- cause: edit eligibility only follows kit hold state and misses inherited native disabled state
- confidence: sure

## Files read

packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/rangeFlow.ts
packages/ui/src/components/InlineRange/rangeSession.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts

<!-- done: 5 findings, files read: 10 -->
