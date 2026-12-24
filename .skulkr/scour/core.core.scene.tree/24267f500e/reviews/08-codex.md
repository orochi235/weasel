## A held child list for an empty node misses its first child
- where: packages/core/src/core/scene/treeReads.ts:26 (childrenOf)
- scenario: Read and retain the child list of a newly added empty group, then add its first child. The read returns a detached empty array because siblingsOf creates the group's actual list lazily. The retained list stays empty despite the live-view contract in Scene.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeReads.ts, packages/core/src/core/scene/nodeStore.ts
- size: function
- cause: child storage is allocated after the live read
- confidence: sure

## Undo can skip an add solely because the new node depends on itself
- where: packages/core/src/core/scene/treeChecks.ts:36 (newlyDependedOn)
- scenario: Add an explicitly named node with its own id in dependsOn, as can happen when retargeting a graph edge to the node being inserted. The reverse index accepts the cycle. Undo considers the node itself a new dependent and skips removal, although removing it leaves no live dependent referencing that id.
- evidence: read
- severity: low
- size: line
- cause: the node being removed counts as an outside dependent
- confidence: sure

## A missing id can expand to live nodes in the public removal closure
- where: packages/core/src/core/scene/treeEdits.ts:153 (removalClosure)
- scenario: Create a connector that names an endpoint id before the endpoint enters the scene, as setDependsOn explicitly supports. Ask for removalClosure of the missing endpoint. The reverse dependency walk returns the connector as well as the missing endpoint, although Scene.removalClosure documents that ids outside the scene come back unchanged.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/nodeStore.ts
- size: line
- cause: closure traversal follows reverse edges from missing roots
- confidence: sure

## childrenOf documents paint order but returns sibling order across layers
- where: packages/core/src/core/scene/types.ts:121 (Scene.childrenOf)
- scenario: Add a foreground child first and a background child second to a group on the background layer. A caller using the last child as the topmost painted child under the documented ordering picks the background child. Rendering paints the foreground child on top because layer order takes precedence.
- evidence: read
- severity: low
- size: line
- cause: the read contract conflates sibling order with layer-major paint order
- confidence: sure

## Files read

packages/core/src/core/scene/strategyView.ts
packages/core/src/core/scene/testing/makeScene.ts
packages/core/src/core/scene/touchJournal.ts
packages/core/src/core/scene/treeChecks.ts
packages/core/src/core/scene/treeEdits.ts
packages/core/src/core/scene/treeOrder.ts
packages/core/src/core/scene/treeReads.ts
packages/core/src/core/scene/treeShape.ts
packages/core/src/core/scene/trivialScene.ts
packages/core/src/core/scene/types.ts
packages/core/src/core/scene/unionOfChildren.ts
packages/core/src/core/scene/unitScopes.ts
packages/core/src/core/scene/useEditingSession.ts
packages/core/src/core/scene/useScene.ts
packages/core/src/core/scene/useSceneOptions.ts
packages/core/src/core/scene/worldSave.ts

<!-- done: 4 findings, files read: 16 -->
