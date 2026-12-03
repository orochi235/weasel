# Findings: ui.part2

## Typeahead in useRowNavigation moves focus without re-anchoring or calling onReach, unlike every other plain move
- where: packages/ui/src/useRowNavigation.ts:156 (rowKeyHandler, typeAhead)
- scenario: a list with `textOf`, `onReach` (selection follows focus) and `onExtend`, `anchorOnFocus` unset. Focus row 2 (anchor = row 2), type "k" → typeahead calls bare `focus(rows[hit].id)` and lands on row 10. `onReach` never fires, so the selection stays on row 2 while focus is on row 10, and `anchor.current` stays row 2 (`onFocus` only sets it with `??=`). Shift+Down then calls `onExtend(row 11, row 10)` and the consumer ranges from row 2 to row 11. Arrow, Home and End moves go through `go(id, index, false)`, which sets the anchor and calls `onReach`; typeahead should land the same way (`go(id, hit, false)`).
- evidence: read
- severity: medium
- size: line
- cause: typeahead bypasses `go`
- confidence: likely

## useDebouncedText keeps showing typed text a parent rejected
- where: packages/ui/src/useDebouncedText.ts:30 (settle)
- scenario: the parent's `write` validates and ignores the text (an unparseable number, say), leaving `value` unchanged. `settle(true)` has already set `lastExternal` to the rejected text, and `value` did not change, so the sync effect never runs. The control keeps showing the rejected text instead of returning to `value`. It only resyncs on some later external change. `lastExternal` records what was written, not what the parent accepted.
- evidence: read
- severity: low
- size: function
- cause: lastExternal set to written text, not observed value
- confidence: likely

## wrapLine reads every row's rect once per row on each pointer move (quadratic layout reads)
- where: packages/ui/src/wrapLine.ts:40 (wrapLine row)
- scenario: `useReorderDragList`'s `computeTargetIndex` calls `line.row(el)` for each of n rows on every pointer move. Each `row` call reruns `rows()` and `linesOf(all)`, which reads `getBoundingClientRect` on every row, plus `getComputedStyle` in `alongLine`. With 200 chips, one move does about 40,000 rect reads. The lines should be measured once per move, not once per row.
- evidence: read
- severity: low
- size: function
- cause: per-row recompute of shared line layout
- confidence: sure

## mountThemed's unmount runs RTL's global cleanup, which tears down every mounted fixture
- where: packages/ui/src/themes/testing/mountThemed.tsx:56 (unmount)
- scenario: a test mounts two themes to compare them (`a = mountThemed(t1, …)`, `b = mountThemed(t2, …)`) and calls `a.unmount()`. `cleanup()` unmounts every tree RTL rendered and removes their containers, so `b`'s nodes are detached and its later assertions read an empty or removed DOM. The fix keeps `render`'s own `unmount` and calls that instead.
- evidence: read
- severity: low
- fix: packages/ui/src/themes/testing/mountThemed.tsx
- size: line
- cause: global cleanup used for one fixture
- confidence: sure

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
