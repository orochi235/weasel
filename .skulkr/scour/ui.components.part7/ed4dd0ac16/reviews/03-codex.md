## Hanging signs pile up at the end of a mixed vector
- where: packages/ui/src/components/QuantityText/QuantityText.module.css:18 (hung signs)
- scenario: Render a vector of 25% and 50% with hang enabled. Both percent signs are taken out of flow and placed at the same end of the vector. Each sign should remain associated with its own member.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/QuantityText/QuantityText.tsx
- size: function
- cause: descendant selectors use one positioning box for all signs
- confidence: sure

## Curved radio groups reserve a label slot for empty labels
- where: packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:47 (RadioGroupAlong)
- scenario: Use label={false} or label="" with aria-label="Size". The straight group skips the empty label, but the curved group creates and measures an empty leading slot, adding a gap before the first radio.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curved branch bypasses the shared label visibility predicate
- confidence: sure

## Recent colors miss changes made while the store has no subscribers
- where: packages/ui/src/components/RecentColors/recentColors.ts:110 (createRecentColorsStore)
- scenario: Close a picker that is the store's last subscriber, pick a color in a second tab, then reopen the first picker. Its snapshot still contains the old list because subscribing attaches a listener without rereading storage. Picking a color there can overwrite the other tab's update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no storage reconciliation after a subscription gap
- confidence: sure

## Session storage events can roll back the local recent-colors list
- where: packages/ui/src/components/RecentColors/recentColors.ts:100 (onStorage)
- scenario: When localStorage writes fail but reads still work, recording a color updates the in-memory list. A same-origin iframe clearing sessionStorage then sends a storage event with a null key, causing the store to reload stale localStorage values and discard the new color.
- evidence: read
- severity: low
- fix:
- size: line
- cause: storage events are filtered by key but not storage area
- confidence: sure

## An infinite recent-color limit retains every recorded color
- where: packages/ui/src/components/RecentColors/recentColors.ts:82 (createRecentColorsStore)
- scenario: Pass Infinity as a limit, then record unique colors across a long-lived editing session. Retention and persisted JSON grow without a bound even though the limit is specified as a whole number.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only NaN is checked before flooring the limit
- confidence: sure

## A reorder handle's keyboard callback also fires on pointer clicks
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:80 (ReorderHandle)
- scenario: Provide the documented pointer press handler and keyboard onClick handler, then click the grip without dragging. The pointer path handles the press and the subsequent native click also calls onClick, so an owner that toggles selection in both handlers can toggle twice.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native click is forwarded without checking its input source
- confidence: sure

## Resize Home and End can stop short of the configured bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:150 (onKeyDown)
- scenario: With min=106, max=204 and step=10, Home goes to 110 and End goes to 200. The keys should jump to 106 and 204 respectively.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit boundary jumps go through grid snapping
- confidence: sure

## A radio disabled with a reason cannot be focused to hear it
- where: packages/ui/src/components/RadioGroup/RadioGroup.tsx:81 (Radio)
- scenario: Give one choice disabled and disabledReason="Requires a license" in an enabled group. Radio passes native isDisabled even with the reason, so keyboard traversal skips the choice and its description. The shared disabled-with-reason contract keeps the control reachable and refuses selection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-choice hold ignores the reachable access state
- confidence: sure

## Reordering can steal focus from an input focused by the owner
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:43 (ReorderHandle)
- scenario: In onNudge, move the row, focus an error or editor input, and return true. A render of the handle runs its layout effect and focuses the grip even though the input already has focus. The timer path checks for this before restoring focus.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout effect restores focus unconditionally
- confidence: sure

## A reorder grip advertises shortcuts it cannot handle
- where: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:73 (ReorderHandle)
- scenario: Render a pointer-only grip without onNudge, or disable it with a reason so it remains focusable. Assistive technology is told it has Alt+Up and Alt+Down shortcuts even though its key handler is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shortcut metadata ignores handler availability
- confidence: sure

## Escape can restore a pane size outside updated bounds
- where: packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:132 (onCancel)
- scenario: Start a drag at 260px, drag to 320px, then have a responsive layout raise min to 300px. Press Escape. Both callbacks receive 260, even though the current minimum is 300 and onInput promises to stay within the bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback skips current bounds
- confidence: sure

## A ruler misses label collisions after fonts load
- where: packages/ui/src/components/Ruler/Ruler.tsx:109 (Ruler)
- scenario: Render a fixed-width ruler with tick labels that fit in the fallback font. A wider webfont loads and makes the labels overlap. The ruler's box is unchanged, so its size observer and render-only measurement do not recalculate which labels fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collision measurement ignores label-only layout changes
- confidence: sure

## Empty marks can hide visible ruler tick labels
- where: packages/ui/src/components/Ruler/Ruler.tsx:151 (RulerMark)
- scenario: Render a mark with label={false} at the same value as a labeled tick. The empty span is measured as a top-priority mark, and the tick is hidden because its label intersects the empty span's position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the label presence check accepts React nodes that draw nothing
- confidence: sure

## Line ruler end labels extend past the ruler
- where: packages/ui/src/components/Ruler/Ruler.module.css:57 (end mark label)
- scenario: Render a line ruler with a mark at the right edge, side="end" and label="End". The label extends to the right of the edge. The end rule sets right: 0, but the line label remains in flow, so the offset cannot hang it inward.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: end alignment relies on absolute positioning supplied only by the notch look
- confidence: sure

## Scale bars are two pixels too long in content-box layouts
- where: packages/ui/src/components/ScaleBar/ScaleBar.module.css:12 (rule)
- scenario: Use the component in an app without a global border-box reset. A computed 100px rule draws 102px from outer edge to outer edge because each side adds a border, so the drawn rule overstates the distance its label describes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: box sizing depends on a consumer reset
- confidence: sure

## Stacked quantity text drops the value's tone
- where: packages/ui/src/components/QuantityText/QuantityText.tsx:92 (QuantityText)
- scenario: Give a stacked fraction display a tone for its value and style that tone with a data-tone selector. Inline fractions keep the marker emitted by the quantity package, but switching to stacked leaves the rebuilt data element unmarked and loses the tone style.
- evidence: read
- severity: low
- fix:
- size: line
- cause: MathML branch rebuilds the data element without its presentation metadata
- confidence: sure

## Ruler drops callback ref cleanup
- where: packages/ui/src/components/Ruler/Ruler.tsx:104 (setRoot)
- scenario: Pass a React 19 callback ref that installs a native listener and returns its cleanup. On unmount the wrapper handles null, but it discarded the returned cleanup when attaching, so the listener is never removed by the ref.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forwarded callback cleanup return value is ignored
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

<!-- done: 17 findings, files read: 46 -->
