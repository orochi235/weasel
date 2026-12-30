## A pose override from a scene subscriber notifies override listeners before the scene pass finishes

- where: packages/core/src/core/scene/notifier.ts:112 (whenSettled)
- scenario: The first scene subscriber sets a pose override directly. The override's notification uses whenSettled with held at zero and emitting above zero, so override listeners run before the remaining scene subscribers. The same override inside a nested batch waits for the scene pass, as the notifier's settling contract requires.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: immediate callback branch ignores the in-progress emission
- confidence: sure

## Scene snapshots silently omit symbol-keyed payload fields

- where: packages/core/src/core/scene/owned.ts:54 (detachIn)
- scenario: A consumer types node data with a symbol-keyed metadata field and inserts a plain object with that field. scene.toJSON() still claims the original data type, but the detached object lacks the metadata because Object.keys excludes symbols. The same field can hold a mutable plain object that development ownership never freezes at line 79.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership and snapshot walks enumerate string keys only
- confidence: sure

## A path effect can depend on extra nodes that it never uses and cannot round-trip as a live SVG effect

- where: packages/core/src/core/scene/pathEffects/derive.ts:102 (pathEffectNode)
- scenario: Pass a bend-along effect and three valid source IDs to pathEffectNode. The scene keeps all three dependencies, but effectParts bends using only the first two. Deleting the third source deletes the effect even though it never contributed geometry. The SVG importer also rejects the live effect metadata because pathEffectFault requires exactly two sources. The constructor should enforce the same source contract.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/pathEffects/effects.ts
- size: design
- cause: the constructor accepts an unrestricted dependency list
- confidence: sure

## Underlines can bridge a pen lift when a ribbon starts exactly on it

- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:79 (liftsWithin)
- scenario: In textAlongParts with side 'path', use the compound path M0 0 H50 M0 100 H50 and five unadorned items of length 10 followed by a length-10 underlined item. The underline starts at distance 50, exactly the pen lift. Because only interior lifts are handled, the first sample goes to the end of the first subpath and the remaining samples go to the second, drawing a diagonal bridge. The underline should start at the second subpath's leading endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint sampling uses the default before side of a lift
- confidence: sure

## Underlines cut across corners on long paths

- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:103 (ribbonPart)
- scenario: Lay an underlined item of advance 10 over distances 995 through 1005 of M0 0 H1000 V1000 H9000, with side 'path'. There is a right-angle corner halfway through the item, but the full path is 10000 units long so sampling emits only the two endpoints. Both sides of the ribbon run diagonally across the turn. The ribbon should include the turn even when the rest of the path is long.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uniform sampling omits the run's known corner stations
- confidence: sure

## Equal decoration paint can restart its gradient at every item boundary

- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:61 (alike)
- scenario: A custom effectItems painter returns consecutive full-width bands with the same depth and independently constructed equal gradient fills. They satisfy EffectItem's documented joining conditions, but the reference comparisons emit two ribbons. A bounding-box gradient is evaluated against each ribbon separately, so it restarts at the cluster boundary. Equal paint should produce one ribbon across both items.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality of paint is tested by object identity
- confidence: sure

## The derived-path documentation excludes picking even though picking uses the derived path

- where: packages/core/src/core/scene/nodeTypes.ts:62 (NodeBase.derivePose)
- scenario: A custom mark with a fixed authored pose derives an outline with a hole. Its hit test can distinguish the hole because pickWalk passes the resolved derived path to the shape picker. The declaration says the path reaches only the painter, so a consumer following it would expect picking to use the same outline as the authored mark regardless of the derivation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale description of derived-path consumers
- confidence: sure

## Drawing a grid-quantized scene loses the quantize rule's method receiver

- where: packages/core/src/core/scene/outputGrid.ts:169 (drawnPoseOf)
- scenario: Supply a QuantizeRule object whose drawn method calls this.stored to reuse its snapping calculation. The stored edit path calls stored as a method, but the drawing path calls drawn as a detached function. As soon as the scene has a grid, this is undefined and the draw throws.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drawn is extracted from the rule without binding
- confidence: sure

## The saved-effect validator rejects the supported blend name

- where: packages/core/src/core/scene/pathEffects/effects.ts:104 (pathEffectFault)
- scenario: Validate the old saved effect { kind: 'blend', steps: 2 } with two sources using the public saved-effect validator. It reports an unknown kind even though pathEffectOf recognizes that record and the scene derives it as a tween. SVG import succeeds because it happens to normalize the record before calling the validator. The validation result should agree with the reader for the same saved effect.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/pathEffects/derive.ts
- size: function
- cause: validation bypasses saved kind normalization
- confidence: sure

## Files read

packages/core/src/core/scene/nodeTypes.ts
packages/core/src/core/scene/notifier.ts
packages/core/src/core/scene/opMemory.ts
packages/core/src/core/scene/opTable.ts
packages/core/src/core/scene/outerOps.ts
packages/core/src/core/scene/outputGrid.ts
packages/core/src/core/scene/outsideReads.ts
packages/core/src/core/scene/owned.ts
packages/core/src/core/scene/pathEffects/derive.ts
packages/core/src/core/scene/pathEffects/effects.ts
packages/core/src/core/scene/pathEffects/foundHidden.ts
packages/core/src/core/scene/pathEffects/index.ts
packages/core/src/core/scene/pathEffects/source.ts
packages/core/src/core/scene/pathEffects/textAlong.ts
packages/core/src/core/scene/pathEffects/textAlongBands.ts
packages/core/src/core/scene/pathEffects/tween.ts

<!-- done: 9 findings, files read: 16 -->
