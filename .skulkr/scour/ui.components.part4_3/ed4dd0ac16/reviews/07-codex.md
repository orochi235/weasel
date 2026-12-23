## A missed release after window blur leaves the range suppressing keyboard steps
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:110 (createRangeSession)
- scenario: Start dragging, switch applications, release the mouse there, and return using the keyboard. Blur cancels the edit but opens another pointer session for the old press. Until a matching pointer event arrives, that session keeps the range marked pressed and prevents Arrow and Home/End keys even though the button is up.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: blur reopens an unobservable press
- confidence: sure

## A secondary-button press claims a native range drag
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession)
- scenario: Right-click and hold on an enabled range. The browser opens its context menu instead of dragging the thumb, but the range registers a press and may consume Escape and suppress keyboard steps while that press is tracked.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unchecked pointer button
- confidence: sure

## A read-only range still claims the pointer and takes Escape
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession)
- scenario: Press and hold a read-only range in a dialog, then press Escape. The range blocks the native edit but still opens a pointer session that consumes Escape, so the dialog never receives the key even though there was no range edit to cancel.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: press acquisition bypasses hold state
- confidence: sure

## Fill and marks run backward when RTL comes from CSS
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:87 (RTL range rule)
- scenario: Render a range at 25% inside a panel styled with `direction: rtl` and no RTL `dir` attribute. The native thumb starts on the right, but `:dir(rtl)` follows HTML directionality, leaving the custom fill and quarter mark measured from the left.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: HTML directionality used for CSS-directed geometry
- confidence: sure

## Held ranges still call the caller's capture-phase input handlers
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:51 (REFUSED)
- scenario: A read-only range has an `onKeyDownCapture` handler that updates a companion value on ArrowRight. That callback runs before the range's bubble handler prevents the native step. A pointer-down capture handler likewise still runs on a press, despite the documented refusal of the caller's press and key handlers.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: only bubble-phase handlers are overridden
- confidence: sure

## A drag that began held can start editing after the hold lifts
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:75 (createRangeSession.onInput)
- scenario: An editable range is held while a toggle is off. Press while held, turn the toggle on during the press, and move the mouse if the browser's native drag is still active. Input received while held leaves `edit` null. The next native input can open a fresh edit under the same press. The same path applies when an enabled range is held and re-enabled before its first value movement.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: refusal is checked at edit creation without latching it for the press
- confidence: likely

## Frame padding moves focus on a right-click
- where: packages/ui/src/components/Input/Input.tsx:78 (pressFrame)
- scenario: While editing one field, right-click the frame padding of another. The second field immediately takes focus and can trigger a blur commit on the first field, even though the user asked for a context menu on the surrounding frame.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: frame focus does not check the activating button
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

<!-- done: 7 findings, files read: 15 -->
