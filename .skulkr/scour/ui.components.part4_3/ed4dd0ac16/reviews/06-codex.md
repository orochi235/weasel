## A second touch can finish the first touch's range edit
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)
- scenario: Drag a range with one finger, then lift a second finger elsewhere in the document while the first is still down. The document listener commits the first finger's preview and removes the drag listeners. The active finger should retain ownership through its release or cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer sessions have no pointer identity
- confidence: sure

## Range blur commits a drag before its pointer is released
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:104 (onBlur)
- scenario: Start a drag inside a dialog, then move focus with Tab while the mouse button is still down. The range commits its intermediate value on blur and clears the edit, so an Escape at the new focus cannot undo that preview. The range's documented drag edit lasts through release and can be canceled before then.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blur closes active pointer edits
- confidence: sure

## A drag back to the displayed starting step can commit despite making no change
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:49 (commit)
- scenario: Render a commit-only range at value 37 with step 10. The native thumb starts at 40. Drag it to 50, back to 40, and release. The hook compares 40 with raw prop 37 and calls onValueChange, creating a commit for a drag that ended at the same displayed step.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: the change comparison uses an unsanitized start value
- confidence: sure

## Range fill and marks are reversed in right-to-left layouts
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:109 (.filled)
- scenario: In a Hebrew or Arabic layout, render a native range at 25 with a mark at 0.25. Its thumb is near the right, where the minimum is, but the fill and the mark are painted from the left. The fill edge and mark should coincide with the thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: paint uses physical left-to-right coordinates
- confidence: sure

## The range fill interprets valid uppercase ANY as a step of one
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:46 (thumbValue)
- scenario: Render value 37.5 with step="ANY". The native range treats the case-insensitive keyword as an unrestricted step, but the fill rounds to 38. The fill edge should track the native thumb.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive comparison of the step keyword
- confidence: sure

## An inline forwarded ref can cancel a range edit on its first preview
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:91 (InlineRange)
- scenario: A parent passes `ref={node => { input.current = node; }}` and updates its controlled value in onValueInput. The first move rerenders the parent with a fresh ref function. React detaches the old merged ref, which invokes the internal listener teardown and calls onValueCancel while the user is still dragging the same input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: external ref changes tear down the internal edit attachment
- confidence: sure

## Range drag listeners attach to the wrong document when portaled into an iframe
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)
- scenario: Portal a range from the main React tree into a same-origin iframe. During a drag, Escape in the iframe never passes through the parent window capture listener, so an iframe dialog listening in capture can close before the range's input-level handler runs. The range should intercept Escape in its own window while the drag is active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag listeners use global document and window
- confidence: sure

## Clicking inside the visible Input frame can leave the textbox unfocused
- where: packages/ui/src/components/Input/Input.tsx:81 (Input)
- scenario: Click the left inset of a standalone textbox or the empty space above its text. The painted border and background belong to a plain div, and its padding and flex centering leave parts of the visible field outside the native input. Those clicks do not place focus in the textbox.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Input/Input.module.css
- size: function
- cause: the painted field is larger than the interactive input
- confidence: sure

## Jog story controls for index and playing only apply on mount
- where: packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)
- scenario: Open the Steps story and change the index or playing argument in Forge after mount. useLive keeps the initial values in local state and overwrites both incoming args, so the readout or Play/Pause state ignores the control change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story args are copied into state once and shadowed on render
- confidence: sure

## Files read

packages/ui/src/components/InlineMarkdown/parseInline.ts
packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts
packages/ui/src/components/Input/Input.module.css
packages/ui/src/components/Input/Input.stories.module.css
packages/ui/src/components/Input/Input.stories.tsx
packages/ui/src/components/Input/Input.tsx
packages/ui/src/components/Input/index.ts
packages/ui/src/components/Jog/Jog.module.css
packages/ui/src/components/Jog/Jog.stories.module.css
packages/ui/src/components/Jog/Jog.stories.tsx
packages/ui/src/components/Jog/Jog.tsx

<!-- done: 9 findings, files read: 16 -->
