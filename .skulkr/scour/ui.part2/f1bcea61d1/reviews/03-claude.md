# ui.part2 findings

## wrapLine re-measures every row and rebuilds every line once per row, so each pointer move costs O(n²) layout reads
- where: packages/ui/src/wrapLine.ts:41 (wrapLine → row)
- scenario: `useReorderDragList`'s `computeTargetIndex` calls `line.row(el)` for every row on every pointer move. With `line: wrapLine(...)`, each of those calls runs `rows()`, then `linesOf(all)`, which reads `getBoundingClientRect` of every row, and then `alongLine(all)`, which calls `getComputedStyle` once. With 150 chips in a wrapping flex row, one pointermove therefore makes about 22,500 rect reads and 150 computed-style reads, where 150 rect reads and one style read would do. Dragging a large chip set stutters. The lines and the direction should be computed once per measurement pass, not once per row.
- evidence: read
- severity: low
- fix: packages/ui/src/wrapLine.ts
- size: function
- cause: per-row recomputation of shared line layout
- confidence: sure

## focusLater's expiry rides a bare requestAnimationFrame, which never fires in a hidden tab, so a later unrelated render pulls focus
- where: packages/ui/src/useRowNavigation.ts:115 (useRowNavigation → focusLater)
- scenario: Alt+Down nudges a row, so `onNudge` returns undefined and `focusLater(id)` sets `pending`. The consumer doesn't re-render (for example, a nudge refused upstream), and the tab is hidden before the next frame. rAF is suspended in a background tab, so `pending` is never cleared. Later, possibly minutes after the user has moved focus elsewhere in the page, the next unrelated render runs the layout effect and focuses that row. The doc promises "if one comes within a frame". The window should be bounded by a timer that runs while the tab is hidden, or the expiry rebased on visibility.
- evidence: read
- severity: low
- fix: packages/ui/src/useRowNavigation.ts
- size: line
- cause: one-shot rAF used as a timeout
- confidence: likely

## useScrollSpy's ResizeObserver only watches the sections present when the root first appeared, so later-mounted sections never trigger a re-measure
- where: packages/ui/src/useScrollSpy.ts:126 (useScrollSpy, observer effect)
- scenario: A settings pane mounts its scroll container, and its sections render a commit later (lazy content, data arriving), with `ids` unchanged. The effect ran once at the root's mount: `sectionIn` found nothing, so nothing is observed, and the initial `measure()` set `active` to null. Until the user scrolls, no measurement runs, and when a section grows or shrinks no scroll event fires. The rail stays on a stale or null section. The effect's deps are `[root, measure]`, and neither changes when a section element mounts or is replaced.
- evidence: read
- severity: low
- fix: packages/ui/src/useScrollSpy.ts
- size: function
- cause: section set observed once, keyed only on ids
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

<!-- done: 3 findings, files read: 27 -->
