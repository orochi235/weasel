# Findings: ui.part2

## useRemovedRowFocus drops focus when the focused row is moved, not remounted, by a reorder
- where: packages/ui/src/useRemovedRowFocus.ts:64 (useRemovedRowFocus, layout effect)
- scenario: a keyed list reorders so the row holding focus (or a control inside it) is moved by React with `insertBefore` on the same element. For a swap of rows i and i+1, React moves row i, the one that moved down. `insertBefore` on an attached node removes it first, so the browser blurs it and `document.activeElement` becomes `<body>` (the reason `moveBefore` was added to the DOM). The ref churn records the row in `held`, because `rowRef(id)` is a new callback every render. The effect then finds `moved` false, since `els.get(id) === was`, and `gone` undefined, since the row is still in `els`, so it returns without refocusing. Focus is left on the page and the next arrow key does nothing. This is what the hook says it prevents. `useRowNavigation`'s `focusLater` hides the problem only for its own Alt+arrow nudge. A drag reorder, a row's own "move up/down" control, a sort change, or a direct consumer of the hook loses focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/useRemovedRowFocus.ts
- size: line
- cause: same-element move is neither "moved" nor "gone"
- confidence: likely

## wrapLine measures every row once per row on each pointer move (quadratic layout reads)
- where: packages/ui/src/wrapLine.ts:40 (wrapLine, `row`)
- scenario: `useReorderDragList.computeTargetIndex` calls `line.row(el)` for each of n rows on every pointer move. `wrapLine`'s `row` calls `rows()` and `linesOf(all)`, which make one `getBoundingClientRect` per row, plus `alongLine` (`getComputedStyle`), every time it is called. That is n² rect reads and n style reads per move: 2,500 rect reads for a 50-chip wrapped list on every pointermove, all during a drag. The line set does not change within one measurement, so it should be computed once per pass.
- evidence: read
- severity: low
- fix: packages/ui/src/wrapLine.ts
- size: function
- cause: line grouping recomputed per row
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

<!-- done: 2 findings, files read: 27 -->
