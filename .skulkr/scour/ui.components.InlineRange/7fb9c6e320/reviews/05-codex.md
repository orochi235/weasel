## Adding edit callbacks mid-press starts an edit that release cancels
- where: packages/ui/src/components/InlineRange/rangeSession.ts:67 (onInput)
- scenario: Start dragging a controlled range with native handlers only, then add value edit callbacks while the pointer stays down. The next move sends a preview, but release cancels it because the press was classified as plain. A press that began without edit callbacks should remain outside the edit protocol throughout.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: edit creation ignores the press classification
- confidence: sure

## The first stationary value key after window blur fails to resolve an unset value
- where: packages/ui/src/components/InlineRange/rangeSession.ts:127 (onKey)
- scenario: Press an unset range drawn at its minimum, switch windows during the press, and release while away. Return with input focus and press Home before moving the mouse. The key clears the unknown press but never arms the in-place edit. The browser sends no input at the minimum, so the value stays unset until another key press.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: press recovery skips key registration
- confidence: sure

## Releasing an unrelated key can commit an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:184 (onKeyUp)
- scenario: With an unset range at its minimum, hold Shift, press Home, and release Shift before releasing Home. Home cannot move the thumb, so no input disarms the fallback. Shift's keyup commits the value while Home is still down.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: pending keydown is consumed by any keyup
- confidence: sure

## A lost touch release can suppress a subsequent drag
- where: packages/ui/src/components/InlineRange/rangeSession.ts:114 (onPress)
- scenario: Start a touch drag on a range with edit callbacks, switch away so the window blurs, and lift the finger while the document is inactive. On return, touch the range with a new pointer ID. The unknown dead press still owns the session, so the new press is ignored and its input and change events are swallowed. Its release also cannot clear the old session, which tracks the original ID.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: an unknown press blocks new primary pointers
- confidence: sure

## A held range suppresses pointer focus along with value changes
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:62 (HELD.onMouseDown)
- scenario: With focus on another control, click a read-only range or one disabled with a reason. Preventing the entire mouse-down default action keeps the range from taking focus, so its focus handler and focus-based description are unavailable through that click. The reachable control should accept focus while refusing edits.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: mouse-down cancellation also suppresses native focus
- confidence: sure

## Files read
packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/rangeDirection.ts
packages/ui/src/components/InlineRange/rangeSession.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts
<!-- done: 5 findings, files read: 10 -->
