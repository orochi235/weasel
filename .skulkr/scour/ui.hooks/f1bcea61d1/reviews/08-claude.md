# ui.part2 findings

## Typeahead moves focus without the plain-move path: no `onReach`, no re-anchor, so a selection-follows-focus Tree does not select the row typed to
- where: packages/ui/src/useRowNavigation.ts:152 (rowKeyHandler, typeAhead)
- scenario: Tree with `selectionFollowsFocus` (useTreeNav passes `onReach` that selects). Arrow Down selects each row reached via `go` → `onReach`. Typing "b" lands focus on "Banana" through `focus(rows[hit].id)` only: `onReach` never runs, so the selection stays on the old row while focus sits on Banana; `anchor.current` also stays on the old row (anchorOnFocus unset), so a following Shift+Down extends from the previous row rather than Banana. Should go through `go(id, hit, false)` like every other plain move.
- evidence: read (useTreeNav.ts:47 wires `onReach` to select)
- severity: medium
- fix: packages/ui/src/useRowNavigation.ts
- size: line
- cause: typeahead bypasses `go`
- confidence: sure

## A section that mounts after the spy subscribed is never resize-observed
- where: packages/ui/src/useScrollSpy.ts:121 (useScrollSpy effect)
- scenario: `ids` stays the same but a section element renders later (lazy content, a section behind a condition) or is replaced by a new element; the effect only re-runs on `root`/`measure` change, so the new element is not observed. When it grows, tops below it move with no `scroll` event and no observed resize (the root's own box does not change size), so `active` stays stale until the reader scrolls.
- evidence: read
- severity: low
- size: function
- cause: observer set built once per subscription
- confidence: likely

## The tab stop is not re-placed when an item is hidden by a class or style change
- where: packages/ui/src/useRovingTabIndex.ts:122 (listen)
- scenario: the item holding `tabIndex=0` gets a class giving it `display: none` (no `hidden`/`inert`/`disabled` attribute, and the container does not re-render). The MutationObserver's `attributeFilter` omits `class`/`style`, so `place` never runs; the only tab stop is undrawn and Tab skips the whole container, though `canStop` would reject that item.
- evidence: read
- severity: low
- size: line
- cause: attributeFilter narrower than canStop's inputs
- confidence: likely

## A write the owner rejects leaves the field showing text that was never applied
- where: packages/ui/src/useDebouncedText.ts:34 (useDebouncedText value effect)
- scenario: value "x"; user types "xy"; the debounce writes "xy" and sets `lastExternal = "xy"`; the owner rejects it and keeps passing "x". `value` never changed, so the effect does not run and `local` stays "xy" indefinitely, out of step with the committed value.
- evidence: read
- severity: low
- size: function
- cause: reset keyed on value change, not on value vs last write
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
