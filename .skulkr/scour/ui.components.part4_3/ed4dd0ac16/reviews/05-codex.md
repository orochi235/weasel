## Range fill and stop marks run opposite the thumb in RTL
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:29 (marksStyle)
- scenario: Put a 0–100 range at 25 with marks={[0.25]} inside dir="rtl". The native thumb sits toward the right, but the mark and the fill edge are positioned toward the left. The mark and the fill edge should meet the thumb, and the fill should start at the right.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: function
- cause: physical left-to-right paint coordinates
- confidence: sure

## A second pointer can end the first pointer's range edit
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)
- scenario: Drag a range with one finger, then lift another finger elsewhere in the document. The global pointerup commits the first finger's preview and removes the session listeners while the first finger is still down. Further movement can become a second edit, and a second finger's pointercancel can also cancel the first finger's edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release and cancel do not check pointer identity
- confidence: sure

## Range drag keeps document listeners after the control loses focus
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:104 (onBlur)
- scenario: Open a range edit with a pointer, then move focus programmatically while the pointer is still down. Blur commits early. After blur, the document and window handlers remain attached until an up/cancel reaches the document or the control unmounts. The edit should remain open until the owning pointer ends, or be canceled if blur ends the session.
- evidence: read
- severity: low
- fix:
- size: function
- cause: blur commits outside the pointer lifecycle
- confidence: sure

## Escape can cancel a range drag that then commits on release
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)
- scenario: Drag from 5 to 9, press Escape, then release in an event sequence where the browser sends the final native change after pointerup. If that change reports 9, the hook opens a new edit and commits 9 after it already restored 5 and called onValueCancel. The trailing change belongs to the canceled drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canceled release clears the edit without suppressing its trailing change
- confidence: sure

## Range fill uses a different step from the native input for uppercase ANY
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:46 (thumbValue)
- scenario: Set min={0}, max={1}, value={0.4}, and step="ANY". HTML treats ANY as the case-insensitive keyword and draws the thumb at 40%, while thumbValue snaps it to the default grid and paints the fill edge at 0%.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive keyword check
- confidence: sure

## InlineRange exposes defaultValue even though it always sets value
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:11 (InlineRangeProps)
- scenario: Pass value={25} and a defaultValue={10} from a shared input-props object. Both reach the native element, so React warns that the input has both value and defaultValue. The wrapper always supplies a controlled value and should exclude the uncontrolled initializer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited uncontrolled initializer is forwarded
- confidence: sure

## Strong text with emphasis at its end loses the nested emphasis
- where: packages/ui/src/components/InlineMarkdown/parseInline.ts:40 (parseInline)
- scenario: Parse `**bold *em***`. The outer match takes the first two trailing asterisks, so reparsing its body sees an unclosed emphasis span and renders `bold *em` in strong text with another literal asterisk after it. The trailing run should close the inner emphasis first and then the strong span.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: design
- cause: outer matching claims closing delimiters before nested matching
- confidence: sure

## An asterisk in a link destination can close surrounding emphasis
- where: packages/ui/src/components/InlineMarkdown/parseInline.ts:40 (parseInline)
- scenario: Parse `*see [the docs](./a*b)*`. The first asterisk in the destination closes the outer match, leaving a truncated, literal link in the emphasis and the rest of the address outside. The link should stay intact inside the emphasis.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: outer matching scans link destinations as markup
- confidence: sure

## Jog story controls for index and playing only affect the initial render
- where: packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)
- scenario: Open Steps and change the index or playing arg in Forge. The readout and Play/Pause state keep their previous values because the local state only reads those args at mount and then overrides them on every render. Changing the story controls should update the preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: args are captured once as local state initializers
- confidence: sure

## A stepped range commits after dragging back to its starting notch
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:39 (open)
- scenario: Render value={37} with min={0}, max={100}, and step={10}. The displayed start is 40. Drag to 50 and back to 40, then release. The hook compares the final native value 40 to the raw start 37 and calls onValueChange, even though the edit ended at the same notch.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: native step values compared with unsanitized starting prop
- confidence: sure

## A held range still calls native pointer and keyboard handlers
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:94 (InlineRange)
- scenario: Use onPointerUp to finish an interaction or onKeyUp to handle an arrow shortcut, then render the range read-only or disabled with a reason. Both callbacks still fire from the held input because they survive the REFUSED overlay. The held range promises to drop input, and the tested suppression for pointerdown and keydown should extend through their corresponding release events.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete handler override for held controls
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
