## The Start color slider announces blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)
- scenario: Use Edit > Recolor on the opening scene to give Start the last box's orange gradient. The slider moves to its blue stop and announces the blue hex value even though the box has a gradient. It should represent the fill as outside the slider's palette.
- evidence: read
- severity: medium
- size: design
- cause: Unrepresented fills are coerced to palette index zero
- confidence: sure

## The overview lets users resize boxes below the main canvas's minimum
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:273 (StoatEditor)
- scenario: Resize the Start box to a width under 60 through the overview. The overview uses the default select tool settings, while the main canvas applies Stoat's 60 by 40 minimum to the same scene and selection.
- evidence: read
- severity: medium
- size: line
- cause: Resize behavior is passed only to the main canvas
- confidence: sure

## Canceling the color slider can permanently replace Start's gradient
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)
- scenario: Recolor the opening scene to give Start the gradient, drag its slider, then press Escape. The slider replays the starting thumb value through onInput. That value is zero, so the cancel writes a solid blue fill instead of restoring the starting gradient. The cancel also skips the onChange handler that seals the color history entry.
- evidence: read
- severity: medium
- size: function
- cause: Slider rollback restores a palette index after preview writes have overwritten the actual fill
- confidence: sure

## The Start color slider remains enabled after Start is deleted
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:220 (StoatEditor)
- scenario: Select Start and delete it, then use the Start color slider. It still presents an enabled control with a blue starting value, but every attempted edit is discarded by setBoxColor because there is no target. It should be disabled or absent until Start exists again.
- evidence: read
- severity: low
- size: line
- cause: Slider availability ignores whether the target exists
- confidence: sure

## The dispatch log can lose the first action when switching canvases
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:79 (DispatchLog)
- scenario: With the main canvas active, start a matching action in the overview before the log's trace-switch effect runs. The root dep lookup follows the newly active canvas, and the effect initializes its cursor at that trace's tail, skipping the action already recorded there. In a build where the inactive trace is unwatched, the action can instead go unrecorded.
- evidence: read
- severity: medium
- size: design
- cause: The log follows one active trace and starts each subscription after its existing records
- confidence: likely

## The grid spacing example promises CSS units the field cannot read
- where: apps/guide-stoat/src/steps/20-schemas/GridField.tsx:4 (SPACING_DISPLAY)
- scenario: Type 2rem or 10vw and press Enter. The comment promises any CSS length unit, but CSS_LENGTH_UNITS contains only absolute units, so the draft is discarded. The example should describe the absolute lengths it accepts.
- evidence: read
- severity: low
- size: line
- cause: The documented unit set is broader than the parser's unit table
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/ActionButton.tsx
apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/HistoryPanel.tsx
apps/guide-stoat/src/steps/20-schemas/PageCaption.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/SelectionList.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 6 findings, files read: 10 -->
