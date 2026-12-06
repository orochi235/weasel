## A delimiter in a link address can close the surrounding emphasis
- where: packages/ui/src/components/InlineMarkdown/parseInline.ts:30 (parseInline)
- scenario: Parse `*[details](api*ref)*`. The outer scan ends the emphasis at the asterisk inside the relative address, and the recursive parse sees only the incomplete link `[details](api`. The expected output is an emphasized link to `api*ref`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: emphasis scanning treats link destinations as ordinary text
- confidence: sure

## A second pointer can finish the active range drag
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)
- scenario: Drag a range with one finger, then lift or have the browser cancel another finger elsewhere on the page while the first is still down. The document listeners commit or cancel the range's edit and remove its Escape listener. Only the pointer that started the range drag should end it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release and cancellation handlers ignore pointer identity
- confidence: sure

## Escape cancellation can be reopened by the native change after release
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:79 (onRelease)
- scenario: Start at 5, drag to 9, press Escape, and release on a browser that delivers a final change with a different thumb value after pointerup. Release discards the canceled edit without guarding the trailing change, so onChange can preview and commit it as a new edit. Escape should cancel the entire drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release clears cancellation before the trailing native event
- confidence: likely

## A range can commit a drag that returns to its displayed starting value
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:90 (InlineRange)
- scenario: Set value to 4.2 with step 1. The thumb starts at 4. Drag to 6 and back to 4. The edit compares the final DOM value with raw prop 4.2 and commits 4 even though the displayed selection returned to its starting stop.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: no-op detection compares native and unsanitized values
- confidence: sure

## The range fill accepts step syntax the browser rejects
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:46 (thumbValue)
- scenario: Pass step="0x10" and value={17}. JavaScript treats the step as 16 and paints the fill to 16, while native range uses its default step of 1 and positions the thumb at 17. The fill should track the same value as the browser.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JavaScript number coercion differs from the HTML step parser
- confidence: sure

## Range fill and marks stay left-to-right in an RTL field
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:109 (.filled)
- scenario: In an RTL panel, a 25% native thumb is near the right and the 25% mark and fill endpoint are near the left. The accent should start at the right, and the mark and fill edge should meet the thumb.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: paint coordinates and gradient direction are fixed to LTR
- confidence: sure

## Changing a forwarded ref cancels a drag while the range stays mounted
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:91 (InlineRange)
- scenario: A previewing parent writes onValueInput back into state and passes an inline callback ref. The first preview rerenders the parent and changes the merged ref. React detaches the old callback, which runs the range edit teardown and fires onValueCancel even though the same input is still under the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: edit lifetime is tied to forwarded callback identity
- confidence: sure

## Clicking inside the visible Input frame can miss the text field
- where: packages/ui/src/components/Input/Input.tsx:81 (Input)
- scenario: Click in the vertical space above the text or in the horizontal padding inside the bordered field. The frame is a flex div with a centered intrinsic-height input, so a click in those areas lands on the div and does not focus the input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Input/Input.module.css
- size: function
- cause: the focusable input covers only part of its visual frame
- confidence: sure

## Input frame styling reaches inputs inside adornments
- where: packages/ui/src/components/Input/Input.module.css:8 (.frame input)
- scenario: Pass an independently styled native input in a trailing adornment. It picks up the outer field's zero padding and shared frame rules that strip its border, background and outline. The adornment slot should preserve the nested input's own styling.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: descendant selector matches inputs inside adornment slots
- confidence: sure

## Jog stories ignore edits to the index and playing args
- where: packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)
- scenario: Open Steps or AlongTopRim and change the index or playing arg on the mounted story. The returned props overwrite the updated args with local state initialized only at mount, so the readout or play icon stays at the old state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live story state reads changing args only as initializers
- confidence: sure

## An empty caption still takes space away from the Jog scrubber
- where: packages/ui/src/components/Jog/Jog.tsx:152 (jogParts)
- scenario: Pass caption={showCaption && hasCaption} when both flags are true, or pass an empty mapped caption array. React has no caption content to draw, but Jog adds an empty caption span. The straight flex row adds a gap and the curved layout deducts a gap from the run available to the scrubber.
- evidence: read
- severity: low
- fix:
- size: line
- cause: caption presence check accepts React nodes that draw nothing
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

<!-- done: 11 findings, files read: 16 -->
