## The editable story reports slider previews as committed changes
- where: packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:66 (Editable)
- scenario: Drag a space thumb in the default story and cancel. The story's onChange action receives the intermediate values and the restoration even though the gesture never commits. A completed drag can also report its final value through both callbacks. A supplied onInput action is shadowed by the wrapper.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the preview and commit props use the same reporting callback
- confidence: sure

## Focus in a scale never freezes its section
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:237 (Section)
- scenario: Use a value-based categorize callback to put spacing steps below 10px in Size and the rest in Other. While dragging a focused thumb across that boundary with onInput echoing the edit, the step moves sections immediately, potentially unmounting the slider mid-drag. Focus in a scale should preserve its section like focus in a row or swatch family.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: the Scale subtree has no group marker for useStillSections
- confidence: sure

## An ordinary step can display another section's generation rule
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:242 (Section)
- scenario: Put a generated dimension scale in Size and three ordinary durations with the same group in Motion. The durations independently qualify for a slider, and its base and rule controls regenerate the Size tokens while leaving the three displayed durations untouched. Ordinary steps should have no generation controls when the section contains none of the rule's steps.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/items.ts
- size: line
- cause: generator lookup ignores the item's token membership
- confidence: sure

## Canceling a rule preview can leave newly created overrides in place
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:154 (preview)
- scenario: Use the regenerating host in Scale.split.test.tsx with onScaleInput and onScaleChange but omit optional onInput. Drag the initially unoverridden 4px factor step and press Escape. The old rule is sent back, but regeneration writes both original values as overrides and the panel cannot clear them. Reset buttons remain after cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: rule-only preview callbacks cannot express restoration of original override state
- confidence: sure

## Dragging a factor thumb to the right can commit a smaller amount
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:115 (placed)
- scenario: Use a base of 1000ms and factors 0.001, 0.00111 and 0.0012, yielding 1ms, 1.11ms and 1.2ms. Drag the middle thumb right to the 1.14ms grid position. The factor rounds from 0.00114 to 0.0011, committing 1.1ms, so the thumb ends up to the left of where it started. The rule can represent 1.14ms with the exact factor, as refitScale's fallback demonstrates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/tokenTypes.ts
- size: function
- cause: unconditional factor rounding uses a different grid from the track
- confidence: sure

## A shadow with a negative blur radius is inferred as a shadow
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:212 (isShadow)
- scenario: A token with omitted type and value `0 1px -2px black` is placed in Depth as a shadow even though the third length is an invalid blur radius. Negative offsets and spread are valid, so the sign check belongs specifically on the third length.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: validation counts lengths without checking the blur radius
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/amountGrid.ts
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/items.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts
packages/ui/src/components/TokenPanel/useScaleEdits.ts
packages/ui/src/components/TokenPanel/useStillSections.ts

<!-- done: 6 findings, files read: 11 -->
