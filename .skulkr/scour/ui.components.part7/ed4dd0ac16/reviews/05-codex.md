## Muted stacked quantities still expose their math to screen readers
- where: packages/ui/src/components/QuantityText/QuantityText.tsx:91 (QuantityText)
- scenario: Render a stacked 3/4 fraction inside a control with its own accessible value and pass mute. The MathML stays exposed because mute makes reads false and the math wrapper then has no aria-hidden. The control's value should be the only announcement.
- evidence: read
- severity: medium
- size: line
- cause: mute only suppresses the fallback spoken span
- confidence: sure

## Hanging a vector of percentages overlaps its members
- where: packages/ui/src/components/QuantityText/QuantityText.module.css:18 (quantity hang selector)
- scenario: Render QuantityText with hang and a vector containing 25% and 50%. Both percent signs leave the flow and use the same inline position at the end of the outer box, so the first number loses its sign and the signs overlap. Each member should keep its own sign.
- evidence: read
- severity: medium
- size: function
- cause: all signs share the outer positioning box
- confidence: sure

## A conditional false label takes up space on a curved radio group
- where: packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:47 (RadioGroupAlong)
- scenario: Pass label={showLabel && 'Size'} with showLabel false. The curved path inserts an empty lead into its measured slots and budgets a gap for it, shifting the radios and potentially making them overflow. The straight path skips the label entirely.
- evidence: read
- severity: medium
- size: line
- cause: undefined-only label test
- confidence: sure

## A locally disabled radio can appear enabled in a read-only group
- where: packages/ui/src/components/RadioGroup/RadioGroup.tsx:80 (Radio)
- scenario: In a read-only group with an existing selection, wrap one other choice in Disabled with a reason. That choice is treated like all other read-only options, stays in radio navigation, and loses its disabled note. The local disabled scope should still disable and describe that choice, as the explicit disabled prop does.
- evidence: read
- severity: medium
- size: function
- cause: group state suppresses inner scope state
- confidence: sure

## Recent colors can overwrite entries added before the first subscription
- where: packages/ui/src/components/RecentColors/recentColors.ts:109 (createRecentColorsStore)
- scenario: Create a default store with red saved, then let another tab save blue while the picker that subscribes is closed. Reopening the picker still shows red, and recording green writes a list without blue. The store should catch up when its first listener attaches.
- evidence: read
- severity: medium
- size: function
- cause: no storage reconciliation on subscription
- confidence: sure

## An infinite recent-color limit retains every distinct color
- where: packages/ui/src/components/RecentColors/recentColors.ts:82 (createRecentColorsStore)
- scenario: Pass Infinity from a numeric settings value into limit and record distinct gradient colors repeatedly. The break in merge never runs and the list grows for the entire session, despite the documented whole-number cap.
- evidence: read
- severity: low
- size: line
- cause: nonfinite limit accepted
- confidence: sure

## Reorder handles advertise unavailable keyboard shortcuts
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:73 (ReorderHandle)
- scenario: With no onNudge callback, or with a disabled reason keeping the handle focusable, assistive technology announces Alt+Up and Alt+Down as shortcuts on the handle. The handle attaches no key handler in either case.
- evidence: read
- severity: low
- size: line
- cause: unconditional aria-keyshortcuts
- confidence: sure

## A one-color swatch can show a rainbow
- where: packages/ui/src/components/RampSwatch/RampSwatch.tsx:13 (RampSwatch)
- scenario: Pass a ramp with colors ['red'], space 'hsl', and hue 'longer'. The gradient helper duplicates the stop and requests longer-hue interpolation, which takes a full turn between identical hues. A single supplied color should fill the strip uniformly.
- evidence: read
- severity: low
- fix: packages/paint/src/ramp.ts
- size: line
- cause: single-stop duplication retains longer hue
- confidence: sure

## ResizeHandle Home and End can stop short of the bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:150 (onKeyDown)
- scenario: With min=203, max=597, and step=10, press Home and End. Those happen to round beyond the limits and clamp, but changing min to 207 and max to 593 makes Home settle at 210 and End at 590. These keys promise to jump to the exact bounds.
- evidence: read
- severity: medium
- size: line
- cause: bound commands pass through grid snapping
- confidence: sure

## Pressing a resize divider does not focus it
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:136 (onPointerDown)
- scenario: Click a splitter with focus previously on a neighboring text field, then press an arrow to fine-tune the size. The prevented pointerdown suppresses native focus transfer and the component never focuses the separator, so the arrow still goes to the prior control.
- evidence: read
- severity: medium
- size: line
- cause: canceled default focus with no explicit focus
- confidence: sure

## Clicking a resize divider can change the pane width
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:123 (onPointerDown)
- scenario: A pane at 253px uses step=10. Press and release on the same pixel without any pointer movement. The release computes and emits 250px, even though the drag delta is zero. A press that never moves the divider should preserve its starting size.
- evidence: read
- severity: medium
- size: function
- cause: release snaps the origin even without movement
- confidence: sure

## A resize cancellation can emit a size outside the current bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:131 (onPointerDown)
- scenario: Start a drag from 260px, move to 350px, then let responsive layout raise the minimum to 300px while dragging. Escape restores and commits 260px even though the component promises that live input stays within the latest bounds.
- evidence: read
- severity: medium
- size: function
- cause: cancel restores an unchecked start size
- confidence: sure

## Keyboard input during a resize drag can leave the saved and displayed sizes different
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:124 (onPointerDown)
- scenario: Tab to the splitter, start dragging, and move to 300px. With the pointer held still, use an arrow to reach 301px. Release at the last pointer coordinate. The release skips onInput because 300px equals the last pointer sample, then commits 300px while the displayed pane stays at 301px.
- evidence: read
- severity: medium
- size: function
- cause: keyboard and pointer handlers settle independently
- confidence: sure

## An empty ruler mark suppresses a real tick label
- where: packages/ui/src/components/Ruler/Ruler.tsx:151 (RulerMark)
- scenario: Pass label={showName && 'End'} with showName false for a mark aligned with a labeled tick. The empty label span becomes an always-kept collision box and hides the tick's label. An unlabeled mark should leave the tick label visible.
- evidence: read
- severity: medium
- size: line
- cause: empty label treated as collision obstacle
- confidence: sure

## Ruler label thinning goes stale when a web font loads
- where: packages/ui/src/components/Ruler/Ruler.tsx:109 (Ruler)
- scenario: Give a fixed-size ruler neighboring labels that fit in the fallback font but overlap in the loaded font. Loading the font changes the labels' widths without changing the root size or causing a React commit, so both labels stay visible until some unrelated render.
- evidence: read
- severity: medium
- size: function
- cause: thinning only runs after a ruler render
- confidence: sure

## End marks in the line ruler extend their labels past the right edge
- where: packages/ui/src/components/Ruler/Ruler.module.css:68 (line label selector)
- scenario: Use look="line" with a labeled RulerMark at 1 and side="end". The line label remains a normal-flow child of the tick, so it starts near the right edge and extends beyond it. The side option promises to hang the label inward.
- evidence: read
- severity: medium
- size: line
- cause: end-label positioning relies on notch-only absolute positioning
- confidence: sure

## The scale bar's rule is two pixels longer than its reported length
- where: packages/ui/src/components/ScaleBar/ScaleBar.module.css:12 (rule)
- scenario: Render the bar in an app using default content-box sizing. A 10px rule gets 10px of content plus its two 1px side borders, drawing 12px for the advertised length. The outer edges should measure 10px apart.
- evidence: read
- severity: medium
- size: line
- cause: rule width excludes its borders
- confidence: sure

## Stacked fraction displays are dropped inside quantity vectors
- where: packages/ui/src/components/QuantityText/QuantityText.tsx:81 (QuantityText)
- scenario: Render a vector of 1/2 and 3/4 with a stacked fraction display. The component always uses plain HTML for the vector because there is no single value prop, so the fractions render inline despite the requested display.
- evidence: read
- severity: medium
- fix: packages/quantity/src/composite.ts
- size: design
- cause: MathML rendering only supports the single-value branch
- confidence: sure

## Persisted recent colors can cause a hydration mismatch
- where: packages/ui/src/components/RecentColors/RecentColorsProvider.tsx:42 (useRecentColors)
- scenario: Server-render a picker whose recent-color strip reads the default provider. The server renders an empty list, but a returning user's client reads its saved colors before hydration and uses that nonempty list as the server snapshot. React hydrates against different markup and regenerates the subtree.
- evidence: read
- severity: medium
- size: function
- cause: storage-backed snapshot used for hydration
- confidence: sure

## Files read

packages/ui/src/components/Pressable/Pressable.stories.tsx
packages/ui/src/components/Pressable/Pressable.tsx
packages/ui/src/components/Pressable/index.ts
packages/ui/src/components/QuantityText/QuantityText.module.css
packages/ui/src/components/QuantityText/QuantityText.stories.tsx
packages/ui/src/components/QuantityText/QuantityText.tsx
packages/ui/src/components/QuantityText/index.ts
packages/ui/src/components/RadioGroup/RadioGroup.module.css
packages/ui/src/components/RadioGroup/RadioGroup.stories.tsx
packages/ui/src/components/RadioGroup/RadioGroup.tsx
packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx
packages/ui/src/components/RadioGroup/index.ts
packages/ui/src/components/RadioGroup/lab/RadioArc.stories.module.css
packages/ui/src/components/RadioGroup/lab/RadioArc.stories.tsx
packages/ui/src/components/RadioGroup/lab/RadioArcView.tsx
packages/ui/src/components/RailList/RailList.module.css
packages/ui/src/components/RailList/RailList.stories.module.css
packages/ui/src/components/RailList/RailList.stories.tsx
packages/ui/src/components/RailList/RailList.tsx
packages/ui/src/components/RailList/RailListBox.tsx
packages/ui/src/components/RailList/index.ts
packages/ui/src/components/RailList/railClass.ts
packages/ui/src/components/RampSwatch/RampSwatch.module.css
packages/ui/src/components/RampSwatch/RampSwatch.stories.tsx
packages/ui/src/components/RampSwatch/RampSwatch.tsx
packages/ui/src/components/RampSwatch/index.ts
packages/ui/src/components/RecentColors/RecentColorsProvider.tsx
packages/ui/src/components/RecentColors/index.ts
packages/ui/src/components/RecentColors/recentColors.ts
packages/ui/src/components/ReorderHandle/ReorderHandle.module.css
packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
packages/ui/src/components/ResizeHandle/ResizeHandle.module.css
packages/ui/src/components/ResizeHandle/ResizeHandle.stories.module.css
packages/ui/src/components/ResizeHandle/ResizeHandle.stories.tsx
packages/ui/src/components/ResizeHandle/ResizeHandle.tsx
packages/ui/src/components/ResizeHandle/index.ts
packages/ui/src/components/Ruler/Ruler.module.css
packages/ui/src/components/Ruler/Ruler.stories.module.css
packages/ui/src/components/Ruler/Ruler.stories.tsx
packages/ui/src/components/Ruler/Ruler.tsx
packages/ui/src/components/Ruler/index.ts
packages/ui/src/components/Ruler/thinLabels.ts
packages/ui/src/components/Run/index.ts
packages/ui/src/components/Run/run.tsx
packages/ui/src/components/ScaleBar/ScaleBar.module.css
packages/ui/src/components/ScaleBar/ScaleBar.stories.tsx

<!-- done: 19 findings, files read: 46 -->
