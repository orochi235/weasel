# Findings: ui.part2

## walkControls takes Left/Right away from a text field, slider or select inside a row's control cell
- where: packages/ui/src/rowControls.ts:27 (walkControls)
- scenario: an ItemList in grid mode (or a treegrid) whose trailing control cell holds an `<input type="text">`, an `<input type="range">` or a `<select>` (all match `CONTROL_SELECTOR`). With focus in the text field, pressing Left/Right calls `e.preventDefault()` and moves focus to the neighboring control or back to the row. The caret can't move and the slider can't step. The row's own keys should let a control that edits its own value with the arrows keep them, as useRovingTabIndex's doc says of compound controls.
- evidence: read (callers: ItemList/useRowInput.ts:87 sends every arrow and Escape from the cell; Tree/treeGridKeys.ts:25 sends Left/Right/Escape)
- severity: medium
- fix: packages/ui/src/rowControls.ts
- size: function
- cause: no check for controls that consume arrow keys
- confidence: likely

## useDebouncedText keeps showing text the owner refused, because the reset effect only runs when `value` changes
- where: packages/ui/src/useDebouncedText.ts:31 (settle) / :35 (value effect)
- scenario: the debounce commits "abc": `lastExternal` becomes "abc" and `write("abc")` runs. If the owner rejects the write (validation) and `value` stays at the old text, the effect's dependencies `[value, settle]` don't change, so it never runs. `local` keeps showing "abc" even though the model never took it, and `lastExternal` no longer matches `value`. The field should fall back to `value` when the write didn't take.
- evidence: read
- severity: low
- size: function
- cause: lastExternal set optimistically; effect keyed on value only
- confidence: likely

## wrapLine re-measures every row for every row on each pointer move: quadratic layout reads during a drag
- where: packages/ui/src/wrapLine.ts:38 (wrapLine row)
- scenario: useReorderDragList's computeTargetIndex calls `line.row(el)` once per row on every pointermove. Each call runs `rows()`, `linesOf(all)` (a `getBoundingClientRect` per row) and `alongLine(all)` (a `getComputedStyle`). Dragging one of 100 wrapped chips therefore does about 10,000 rect reads per move. Lines should be measured once per pointer event.
- evidence: read
- severity: low
- fix: packages/ui/src/wrapLine.ts, packages/ui/src/useReorderDragList.ts
- size: function
- cause: per-row recomputation of shared line layout
- confidence: sure

## useScrollSpy's ResizeObserver misses sections that mount after the effect ran
- where: packages/ui/src/useScrollSpy.ts:124 (useScrollSpy effect)
- scenario: `ids` stays the same but a section element mounts later (rendered lazily, or after data loads). The effect, keyed on `[root, measure]`, doesn't rerun, so that section is never observed. When it grows or shrinks without the container itself resizing, the tops below it move and nothing remeasures until the next `scroll`. The active section stays wrong.
- evidence: read
- severity: low
- size: function
- cause: observation set fixed at subscribe time
- confidence: likely

## Files read
packages/ui/src/overlays/rectAnchor.module.css
packages/ui/src/overlays/rectAnchor.tsx
packages/ui/src/pathThrough.ts
packages/ui/src/pbt.fixture.ts
packages/ui/src/repeatKeys.ts
packages/ui/src/revealInBox.ts
packages/ui/src/rovingDrawn.bench.ts
packages/ui/src/rowControls.ts
packages/ui/src/selectionRoving.ts
packages/ui/src/snap.ts
packages/ui/src/themes/testing/mountThemed.tsx
packages/ui/src/tiling.module.css
packages/ui/src/tiling.ts
packages/ui/src/useAsyncOptions.ts
packages/ui/src/useAttachRef.ts
packages/ui/src/useDebouncedText.ts
packages/ui/src/useEditDraft.ts
packages/ui/src/useFieldLocale.ts
packages/ui/src/useIdleSettle.ts
packages/ui/src/useRemovedRowFocus.ts
packages/ui/src/useReorderDragList.ts
packages/ui/src/useRovingTabIndex.ts
packages/ui/src/useRowNavigation.ts
packages/ui/src/useScrollSpy.ts
packages/ui/src/useTextDraft.ts
packages/ui/src/useTypeahead.ts
packages/ui/src/wrapLine.ts

<!-- done: 4 findings, files read: 27 -->
