## walkControls takes Left/Right/Escape from text inputs, sliders and selects in a row's control cell
- where: packages/ui/src/rowControls.ts:28 (walkControls)
- scenario: a layer list (ItemList, or a treegrid Tree) whose row controls hold an `<input type="text">`, `<input type="range">` (an opacity slider) or a `<select>`; all of them match `CONTROL_SELECTOR`. Focus in the text input, press Left to move the caret: `walkControls` calls `preventDefault()` and moves focus to the previous control or back to the row, so the caret never moves and the slider never steps. It should leave keys alone when the focused control edits its own value with them, as `useRovingTabIndex`'s doc says compound controls need.
- evidence: read (callers `ItemList/useRowInput.ts:87`, `Tree/treeGridKeys.ts:24-25` forward every Left/Right/Escape from the cell)
- severity: medium
- fix: packages/ui/src/rowControls.ts
- size: function
- cause: no check for value-editing controls
- confidence: likely

## useDebouncedText keeps showing a write the owner rejected
- where: packages/ui/src/useDebouncedText.ts:27 (settle) and :33 (the value effect)
- scenario: `value` is "ab". The user types "abc", and the debounced write commits it: `lastExternal` becomes "abc". The owner rejects the write (validation, a clamp that leaves the value as it was), so `value` stays "ab". The effect depends on `[value]`, which did not change, so it never runs again, and `local` shows "abc" indefinitely while the real value is "ab". It should fall back to "ab" (compare `value` with the write after it lands, or reset `lastExternal` so a following render reconciles).
- evidence: read
- severity: medium
- size: function
- cause: reconciliation keyed only on `value` changing
- confidence: likely

## The range anchor stays on a deleted row
- where: packages/ui/src/useRowNavigation.ts:150 (onFocus)
- scenario: with `anchorOnFocus` unset, the user focuses row B (anchor = B) and deletes it. `useRemovedRowFocus` focuses the heir C, but `onFocus` does `anchor.current ??= id`, which keeps "B" because it is not null. The next Shift+Down calls `onExtend(D, C)`, and a selection that reads `anchor` ranges from an id that is no longer in `rows` (no range, or a range from a stale index). It should re-anchor when the anchor's row is gone, e.g. when `rows` no longer contains `anchor.current`.
- evidence: read
- severity: medium
- size: line
- cause: `??=` never replaces a stale anchor
- confidence: likely

## scrollTo a section near the end marks a different section once the scroll settles
- where: packages/ui/src/useScrollSpy.ts:157 (scrollTo's release → measure) with pickActiveSection:38
- scenario: a settings rail whose last two sections, B and C, both fit inside the container at the end of its scroll. Click B: the hold marks B, the container scrolls to its end because B cannot reach the top, and then `release` runs `measure`. `heightAtEnd` applies, and `pickActiveSection` picks the last section showing, C. The rail jumps from the section the reader clicked to C. The clicked section should stay marked until the reader scrolls.
- evidence: read
- severity: low
- size: function
- cause: end rule overrides an explicit pick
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
