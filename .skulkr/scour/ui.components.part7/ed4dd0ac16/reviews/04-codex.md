## Hanging percent signs in a vector overlap
- where: packages/ui/src/components/QuantityText/QuantityText.module.css:18 (hung sign rules)
- scenario: Render a vector of 25% and 50% with `hang`. Both percent signs leave the flow and get the same inline start at the end of the entire vector. The first number loses its visible sign and both signs paint over each other instead of appearing with their numbers.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/QuantityText/QuantityText.tsx
- size: function
- cause: signs positioned against the whole composite
- confidence: sure
## Hanging the first attached unit also displaces later nonattaching units
- where: packages/ui/src/components/QuantityText/QuantityText.tsx:83 (QuantityText)
- scenario: Render a vector containing 90 degrees and 2 feet with `hang`. The degrees token makes the whole vector use `data-hang="unit"`, so the CSS moves both ° and ft to the same spot after the vector. The feet unit should stay next to 2 in flow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/QuantityText/QuantityText.module.css
- size: function
- cause: first unit controls every unit in the composite
- confidence: sure

## Home and End can stop short of a pane's bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:150 (onKeyDown)
- scenario: With min=207, max=593 and step=10, Home produces 210 and End produces 590. The keys should land on 207 and 593 respectively.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: bounds are passed through the step grid
- confidence: sure

## Escape can emit a pane size outside the current bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:132 (onCancel)
- scenario: Start at 260 with min=200, drag to 340, then raise the minimum to 300 while the drag is held. Escape calls both callbacks with 260. The live input is documented to stay inside the bounds, including when bounds change during a drag.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: cancel restores an unvalidated drag origin
- confidence: sure

## Reorder handle calls its keyboard press callback on a pointer click
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:80 (ReorderHandle)
- scenario: Provide a drag owner that performs selection through its pointer-session onPress and give the handle an onClick for keyboard selection. Clicking the grip can run both paths, since native button click fires for pointer clicks too. A toggle wired to both paths can toggle twice.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: native click handler forwards every input modality
- confidence: sure

## Recent colors miss storage updates while there are no subscribers
- where: packages/ui/src/components/RecentColors/recentColors.ts:108 (createRecentColorsStore)
- scenario: Mount a provider and open and close its recent-colors picker, leaving its store alive without a subscription. Record red in another tab, then reopen the picker. The store missed the storage event and starts listening without rereading, so the picker still shows the old list. Recording another color can then overwrite the other tab's update.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: subscription resumes without reconciling persistent state
- confidence: sure

## Empty radio group labels consume a slot on a curve
- where: packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:47 (RadioGroupAlong)
- scenario: Pass `label={false}` from a conditional expression, with an outer Field naming the group. The straight layout leaves out the empty label. The curved layout mounts an empty lead, registers it as a slot, and reserves a gap before the first choice, shifting the radio positions.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: curved layout tests presence instead of visible content
- confidence: sure

## The radio arc story resurrects an old selection when choices return
- where: packages/ui/src/components/RadioGroup/lab/RadioArcView.tsx:42 (RadioArcView)
- scenario: Offer four choices and select Huge, reduce the knob to three, then raise it to four. The group visibly moves to Large on removal but jumps to Huge when it comes back without a new selection. The readout and radio show the fallback only while the original choice is absent.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: fallback selection is only derived for display
- confidence: sure

## Ruler labels keep stale collision results when a web font loads
- where: packages/ui/src/components/Ruler/Ruler.tsx:109 (Ruler)
- scenario: Mount a fixed-size ruler with labels fitting closely in a fallback font. When its wider web font finishes loading, the labels overlap because the ruler box stays the same size and no render retriggers thinning. A narrower loaded font can likewise leave labels hidden after they would fit.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: collision measurement follows root resize and React commits only
- confidence: sure

## Ruler drops React callback-ref cleanup
- where: packages/ui/src/components/Ruler/Ruler.tsx:104 (setRoot)
- scenario: Give Ruler a React 19 callback ref that attaches a ResizeObserver and returns its disconnect function. On unmount the wrapper calls the callback with null, but the cleanup it returned on attachment was discarded, leaving the observer registered.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: callback ref return value discarded
- confidence: sure

## End labels on line rulers extend outside the ruler
- where: packages/ui/src/components/Ruler/Ruler.module.css:57 (end mark label rules)
- scenario: On a ruler with `look="line"`, add `<RulerMark at={1} side="end" label="End" />` to a 0–1 scale. The tick moves one pixel inward but the static block label still extends to the right. The documented inward label can be clipped entirely by the enclosing pane.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: inward offsets only work for absolutely positioned notch labels
- confidence: sure

## Label-less ticks disappear in the line look
- where: packages/ui/src/components/Ruler/Ruler.module.css:63 (line tick rules)
- scenario: Give a line ruler a tick with `at` and no label, or a label-less ordinary RulerMark. The empty absolute span has a left border but no height, so it draws no line. A tick should still mark its position when its optional label is omitted.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: line height depends entirely on label content
- confidence: sure

## The scale bar's visible rule is two pixels longer than its measured length
- where: packages/ui/src/components/ScaleBar/ScaleBar.module.css:12 (rule)
- scenario: Render ScaleBar on a page with default content-box sizing. A computed 100 px rule takes 102 px from end to end because the two end borders sit outside its width, so the displayed reference length is wrong.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: end borders add to the calibrated width
- confidence: sure

## Wrapped ruler marks are skipped during collision detection
- where: packages/ui/src/components/Ruler/Ruler.tsx:73 (thinTickLabels)
- scenario: Put an always-shown RulerMark inside a display-contents span, with a tick label at the same position. The mark renders and positions normally through scale context, but the direct-child selector never measures its label. The tick label stays visible over it.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: rendered marks are found only among direct DOM children
- confidence: sure

## Two default recent-colors providers in one page overwrite each other's history
- where: packages/ui/src/components/RecentColors/RecentColorsProvider.tsx:20 (RecentColorsProvider)
- scenario: Mount independent providers for two editor panels in the same page. Record red under one and blue under the other. Each writes a list from its own snapshot of the same default key. The browser sends no storage event to the writing document, so the panels disagree and a reload only restores the last writer's list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/RecentColors/recentColors.ts
- size: design
- cause: independent same-document stores share a key without synchronization
- confidence: sure

## The reorder handle announces shortcuts that it cannot run
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:73 (ReorderHandle)
- scenario: Render a pointer-managed grip with no `onNudge` and no ancestor key handler. Its button exposes Alt+ArrowUp and Alt+ArrowDown as shortcuts, but pressing either has no reorder behavior. The handle only implements the shortcut when given `onNudge`.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: shortcut metadata is unconditional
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
<!-- done: 16 findings, files read: 46 -->
