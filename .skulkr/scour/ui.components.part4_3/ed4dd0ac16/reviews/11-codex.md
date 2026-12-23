## InlineRange claims a right-button press as an edit gesture
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession.onPress)
- scenario: Right-click a range inside a dismissible dialog. The native range does not start dragging, but the handler marks it pressed and registers a session that can swallow Escape while the button is down. A secondary-button press should leave Escape and the surrounding controls alone.
- evidence: read
- severity: low
- size: line
- cause: no button check before opening a pointer session
- confidence: sure

## A read-only range can intercept Escape without opening an edit
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession.onPress)
- scenario: Hold the primary mouse button on a read-only range in a dialog and press Escape. InlineRange refuses the edit and suppresses the default mousedown, but the native pointerdown listener has already registered an Escape consumer that prevents dialog dismissal.
- evidence: read
- severity: low
- size: function
- cause: edit refusal does not reach the native press listener
- confidence: sure

## Canceling a range drag still reports later native input to the caller
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:77 (createRangeSession.onInput)
- scenario: Use both onValueCancel to discard a preview and native onChange to keep a readout in sync. Press Escape and keep moving the pointer with the button down. The dead-session branch ignores each input only in the edit protocol, so React onChange can still update the readout or controlled value during the canceled drag.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: cancellation is only enforced in the native edit listener
- confidence: sure

## InlineRange paints fill and marks backward under CSS direction
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:87 (RTL range rule)
- scenario: Pass style={{ direction: 'rtl' }} to a range at 25% with a mark at 0.25. The native thumb travels from the right, but :dir(rtl) does not match based on CSS direction, so the accent and mark are positioned from the left.
- evidence: read
- severity: medium
- size: function
- cause: selector uses document directionality while native layout uses computed direction
- confidence: sure

## InlineRange loses its painted track and marks in forced colors
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:91 (range paint rules)
- scenario: Open the default filled range with Windows High Contrast enabled. Forced colors removes its gradient background images and bevel shadows, while the native track is explicitly transparent. The user loses the track and stop marks needed to read where the thumb sits.
- evidence: read
- severity: medium
- size: function
- cause: custom range paint has no forced-colors fallback
- confidence: likely

## Right-clicking input padding moves focus to the text field
- where: packages/ui/src/components/Input/Input.tsx:78 (Input.pressFrame)
- scenario: With a draft open in another field that commits on blur, right-click the padding beside an adorned input. The frame forcibly focuses its input and causes the unrelated draft to commit even though the user only invoked the context menu.
- evidence: read
- severity: low
- size: line
- cause: padding focus handler accepts secondary buttons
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

<!-- done: 6 findings, files read: 15 -->
