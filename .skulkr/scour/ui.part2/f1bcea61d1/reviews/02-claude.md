## Typeahead moves focus without `onReach` or the anchor, so a selection-follows-focus Tree does not select the row typed to
- where: packages/ui/src/useRowNavigation.ts:160 (rowKeyHandler → typeAhead)
- scenario: a `Tree` with `selectionFollowsFocus` (useTreeNav.ts:47 selects in `onReach`). Down arrow on row "Alpha" goes through `go`, which sets `anchor.current` and calls `onReach`, so the row is selected. Typing "g" instead moves focus to "Gamma" through a bare `focus(rows[hit].id)`: `onReach` never runs, so "Gamma" is focused while "Alpha" stays selected. Also, Tree does not set `anchorOnFocus`, so `onFocus` leaves the anchor on the old row (`anchor.current ??= id`), and a following Shift+Down extends the range from "Alpha" rather than from "Gamma". The move should land the way every other plain move does: through `go(id, hit, false)`.
- evidence: read (useRowNavigation.ts `typeAhead` vs `go`; useTreeNav.ts onReach)
- severity: medium
- fix: packages/ui/src/useRowNavigation.ts
- size: line
- cause: typeahead move bypasses `go`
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

<!-- done: 1 findings, files read: 27 -->
