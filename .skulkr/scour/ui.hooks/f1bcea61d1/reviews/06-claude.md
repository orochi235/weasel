# ui.part2 findings

## useDebouncedText keeps showing a write the owner refused
- where: packages/ui/src/useDebouncedText.ts:30 (settle) and :34 (the value-sync effect)
- scenario: `value` is "a"; the user types "ab"; the debounce commits, `settle` sets `lastExternal` to "ab" and calls `write("ab")`. The owner rejects or clamps the write and keeps `value` at "a". `value` never changes, so the effect keyed on `[value]` never runs, and `local` stays "ab" with `lastExternal` "ab". The field shows "ab" indefinitely while the bound value is "a". It should go back to "a" once the commit is not taken up (or at least on the next render where `value !== local` and nothing is pending).
- evidence: read
- severity: medium
- size: function
- cause: assumes every write is accepted; resync fires only when `value` changes
- confidence: likely

## useRemovedRowFocus can steal focus on a later, unrelated render
- where: packages/ui/src/useRemovedRowFocus.ts:52 (rowRef) and :59 (layout effect)
- scenario: a row element is rendered by a child that re-renders on its own state (a memoized row that swaps or unmounts its element), so its ref lets go with focus inside it in a commit where the hook's owner does not render. `held` keeps the entry because only the owner's layout effect clears it. Later the user clicks a non-focusable part of the page (activeElement = body) and some unrelated render of the owner runs the effect: `lost` is not empty, so focus jumps to the removed row's heir long after the removal. The entry should be dropped, or the removal handled, in the commit where it happened.
- evidence: read
- severity: low
- size: function
- cause: held entries outlive the commit they were recorded in
- confidence: likely

## A reorder drag measures its drop against the segment and index from the press
- where: packages/ui/src/useReorderDragList.ts:246 (onPointerDownRow → onEnd / liveTarget via computeTargetIndex(ev, index))
- scenario: rows are inserted or removed above the grabbed row while a drag runs (a live-updating layer list, a collaborator's edit). `index` is still the press-time index, so `unlockedSegment(items, index)` reads the bounds around whichever row now sits at that index. The drop can be clamped against the wrong locked walls, crossing a locked row or refusing a valid gap. The source index should be looked up again by `id` against the current `items`.
- evidence: read
- severity: low
- size: function
- cause: stale index captured at press
- confidence: likely

## useScrollSpy does not watch sections that mount after the container
- where: packages/ui/src/useScrollSpy.ts:118 (the observe effect)
- scenario: the container mounts with `ids` already set, but one section renders later (lazy content, a collapsed group that expands) while `ids` and `root` stay the same. The effect does not run again, so the ResizeObserver never observes that section. When it grows or shrinks, the following tops move with no `scroll` event and no resize of `root`, and `active` stays stale until the next scroll.
- evidence: read
- severity: low
- size: function
- cause: observation keyed on ids/root, not on which section elements exist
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
