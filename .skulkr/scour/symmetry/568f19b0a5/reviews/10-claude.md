## Baking drops a node's `derivePath`, and `derivePose` whenever `dependsOn` is a list of ids, so a derived copy loses its derivation
- where: packages/symmetry/src/bake.ts:131 (copySubtree)
- scenario: a symmetry group holds a node whose path or pose is derived: a connector with `derivePath` and `dependsOn: [a, b]`, or a label with `derivePose` pinned to `dependsOn: [shape]`. `bakeSymmetry` copies it: `derived` is true only for `dependsOn === 'children'`, and the spread passes `dependsOn`/`derivePose` only in that case and never passes `derivePath`. So each baked copy of the connector is a plain node with the authored fallback pose/path. It no longer draws the mirrored connector that the live copy drew, and it stops following its endpoints. What should happen: the copy keeps its derivation, re-aimed at the copied dependencies where they were copied too, or the node is reported in `skipped`.
- evidence: read (nodeTypes.ts: `derivePath`, `dependsOn: readonly NodeId[] | 'children'`)
- severity: medium
- fix: packages/symmetry/src/bake.ts
- size: function
- cause: copy spread lists a fixed subset of node function fields
- confidence: sure

## A baked copy of a nested non-symmetry copier keeps its `copiesFromPose`, which then repeats in world directions without the outer copy's turn or mirror
- where: packages/symmetry/src/bake.ts:145 (copySubtree)
- scenario: a symmetry group holds a group whose `copiesFromPose` comes from another package, for example one that repeats its children +50 in x. While live, core draws the mirrored copy's repeats as `m ∘ k`, so they run in −x (buildSceneTree chains `{ copy }` entries, and reachFrom composes `multiply(m, k)` the same way). After the bake, the copy keeps the same `copiesFromPose`. That function computes world affines from the copy's carried pose, so the repeats run in +x and the baked result no longer matches what was drawn. Nested *symmetry* groups avoid this because they are baked first. Other copiers are carried over as-is.
- evidence: read
- severity: low
- fix: packages/symmetry/src/bake.ts
- size: design
- cause: copy-producing function carried without conjugating by m
- confidence: likely

## With spacing 0, a repeat's or a wallpaper's step handle lies on top of the center handle and wins every press, so the center cannot be dragged
- where: packages/symmetry/src/guide.ts:66 (guideHandles), packages/symmetry/src/guide.ts:189 (hitTest)
- scenario: set a repeat's (or a wallpaper's) `spacing` to 0 from a control. `along('step', angle, 0)` places the step handle exactly at the center. It is pushed first, so it is "topmost", and on a tie hitTest keeps the first handle. Every press on the center therefore starts a step drag that changes angle and spacing, and the center cannot be moved through the guide. The same thing happens zoomed out: whenever `spacing × scale` is under `hitRadiusPx`, presses that land between the two handles go to step. A degenerate step handle should rank below the center, or not be shown.
- evidence: read
- severity: low
- fix: packages/symmetry/src/guide.ts
- size: line
- cause: handle order puts step above center with no degenerate-case guard
- confidence: sure

## A baked copy of an empty derived group keeps the original's uncarried pose
- where: packages/symmetry/src/bake.ts:127 (copySubtree)
- scenario: a symmetry group holds an empty group whose pose derives from its children (`dependsOn: 'children'`), and that group paints `data.background`/`data.border`. For a derived node, `pose = node.pose`, the authored pose under the old parent and not carried through `m`. With no children, `derivePose` returns null and the node falls back to that authored pose. So every copy lands on top of the original instead of at its mirrored or turned place.
- evidence: read
- severity: low
- fix: packages/symmetry/src/bake.ts
- size: line
- cause: derived node's fallback pose not carried
- confidence: likely

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 4 findings, files read: 11 -->
