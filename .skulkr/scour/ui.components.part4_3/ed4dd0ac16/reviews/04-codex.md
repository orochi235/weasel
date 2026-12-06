## An emphasized link breaks when its URL contains an asterisk
- where: packages/ui/src/components/InlineMarkdown/parseInline.ts:30 (parseInline)
- scenario: `*See [pattern](https://example.com/a*b) for details*` → the asterisk in the URL closes the emphasis, so the link is never parsed. The complete link should appear inside the emphasis, with its URL intact.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: emphasis scanning does not skip complete link spans
- confidence: sure

## Range fill and marks run backward in RTL
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:108 (.filled)
- scenario: Put a default range at 25 with a 0.25 mark under an ancestor with `dir="rtl"` → the native thumb is one quarter of the way from the right, while the fill and mark still use the left as the start.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: custom painting uses physical left-to-right coordinates
- confidence: sure

## Fill uses the wrong step when the native input rejects the step string
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:46 (thumbValue)
- scenario: Render a range with `min={0} max={20} step="0xA" value={7}` → the browser uses the default step of 1 and places the thumb at 7, while JavaScript parses the string as 10 and paints the fill to 10.
- evidence: read
- severity: low
- size: function
- cause: JavaScript numeric coercion accepts a different grammar from HTML
- confidence: sure

## An unrelated pointer can finish a range edit
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)
- scenario: While dragging the range with one finger, tap and lift another finger on another part of the document → that finger's release commits the range and removes its drag listeners. Continuing to move the first finger opens a second edit for the same drag. An unrelated pointer cancellation can similarly cancel the drag.
- evidence: read
- severity: medium
- size: design
- cause: document listeners do not check the pointer ID that started the edit
- confidence: sure

## Moving focus during a range drag commits before release
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:104 (onBlur)
- scenario: Hold the mouse button down after changing the range and press Tab → blur commits the edit immediately. Further movement before mouseup can start another edit, so one drag can produce two commits.
- evidence: read
- severity: medium
- size: function
- cause: blur commits an edit even while its pointer is still down
- confidence: sure

## A ref change cancels an active range drag
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:91 (InlineRange)
- scenario: A controlled caller uses `onValueInput` to write the preview back and supplies an inline callback ref → the preview re-render changes the merged ref, so React detaches the old ref. Detaching cancels and restores the draft even though the same input is still mounted and the pointer is still down.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: the forwarded ref and the edit listener lifecycle share a ref callback
- confidence: sure

## A null adornment leaves an empty gap inside Input
- where: packages/ui/src/components/Input/Input.tsx:82 (Input)
- scenario: Pass `leadingAdornment={showIcon ? <Icon /> : null}` with `showIcon` false → Input renders an empty span and the flex gap still pushes the text inward. Omitting the adornment entirely leaves no gap. The trailing slot behaves the same way.
- evidence: read
- severity: low
- size: line
- cause: slot guards test only for undefined
- confidence: sure

## Changing the Jog story's index or playing control has no effect after mount
- where: packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)
- scenario: In the Steps story, change the index from 2 to 6 through Forge's prop controls → the readout stays at 3/9. Changing playing through the controls similarly leaves the Play/Pause button unchanged. The story replaces the live args with state initialized from the first render.
- evidence: read
- severity: low
- size: function
- cause: controls and the story's local state are not synchronized
- confidence: sure

## A long Jog caption shrinks the scrubber and shifts the readout
- where: packages/ui/src/components/Jog/Jog.module.css:24 (.caption)
- scenario: In a fixed-width straight Jog, switch from a short caption to a long beat caption → the caption uses its text width as its flex basis, so it competes with the scrubber for space before ellipsizing and shifts the readout. The Steps story describes the caption as unable to shove the row.
- evidence: read
- severity: medium
- size: line
- cause: the caption has an intrinsic flex basis while the scrubber is shrinkable
- confidence: sure

## A range drag back to its starting value leaves the preview transaction open
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:50 (commit)
- scenario: Wire the callbacks to `useActionEdit`, drag from 5 to 8 and back to 5, then release → preview starts an action, but release calls neither `onValueChange` nor `onValueCancel`, so the action stays open. A no-op drag should close the preview transaction without committing an undo step.
- evidence: read
- severity: medium
- size: line
- cause: the no-op branch clears local edit tracking without settling the consumer's preview
- confidence: sure

## A range mounted in an iframe listens for drag completion in the parent
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)
- scenario: Portal a range into a same-origin iframe, press it, then move off the input and release over the iframe document with no pointer capture → the input's pointerup and the parent document's pointerup listener both miss the release. The fallback commit and listener cleanup are skipped, and the parent window's Escape listener cannot catch Escape inside the frame.
- evidence: read
- severity: medium
- size: function
- cause: listener targets use ambient document and window instead of the input's owner document and window
- confidence: sure

## InlineRange accepts defaultValue and produces a React warning
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:12 (InlineRangeProps)
- scenario: Render `<InlineRange value={20} defaultValue={10} />` → the public type accepts it and the spread sends both props to the native input, causing React's controlled/uncontrolled warning. The component always supplies a controlled value, so it should not offer the incompatible defaultValue prop.
- evidence: read
- severity: low
- size: line
- cause: the controlled range props inherit the native uncontrolled initializer
- confidence: sure

## Many unclosed keyboard shortcut tags make inline parsing quadratic
- where: packages/ui/src/components/InlineMarkdown/parseInline.ts:30 (parseInline)
- scenario: Parse a long line made by repeating `<kbd>` without a closing tag, such as pasted text containing literal opening tags → every opening invokes a fresh search to the end of the same line. Doubling the input roughly quadruples the search work instead of preserving the scanner's linear unmatched-mark behavior.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: failed shortcut-closing searches are not shared across positions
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
<!-- done: 13 findings, files read: 16 -->
