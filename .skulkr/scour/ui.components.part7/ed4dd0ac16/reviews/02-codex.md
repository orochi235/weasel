## Muted quantities still expose their visible text to screen readers
- where: packages/ui/src/components/QuantityText/QuantityText.tsx:80 (QuantityText)
- scenario: Render the Muted story or put a muted quantity inside a control with its own spoken value. Mute suppresses the replacement spoken span but also leaves the visible markup exposed to accessibility APIs. The unit-only return likewise ignores mute. The quantity should be hidden from assistive technology in both cases.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/QuantityText/QuantityText.tsx
- size: function
- cause: accessibility hiding depends only on spoken replacement
- confidence: sure

## Hanging composite quantities overlap their suffixes
- where: packages/ui/src/components/QuantityText/QuantityText.module.css:18 (.quantity[data-hang])
- scenario: Render a vector of two percentages with hang enabled. Both percent signs are positioned at 100% of the same positioned quantity wrapper and overlap, leaving the first member without its sign. Each sign should remain associated with its own number. A mixed-unit vector whose first unit attaches also sends every unit out of flow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/QuantityText/QuantityText.tsx
- size: function
- cause: composite-wide suffix positioning and attachment flag
- confidence: sure

## Empty labels still occupy the label slot on curved radio groups
- where: packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:47 (RadioGroupAlong)
- scenario: Pass label={null} to a radio group inside a Field and switch its Along from line to arc. The line omits the label, while the arc mounts an empty Label and supplies an empty lead to the run even though field naming treats the slot as absent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx
- size: line
- cause: undefined check differs from shared slot visibility check
- confidence: sure

## A radio value can collide with its curved group's label slot
- where: packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:23 (RadioGroupAlong)
- scenario: Use a radio value of '\u0000lead' in a labeled curved group. The label and that radio request the same run key and share placement instead of getting independent positions. Radio values are unrestricted strings.
- evidence: read
- severity: low
- fix: packages/ui/src/components/RadioGroup/RadioGroup.tsx, packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx
- size: function
- cause: reserved string in caller-controlled key space
- confidence: likely

## Recent colors miss cross-tab updates made between subscriptions
- where: packages/ui/src/components/RecentColors/recentColors.ts:109 (createRecentColorsStore)
- scenario: Tab A mounts and then unmounts its only recents consumer while keeping the store. Tab B records blue while A has no subscribers. Remounting A's consumer attaches the storage listener again but keeps the stale list. A subsequent record can overwrite B's blue.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/RecentColors/recentColors.ts
- size: function
- cause: listener reattachment skips storage reconciliation
- confidence: sure

## An infinite recent-color limit removes the bound
- where: packages/ui/src/components/RecentColors/recentColors.ts:82 (createRecentColorsStore)
- scenario: Pass limit={Infinity} as the store option and repeatedly record distinct colors. The list grows throughout the session and each record serializes the entire list. The option promises a whole-number cap.
- evidence: read
- severity: low
- fix: packages/ui/src/components/RecentColors/recentColors.ts
- size: line
- cause: limit normalization accepts positive infinity
- confidence: sure

## Persisted recent colors can break hydration
- where: packages/ui/src/components/RecentColors/RecentColorsProvider.tsx:42 (useRecentColors)
- scenario: Server-render a provider with a visible, open recents consumer, then hydrate in a browser with a saved color. The server renders an empty list, while the hydration snapshot already contains the saved color, so markup that depends on the list mismatches.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/RecentColors/RecentColorsProvider.tsx
- size: function
- cause: hydration snapshot reads browser-backed store
- confidence: sure

## Home and End can miss the resize bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:150 (ResizeHandle)
- scenario: With min=206, max=304 and step=10, Home emits 210 and End emits 300. Both keys should go to the exact bounds advertised by the component and its ARIA attributes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx
- size: line
- cause: bound jumps pass through grid snapping
- confidence: sure

## Escape can emit a size outside the active resize bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:132 (ResizeHandle)
- scenario: Begin at 260, drag to 350, then raise min to 300 during the drag and press Escape. Both callbacks get the original 260 despite the new minimum and the onInput clamping contract.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx
- size: function
- cause: rollback uses unchecked drag-start size
- confidence: sure

## Pressing and releasing a resize handle can resize without movement
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:123 (ResizeHandle)
- scenario: A pane opens at a saved width of 253 with step=10. A user presses and releases at the same point, and the handle emits 250 as the live and committed size. A zero-distance press should preserve the pane size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx
- size: function
- cause: release always snaps even with no drag
- confidence: sure

## Reorder handle sends pointer clicks to the keyboard activation callback
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:80 (ReorderHandle)
- scenario: A caller wires its drag press and keyboard onClick to toggle the same item, as the prop docs describe. A pointer click on the native button can reach both callbacks, toggling twice. Pointer clicks should be handled through the drag owner's press callback alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
- size: line
- cause: native click is forwarded regardless of input source
- confidence: sure

## Reorder handle advertises shortcuts it does not implement
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:73 (ReorderHandle)
- scenario: Render an enabled handle with no onNudge and no ancestor handling Alt+Arrow. Assistive technology advertises those shortcuts even though the handle has no key handler. Advertise them when the handle can act on them.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
- size: line
- cause: unconditional shortcut metadata
- confidence: sure

## Recent-color providers in one page can overwrite each other's saved history
- where: packages/ui/src/components/RecentColors/recentColors.ts:107 (createRecentColorsStore)
- scenario: Mount two default providers in one document with an initially empty history, apply red under the first and blue under the second, then reload. Each store writes from its own snapshot and the writing document receives no storage event, so the saved history has only blue. The two writers sharing the default key should preserve both records.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/RecentColors/recentColors.ts
- size: design
- cause: independent in-memory writers share one persistence key
- confidence: sure

## The ruler drops callback-ref cleanup
- where: packages/ui/src/components/Ruler/Ruler.tsx:104 (Ruler)
- scenario: Give the ruler a React callback ref that attaches a native listener and returns its cleanup. On unmount React calls the wrapper with null because the wrapper discarded the cleanup return value. The listener cleanup supplied by the caller never runs.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Ruler/Ruler.tsx
- size: line
- cause: forwarded ref return value discarded
- confidence: sure

## Ruler thinning can hide a real label beside an empty label
- where: packages/ui/src/components/Ruler/Ruler.tsx:119 (Ruler)
- scenario: Return null from the spaced-tick formatter for every other tick, or supply a mark with label={null}. An empty label span still provides a point that reserves the collision gap, so a neighboring real label can disappear even though nothing is drawn in the competing slot.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Ruler/Ruler.tsx
- size: function
- cause: empty label slots participate in collision detection
- confidence: sure

## Unlabeled ticks disappear in the ruler's line style
- where: packages/ui/src/components/Ruler/Ruler.module.css:63 (.line .tick)
- scenario: Supply ticks with at values and omit some labels with look="line". Those absolutely positioned ticks have no content and no explicit height, so their left border is zero pixels tall. The ruler should still draw a line at every tick.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Ruler/Ruler.module.css
- size: line
- cause: line height depends on optional label content
- confidence: sure

## Ruler label collisions go stale when fonts change without a ruler resize
- where: packages/ui/src/components/Ruler/Ruler.tsx:109 (Ruler)
- scenario: Render the 480px fixed-width ruler with a loaded-later numeric face. If adjacent labels fit in the fallback but overlap after the face loads, the ruler box has the same width and height and the layout effect does not run again. Collision decisions should reflect the final label geometry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Ruler/Ruler.tsx
- size: function
- cause: label geometry observed only on ruler renders
- confidence: sure

## Scale bar rule is wider than its calibrated length with default box sizing
- where: packages/ui/src/components/ScaleBar/ScaleBar.module.css:10 (.rule)
- scenario: Use ScaleBar on a page with default content-box sizing. A length calculated as 100 screen pixels gets a 100px content box plus one pixel of border at each end, so the measured rule spans 102px and can likewise exceed maxPx. The visible rule should span the computed length.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ScaleBar/ScaleBar.module.css
- size: line
- cause: end borders add to calibrated content width
- confidence: sure

## End-mark labels extend outward in the ruler's line style
- where: packages/ui/src/components/Ruler/Ruler.module.css:57 (.mark[data-side='end'] .label)
- scenario: Put a label on a mark at 1 with side="end" on a line-style ruler spanning 0 to 1. The label is a static block in this style, so right: 0 has no effect and the label extends outside the ruler. Its documented side should make it hang inward.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Ruler/Ruler.module.css
- size: line
- cause: inward positioning only works on absolutely positioned labels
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
