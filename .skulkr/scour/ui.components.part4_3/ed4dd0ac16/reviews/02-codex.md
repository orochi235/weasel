## An asterisk in a link destination closes the surrounding emphasis
- where: packages/ui/src/components/InlineMarkdown/parseInline.ts:30 (parseInline)
- scenario: Parse `*See [results](/search?q=*.ts)*` → the outer emphasis stops inside the URL and the link never becomes a link token. The destination should remain intact and the result should be an emphasized phrase containing a link.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineMarkdown/inlineScan.ts
- size: function
- cause: delimiter scan walks into link destinations
- confidence: sure

## A canceled drag can commit when the native change arrives after pointerup
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)
- scenario: Start at 5, drag to 9, and cancel with Escape. Before lifting, drag farther so the native input moves again. If the browser dispatches its final change after pointerup, the release has dropped the canceled edit and left no echo marker, so the late change opens and commits a new edit. Escape should suppress the entire drag's commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation state cleared before native change
- confidence: sure

## A second pointer can end someone else's range drag
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)
- scenario: Hold a range with one finger, move it, then lift a second finger elsewhere in the document → the document pointerup commits the first finger's unfinished edit and removes Escape handling. Only the pointer that pressed the range should end that edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: terminal events ignore pointer identity
- confidence: sure

## Lost pointer capture leaves a range edit open
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:108 (useRangeEdit)
- scenario: A touch drag previews a value, then its capture is transferred to an overlay that stops propagation of pointerup → the range never sees a terminal event and its document and window listeners and edit stay active. Losing the range's capture should cancel and clean up the edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing lostpointercapture handling
- confidence: likely

## Filling and marking a right-to-left range uses left-to-right positions
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:27 (marksStyle)
- scenario: Set dir="rtl" on a range from 0 to 100 with value 25 and a mark at 0.25 → the native thumb is near the right, the mark near the left, and the accent starts at the left. The mark and fill edge should follow the native thumb in the resolved direction, including inherited direction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: function
- cause: physical left-to-right positioning
- confidence: sure

## An invalid native step string can snap the painted fill onto a different grid
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:44 (thumbValue)
- scenario: Render min=0, max=100, value=17, and step="0xA" → Number(step) yields 10, so the fill ends at 20. The native step attribute rejects hexadecimal syntax and falls back to 1, leaving the thumb at 17. Fill should follow the thumb.
- evidence: read
- severity: low
- fix:
- size: function
- cause: JavaScript number syntax used to parse a native attribute
- confidence: sure

## Blurring a range during a drag can split one drag into two commits
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:104 (onBlur)
- scenario: Drag from 5 to 8, then move focus programmatically to a companion field before lifting the pointer. The blur commits 8 and clears the edit. If the native drag continues to 10, its next input opens another edit and the release commits 10. The drag should commit once, at release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: blur settles a live pointer edit
- confidence: likely

## Range drag listeners attach to the wrong document for an iframe portal
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)
- scenario: Portal a range into a same-origin iframe, then begin a drag and press Escape while another element in that iframe has focus → the capture listener is on the parent window and the range's own listener never sees the event. Pointer releases outside the input in the iframe likewise miss the parent document fallback. The listeners should follow the input's document and window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global document and window used for element events
- confidence: sure

## An Input adornment can take the enclosing Field's label target
- where: packages/ui/src/components/Input/Input.tsx:82 (Input)
- scenario: Put an Input inside a labeled Field and give it a trailing adornment containing a compact Select with its own visible label → the Select's field hook claims no target for the outer label. That claim overrides the Field's fallback target, so clicking the outer label no longer focuses the text input. The adornment should have its own field semantics.
- evidence: read
- severity: low
- fix:
- size: function
- cause: adornments inherit the primary input's field scope
- confidence: sure

## Jog stories switch to Pause without advancing
- where: packages/ui/src/components/Jog/Jog.stories.tsx:15 (useLive)
- scenario: Click Play in the Steps or Beats story and wait → the button changes to Pause, but the index and scrubber stay where they were. The story should advance while playing and settle at its endpoint so it shows how to wire the controlled transport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: story toggles playback state without driving the index
- confidence: sure

## Live Jog stories ignore index and playing arg updates
- where: packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)
- scenario: Change index or playing in the story controls after the preview mounts → Jog keeps the old local state because the args only seed useState and the return object overwrites them. The controls should update the preview even after a user has interacted with it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: state initialized from args without handling later arg changes
- confidence: likely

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
