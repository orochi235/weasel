## Clicking the displayed thumb cannot set an unset range
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:95 (createRangeSession)
- scenario: Render an unset range at 50 and click directly on its current thumb → the browser emits no value events because the native value stays at 50, so release has no edit to commit. Choosing the displayed value should set the field to 50 as the unset prop promises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edits begin only after a native value event
- confidence: sure

## Secondary-button presses claim a range drag
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession)
- scenario: Right-click a focused range to open its context menu → the pointerdown registers a pressed range and installs an Escape handler even though the native slider does not drag with the secondary button. A containing control can refuse its own steps and Escape can be consumed by the spurious drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no initiating-button check
- confidence: sure

## Idle ranges consume Escape during a pointer press
- where: packages/ui/src/components/InlineRange/useRangeEdit.ts:108 (createRangeSession)
- scenario: Hold down the primary button over a reason-held range or a range with no edit callbacks inside a dialog, then press Escape → the registered pointer session consumes Escape although there is no edit the range can cancel. Escape should remain available to the dialog.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Escape registration does not depend on an editable gesture
- confidence: sure

## Unfilled ranges paint stop marks behind the track
- where: packages/ui/src/components/InlineRange/InlineRange.module.css:94 (.range.marks)
- scenario: Render a range with fill={false} and marks={[0.5]} on a theme with opaque track paint → the native track pseudo-element paints over the center of the mark. On a translucent track the track still tints the mark, unlike on a filled range. The mark should appear on the track using its specified paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native track painted above the marks layer
- confidence: likely

## Secondary clicks on input padding steal focus
- where: packages/ui/src/components/Input/Input.tsx:77 (pressFrame)
- scenario: Focus the first of two text fields and right-click the padding of the second → the second field's pointerdown handler explicitly focuses its input, blurring the first and potentially running its blur validation just to open a context menu. The frame's edit affordance should focus the input on primary activation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: frame focus ignores the pointer button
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
