## Dragging an overridden generated step rewrites the scale and replaces other overrides
- where: packages/ui/src/components/TokenPanel/Scale.tsx:164 (ScaleSlider)
- scenario: In Forge, type a custom value into a step of a factor-generated scale, then drag that step. The drag sends a factor update even though the visible step is an override. Forge regenerates every generated step and replaces any custom overrides on other steps. A drag of one step should preserve the values and override state of untouched steps.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: single-step edit routed through whole-scale regeneration
- confidence: sure

## Canceling a factor drag leaves generated overrides behind
- where: packages/ui/src/components/TokenPanel/Scale.tsx:176 (ScaleSlider)
- scenario: In Forge, drag one step of a stock factor scale and press Escape. Forge's scale callback writes overrides for every generated step. Cancellation sends the original generator back through the same callback, which regenerates those overrides. The pre-drag values may return, but previously clean steps remain overridden and offer Reset. A custom pre-drag value can also be lost.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: generator snapshot omits generated override state
- confidence: sure

## Pointer previews create committed history entries even when the drag is canceled
- where: packages/ui/src/components/TokenPanel/Scale.tsx:205 (ScaleSlider)
- scenario: In Forge, drag a step in a ratio scale, pause longer than the history coalescing window, then press Escape. The drag preview and subsequent restoration go through the same committed token writer. Undo can bring back the abandoned preview. The edit should produce one history entry on release and none on cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/useVarsEdits.ts
- size: design
- cause: preview and rollback routed through commit callbacks
- confidence: sure

## The track expands during an outward drag and drifts away from the pointer
- where: packages/ui/src/components/TokenPanel/Scale.tsx:129 (ScaleSlider)
- scenario: Drag the largest step of an 8px, 16px, 32px scale toward 48px. The displayed upper bound expands toward 72px, while Slider's pointer session still maps coordinates to the original 48px upper bound. The thumb falls behind the pointer. The displayed and interactive ranges should stay aligned during the press.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: held range still expands from live values
- confidence: sure

## Blur cancellation leaves the old slider range held
- where: packages/ui/src/components/TokenPanel/Scale.tsx:131 (ScaleSlider)
- scenario: Start dragging, then switch windows and release the mouse in the other window. The pointer session cancels on blur, but ScaleSlider only releases the held range on pointerup or pointercancel. If the host then replaces the scale values with smaller values, the old upper bound and window listeners remain until a later pointer event or unmount. Cancellation should release the held range immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held range lifetime is independent of slider cancellation
- confidence: sure

## A second finger can discard the active drag's rollback state
- where: packages/ui/src/components/TokenPanel/Scale.tsx:186 (ScaleSlider)
- scenario: Drag a previously unoverridden step until it writes an override, then put a second finger on the slider and let the first pointer cancel. The wrapper resets the snapshot even though Slider rejects the second press. Slider's rollback preview can then write the original amount as a new override, and ScaleSlider records that override as the state to restore. The original pointer should retain its cancellation snapshot.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: design
- cause: capture handler resets state for rejected presses
- confidence: sure

## A drag rewrites an untouched step if it changes after pointerdown
- where: packages/ui/src/components/TokenPanel/Scale.tsx:157 (ScaleSlider)
- scenario: Start dragging the first step, then have the host update the third step from 32px to 40px while the pointer is held. Slider still delivers the original 32px third thumb in its drag buffer. ScaleSlider compares it to the latest 40px and writes 32px back on the next pointer move. An edit to the first step should preserve the host's update to the third.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/useThumbDrags.ts
- size: function
- cause: stale drag buffer compared to live props by index
- confidence: sure

## Switching the rule with a filtered list fits hidden steps to the base
- where: packages/ui/src/components/TokenPanel/Scale.tsx:253 (Scale)
- scenario: In Forge, filter a 10px, 12px, 18px generated scale to show only the middle name. Switch from factors to step. Scale receives only that token and fills both hidden endpoints with the base, so the refit emits a zero step and regeneration flattens the scale. Filtering should preserve the endpoint amounts used for rule fitting.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx, packages/forge/src/shell/cssVars/CssVarsPanel.tsx
- size: design
- cause: rule fitting uses the filtered token list
- confidence: sure

## A slider key step can round back to the same factor indefinitely
- where: packages/ui/src/components/TokenPanel/Scale.tsx:161 (ScaleSlider)
- scenario: A consumer supplies base 100 and factors 0.01, 0.02, and 0.031234, yielding steps 1px, 2px, and 3.1234px. ArrowRight on 1px proposes 1.0001px, but rounding its factor to four decimals returns 0.01. The callback resubmits the same factor and repeated presses never move the thumb.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: amount step is finer than factor resolution
- confidence: sure

## The scale slider displays unreachable values below its smallest writable increment
- where: packages/ui/src/components/TokenPanel/Scale.tsx:122 (ScaleSlider)
- scenario: For a scale with 0.0001rem, 0.0002rem, and 0.0004rem steps, the left endpoint represents about 0.000067rem, yet every lower position for the first thumb rounds back to 0.0001rem. The rail should offer a writable value there or reflect the actual lower limit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: track bounds ignore the minimum writable increment
- confidence: sure

## Equivalent CSS unit spellings suppress the scale slider
- where: packages/ui/src/components/TokenPanel/Scale.tsx:231 (Scale)
- scenario: Load a dimension group with 4PX, 8px, and 16px. CSS interprets the units identically, but the raw strings make the scale look mixed-unit and hide the slider. The common unit should be matched case-insensitively.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive comparison of CSS units
- confidence: sure

## Rule fields truncate ordinary decimal values at their default width
- where: packages/ui/src/components/TokenPanel/TokenPanel.module.css:250 (.rule .number)
- scenario: Enter 1.618 as a scale ratio. The field is fixed at 4.5ch, and the default theme consumes 16px in input padding plus frame borders. Fewer than four digits fit in the remaining space, so the user cannot read the whole ratio at rest even when the scale header has spare space.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed width excludes the input chrome
- confidence: sure

## An edit to a visibly different numeric value can be rejected
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:42 (TokenControl)
- scenario: A lone dimension with value 0.00015em displays as 0.0002 with four fractional digits in an English locale. Type 0.0001. The guard uses binary toFixed rounding, where 0.00015 and 0.0001 both yield "0.0001", so it rejects the edit despite the two values displaying differently. The same guard is used for scale numbers.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/tokenTypes.ts
- size: function
- cause: equality guard rounds differently from the formatter
- confidence: sure

## Dragging back to the original amount leaves a redundant override

- where: packages/ui/src/components/TokenPanel/Scale.tsx:206 (ScaleSlider)
- scenario: Drag an ordinary, unoverridden 16px step to 20px, then return to the position that displays 16px and release. Both movements call the override writer with a non-null string. The release handler only clears the snapshot, so the step keeps a 16px override and stops following its default even though the drag finished at its original amount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release does not reconcile preview overrides with the starting state
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 14 findings, files read: 4 -->
