## An overlapping scroll container can suppress scrolling on the topmost hit branch
- where: packages/core/src/interactions/actions/defaults/containerScroll.ts:107 (scrollablesAt)
- scenario: Two overlapping scrollable sibling groups are traversed A then B, with a promoted or higher-layer child of A painted above B at the pointer. When hitAt names that child, only B's branch is available to pastTop, so the wheel falls through instead of scrolling A.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: traversal discards all but one branch before hit classification
- confidence: likely

## Context menu preflight can reject a menu that becomes available when right-click selects its target
- where: packages/core/src/interactions/actions/defaults/contextMenu.ts:123 (contextMenuAction.enabled)
- scenario: Define a menu with a row whose showIf reads a selection-backed value from MenuSources.values. With nothing selected, right-click a rect. The preflight classifies the hit as selected but resolves rows against the empty selection and disables the action. Opening would have selected the rect first and resolved the row.
- evidence: read
- severity: medium
- fix: packages/routing/src/menus/menuHost.ts, packages/routing/src/menus/resolveMenu.ts
- size: design
- cause: menu preflight and opening resolve against different selection states
- confidence: sure

## Keyboard context menu preflight omits the world anchor used to open it
- where: packages/core/src/interactions/actions/defaults/contextMenu.ts:123 (contextMenuAction.enabled)
- scenario: A canvas with a MenuHost implementation that only offers a menu at a world point inside the page rejects Shift+F10 even with the selection and its anchor inside the page. The action supplies no world point to has, although it would supply the selection center to open.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: preflight does not resolve the keyboard request
- confidence: sure

## Right-clicking a child of a selected group drops the rest of the selection
- where: packages/core/src/interactions/actions/defaults/contextMenu.ts:47 (menuHitFor)
- scenario: Select a group and a separate rectangle, then right-click a leaf inside the group. The classifier checks the leaf id against the selection and marks it unselected. groupFor resolves the leaf to the already-selected group, but the action still replaces the selection with that group and chooses a group-only menu rather than preserving the mixed selection.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: selected status checked before resolving the group target
- confidence: sure

## Segment reach also changes the radius reserved for anchors
- where: packages/core/src/interactions/actions/defaults/segmentUnder.ts:23 (segmentUnder)
- scenario: Configure targets.segmentHitPx to 16 with targets.anchorHitPx at 8 on a mouse canvas. Ten pixels along a straight edge from its endpoint is outside the anchor target and on the segment, but segmentAt excludes it using a 16-pixel endpoint radius, so the insert-anchor action refuses it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEdit/insertPathAnchor.ts
- size: function
- cause: segment proximity and anchor exclusion use one tolerance
- confidence: sure

## Sliced pieces carry geometry metadata from the uncut path
- where: packages/core/src/interactions/actions/defaults/sliceOps.ts:103 (computeSliceOps)
- scenario: Use the star tool to create a parametric star and cut it in half. Both inserted paths retain the original star's generator data, so the shape controls can regenerate a complete star from either half. Per-anchor data likewise retains the original anchor indexing. The existing pieceData helper strips these fields for other path-producing operations.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: slice copies geometry-bound data verbatim
- confidence: likely

## A slice can insert pieces above an unrelated sibling when deleting a dependent
- where: packages/core/src/interactions/actions/defaults/sliceOps.ts:105 (computeSliceOps)
- scenario: Stack overlapping siblings in the order dependent D, source S, unrelated U. D depends on S and has been placed below S. Cutting S cascades to D, shifting U down to slot zero. The pieces still insert starting at S's former slot one, so they end up above U even though S was below it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/slice/slicePaths.ts
- size: design
- cause: replacement uses a pre-delete index without accounting for cascade
- confidence: sure

## Files read

packages/core/src/interactions/actions/defaults/cancelAll.ts
packages/core/src/interactions/actions/defaults/containerScroll.ts
packages/core/src/interactions/actions/defaults/contextMenu.ts
packages/core/src/interactions/actions/defaults/copySubtree.ts
packages/core/src/interactions/actions/defaults/index.ts
packages/core/src/interactions/actions/defaults/lockedReach.ts
packages/core/src/interactions/actions/defaults/nudgeSteps.ts
packages/core/src/interactions/actions/defaults/requiresOperands.ts
packages/core/src/interactions/actions/defaults/segmentUnder.ts
packages/core/src/interactions/actions/defaults/sliceOps.ts

<!-- done: 7 findings, files read: 10 -->
