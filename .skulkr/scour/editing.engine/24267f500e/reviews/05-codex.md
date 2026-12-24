## OS paste skips valid native clipboard flavors after an invalid first flavor
- where: packages/editing/src/ingest/weaselJsonHandler.ts:65 (kitWeaselJsonHandler.handle)
- scenario: An arrival carries a malformed custom-MIME item followed by a valid weasel snapshot in an SVG's metadata. Both items match the native handler, but it parses only the first and the router has already removed both from consideration. Paste should use the valid native snapshot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-match flavor selection
- confidence: sure

## Outline operands bypass the lock gate applied to path operands
- where: packages/editing/src/deps/sceneLeaves.ts:106 (createSceneBooleansAdapter.getOutline)
- scenario: A host supplies explicit operands through SceneLeafReads, including an outlined text mark in a locked group and an unlocked overlapping path. The locked mark can return a world outline and enter the boolean calculation. A locked mark with a stored path is excluded through leafPath. Both representations should respect the lock.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: outline fallback omits lock check
- confidence: sure

## The kit binding sweep skips the image and opacity scrub tools
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:132 (builtinTools)
- scenario: The binding-ID and phase tests run sweepKit. The image and opacity scrub hooks are exported as functions, which module scanning does not instantiate, and builtinTools calls neither. Their binding IDs and phases therefore escape the sweep, including both opacity wheel bindings and its hook-owned action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete hook fixture
- confidence: sure

## Range clicks reuse an old anchor after the selection changes away and back
- where: packages/editing/src/selection/useSelection.ts:83 (createSelection.applyClick)
- scenario: In row order A, B, C, D, click A then Shift-click C, leaving A, B, C with A as anchor. Clear and restore that selection through the adapter, then Shift-click D. The equal ID list revives A as anchor, so the range goes from A through D. After an external replacement, the click policy says the range should start at the last selected ID, C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor validity inferred from selection contents
- confidence: sure

## The imperative selection getter exposes the store's array as mutable
- where: packages/editing/src/selection/useSelection.ts:50 (createSelection.get)
- scenario: A host sorts the array returned by selection.get() to order the selected nodes for a menu command. The operation typechecks and mutates the store's live selection in place. Subscribers hear no change, and a later range press can use a different last ID. An imperative read should leave the stored order and its subscriptions intact.
- evidence: read
- severity: medium
- fix: packages/routing/src/vocabulary.ts
- size: design
- cause: readonly store snapshot cast to mutable array
- confidence: sure

## Files read

packages/editing/src/deps/presetDeps.tsx
packages/editing/src/deps/resizePolicy.ts
packages/editing/src/deps/sceneLeaves.ts
packages/editing/src/engine.ts
packages/editing/src/engineStandardActions.ts
packages/editing/src/groups.ts
packages/editing/src/icons.gen.ts
packages/editing/src/icons.table.ts
packages/editing/src/index.ts
packages/editing/src/ingest/ghost.ts
packages/editing/src/ingest/imageHandler.ts
packages/editing/src/ingest/kitHandlers.ts
packages/editing/src/ingest/svgHandler.ts
packages/editing/src/ingest/weaselJsonHandler.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitActionParams.allow.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx
packages/editing/src/integration/interactions/actions/pbt.fixture.ts
packages/editing/src/namedPresets.ts
packages/editing/src/presets.ts
packages/editing/src/selection/useSelection.ts
packages/editing/src/test-seams.ts
packages/editing/src/useStandardActions.ts

<!-- done: 5 findings, files read: 22 -->
