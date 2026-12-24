## Measuring a newly added cell unmounts the controls in an open overflow popup
- where: packages/ui/src/components/Bar/useBarOverflow.ts:89 (useBarOverflow)
- scenario: Open More on a squeezed bar, focus an overflowed text field, and add a keyed cell. The measurement pass keeps More mounted but moves every overflowed control into the line to measure the new cell. When the field returns to the popup it is a new instance, so focus and its in-progress edit can be lost.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarLine.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: measurement relocates live controls
- confidence: sure

## More stays operable on a disabled bar
- where: packages/ui/src/components/Bar/BarOverflow.tsx:20 (BarOverflow)
- scenario: Squeeze an overflow-menu Bar and set disabled, or disable it while More is open. The More button remains tabbable and opens its dialog, and an already open dialog remains open, although the bar's disabled contract holds every cell.
- evidence: read
- severity: medium
- size: function
- cause: overflow trigger bypasses inherited access
- confidence: sure

## A raw Bar ignores the supplied draw order
- where: packages/ui/src/components/Bar/Bar.tsx:102 (Bar)
- scenario: Render keyed buttons A and B with order={{ '': ['b', 'a'] }}, or feed an emitted order back into this prop. The line still draws A then B, despite the prop describing the order the cells are drawn in. The value only seeds reorder callbacks.
- evidence: read
- severity: medium
- size: design
- cause: drawing uses child sequence directly
- confidence: sure

## Keyboard reorder restores focus to the first button of a remounted group
- where: packages/ui/src/components/Bar/useBarReorderKeys.ts:78 (useBarReorderKeys)
- scenario: Focus the second button of a marked group and reorder it in a host that remounts the controls while applying the move. Refocus locates the group but selects its first focusable descendant, so the first button takes focus instead of the button that moved.
- evidence: read
- severity: medium
- size: function
- cause: refocus records only the unit identity
- confidence: sure

## A held bar still emits reorder changes
- where: packages/ui/src/components/Bar/BarLine.tsx:47 (BarLine)
- scenario: Render a readOnly bar with onReorder and keyed controls. Alt+arrow from a reachable button, or a modifier-drag from its marked wrapper, still calls onReorder. The drag can also finish after the bar becomes disabled mid-gesture. The curved path passes the callback through in the same way.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: function
- cause: reorder capability ignores the bar hold
- confidence: sure

## A wrapped toolbar counts controls on later rows as overflow
- where: packages/ui/src/components/Bar/BarLine.tsx:41 (BarLine)
- scenario: Set wrap and overflow="menu" on a bar with six buttons in a host wide enough for three per row. The hook measures against one row and folds buttons immediately. The explicit wrap option cannot keep the second row of buttons available.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts
- size: design
- cause: fitting uses one line regardless of wrap
- confidence: sure

## Status strips wrap when wrap is supplied
- where: packages/ui/src/components/Bar/BarLine.tsx:73 (BarLine)
- scenario: Give a framed="status" bar wrap and narrow its host until readouts exceed one row. The wrap class grows the footer onto multiple lines, contrary to the status strip's one-line clipping rule.
- evidence: read
- severity: low
- size: line
- cause: generic wrap class also applies to status
- confidence: sure

## A hidden overflow cell can stay hidden after its content becomes shorter
- where: packages/ui/src/components/Bar/useBarOverflow.ts:81 (useBarOverflow)
- scenario: Fold a keyed button with a long localized label, then change it to a short label that would fit alongside the visible cells. The key stays the same, and only direct line children are measured, so even reopening More or resizing the host within the range where the old width still fails will leave it folded.
- evidence: read
- severity: medium
- size: design
- cause: folded sizes are invalidated only by key removal or axis changes
- confidence: sure

## Generated divider keys collide for ordinary colon-delimited keys
- where: packages/ui/src/components/Bar/barItems.tsx:101 (tidyDividers)
- scenario: With divided, use consecutive keys "a", "b:c", "a:b", and "c". The first and third dividers both receive "divider:a:b:c", so React gets duplicate sibling keys and overflow also aliases their measurements. A uniquely keyed input should yield uniquely keyed line items.
- evidence: read
- severity: low
- size: line
- cause: ambiguous concatenation of neighbor keys
- confidence: sure

## A vertical band cannot scroll to its lower controls
- where: packages/ui/src/components/Bar/barFrames.module.css:4 (.band)
- scenario: Give a vertical framed="band" scroll-mode bar a constrained height. The band hides vertical overflow and has no vertical frame override, so controls below the visible portion cannot be reached by scrolling the strip as documented.
- evidence: read
- severity: medium
- size: function
- cause: band scroll axis is always horizontal
- confidence: sure

## A curved overflow spacer can produce an empty More popup
- where: packages/ui/src/components/Bar/BarAlong.tsx:54 (BarAlong)
- scenario: End a menu-mode curved bar with Bar.Spacer and size the track so the visible controls fit but their trailing gap does not. Fitting includes the spacer as a cell, and the leftover spacer alone can trigger More. The popup contains only an aria-hidden blank span.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: function
- cause: layout-only spacers treated as overflow content
- confidence: likely

## BarMenu action rows bypass the read-only guard
- where: packages/ui/src/components/Bar/BarMenu.tsx:119 (useBarMenuResolver)
- scenario: Place the View BarMenu story under ReadOnly and open its menu. The guarded onChange blocks preference writes, but Zoom to fit still invokes the action registry directly. BarMenu promises a read-only menu whose rows change nothing.
- evidence: read
- severity: medium
- size: function
- cause: hold only guards preference writers
- confidence: sure

## Files read

packages/ui/src/components/Bar/Bar.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.tsx
packages/ui/src/components/Bar/Bar.stories.module.css
packages/ui/src/components/Bar/Bar.stories.tsx
packages/ui/src/components/Bar/Bar.tsx
packages/ui/src/components/Bar/BarAlong.module.css
packages/ui/src/components/Bar/BarAlong.tsx
packages/ui/src/components/Bar/BarField.fixtures.tsx
packages/ui/src/components/Bar/BarField.stories.tsx
packages/ui/src/components/Bar/BarField.tsx
packages/ui/src/components/Bar/BarLine.tsx
packages/ui/src/components/Bar/BarMenu.stories.tsx
packages/ui/src/components/Bar/BarMenu.tsx
packages/ui/src/components/Bar/BarOverflow.tsx
packages/ui/src/components/Bar/BarPopover.stories.tsx
packages/ui/src/components/Bar/BarPopover.tsx
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 12 findings, files read: 36 -->
