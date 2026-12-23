## Clicking an unset range at its displayed value cannot set that value
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:95 (letGo)
- scenario: An unset range shows 50 on a 0–100 integer grid. Click directly on the thumb and release without moving. The browser has no value change to report, so no edit opens and release cannot commit 50. The unset prop explicitly promises that landing on the displayed value is a change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: edit starts only on a native value event
- confidence: sure

## A secondary mouse press registers a range drag
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (onPress)
- scenario: Right-click an editable range in a property control. The browser opens its context menu without starting a native value drag, but the range registers a press, refuses value keys and supplies a drag Escape handler until session teardown. An inactive press should leave the range's key handling alone.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: pointerdown accepted without checking the button
- confidence: sure

## Read-only ranges register an active drag and take Escape
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (onPress)
- scenario: Press and hold a focusable read-only range in a dialog, then hit Escape. The native listener starts a pointer session and claims Escape even though the held range cannot open an edit. The dialog should retain its Escape handling when there is no edit to cancel.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: session creation ignores the resolved hold
- confidence: sure

## A range can cancel a drag on the browser's normal capture release
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:122 (onLost)
- scenario: A native drag has previewed a value and the browser delivers lostpointercapture on the connected input ahead of pointerup. The unconditional local cancellation puts the preview back before pointerup can commit. The shared pointer session explicitly keeps tracking a connected origin for this event ordering.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: local capture policy overrides the shared release policy
- confidence: likely

## Held ranges still call capture-phase edit handlers
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:97 (InlineRange)
- scenario: A read-only range has an onPointerDownCapture handler that starts the caller's edit transaction. Pressing the range invokes that handler before the mouse default is blocked, so the caller starts an edit while the range is held. The hold convention requires refusing edit handlers in both event phases.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed refusal map omits capture-phase handlers
- confidence: sure

## CSS-directed RTL reverses the thumb without reversing the fill or marks
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:87
- scenario: Render a range at 25 with a mark at 0.25 inside a container styled with direction: rtl and without an HTML dir attribute. The native horizontal range uses the computed CSS direction, but :dir(rtl) reads HTML directionality. The thumb is near the right while the fill and mark are positioned from the left.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: design
- cause: paint direction and native thumb direction use different sources
- confidence: likely

## Right-clicking input frame padding steals focus from the current field
- where: packages/ui/src/components/Input/Input.tsx:78 (pressFrame)
- scenario: With another field focused, right-click in the padded frame of an adorned Input to open a context menu. The pointerdown handler immediately focuses the text box, potentially committing the previous field on blur, even though no primary editing press occurred.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: frame focus runs for every pointer button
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
