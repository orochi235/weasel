## Clicking an unset range at its displayed value leaves it unset
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (onPress)
- scenario: A property with mixed values displays its representative value at 50. Click the center of that thumb without moving it. The native value stays 50 and emits no value events, so release has no edit to commit even though the control promises that landing on the displayed value sets it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit starts only on a native value event
- confidence: sure

## A secondary-button press claims Escape without starting a range drag
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (onPress)
- scenario: Right-click a range in a dialog and press Escape while the button is still down and the key reaches the page. The range registers an Escape-consuming session despite the secondary button never dragging the thumb. It also advertises a press to the surrounding property control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointerdown accepts non-drag buttons
- confidence: sure

## Held ranges still claim Escape when pressed
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (onPress)
- scenario: On a focusable read-only range in a dialog, hold the mouse down and press Escape. The component suppresses mouse default behavior but its own native listener opens a session and consumes Escape, so the dialog never receives it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: refusal gates value edits but not pointer sessions
- confidence: sure

## Implicit capture loss can cancel a valid release
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:121 (onLost)
- scenario: Drag a range with touch in Chrome, changing its value, then release. If implicit capture is lost just before pointerup, as documented in pointerSession.ts, this listener aborts the edit and suppresses its trailing change instead of committing the release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all capture loss treated as cancellation
- confidence: likely

## Right-clicking the input frame moves focus into the text box
- where: packages/ui/src/components/Input/Input.tsx:78 (pressFrame)
- scenario: While editing one field, right-click the padded frame of another Input. Its frame calls focus on the second text box, blurring the first field and potentially committing its edit as a side effect of opening a context menu.
- evidence: read
- severity: low
- fix:
- size: line
- cause: frame focus handler accepts secondary clicks
- confidence: sure

## Files read

packages/ui/src/components/InlineMarkdown/parseInline.ts
packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts
packages/ui/src/components/Input/Input.module.css
packages/ui/src/components/Input/Input.stories.module.css
packages/ui/src/components/Input/Input.stories.tsx
packages/ui/src/components/Input/Input.tsx
packages/ui/src/components/Input/index.ts
packages/ui/src/components/Jog/Jog.module.css
<!-- done: 5 findings, files read: 15 -->
