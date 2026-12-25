## Loading a scene can re-snap locked nodes that a grid edit left alone
- where: packages/core/src/core/scene/outputGrid.ts:106 (quantizedSpecs)
- scenario: Lock a node whose width is off the next grid, change the document grid, and save. quantizePass skips the locked node, but loadState runs quantizedSpecs on every saved spec and changes its width on reload. The saved and reloaded locked geometry should agree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts
- size: design
- cause: load-time quantization bypasses lock policy
- confidence: sure

## Registered op replay loses the receiver that initial application supplies
- where: packages/core/src/core/scene/opTable.ts:97 (run)
- scenario: Register a handler object with an ordinary apply and revert method that use this to access a backing store on the handler. Scene.run applies it through handler.apply(payload), but undo invokes the extracted revert function with undefined this and throws. Both directions should call methods with the registered handler as receiver.
- evidence: read
- severity: medium
- size: line
- cause: conditional expression extracts an unbound method
- confidence: sure

## A nested edit from a subscriber can flush callbacks before the outer notification finishes
- where: packages/core/src/core/scene/notifier.ts:35 (flush)
- scenario: A batch queues a whenSettled callback and has two scene subscribers. The first subscriber performs one guarded follow-up edit synchronously. That edit's notification flushes the outer batch's callback before the outer notification reaches its second subscriber. The outer callback should run after its notification has finished reaching subscribers.
- evidence: read
- severity: low
- size: function
- cause: flush tracks edit holds but ignores notifications in progress
- confidence: sure

## Relayering a source can leave path-effect geometry stale
- where: packages/core/src/core/scene/pathEffects/derive.ts:112 (current)
- scenario: A consumer supplies an EffectSourceReader that chooses a source outline by dep.node.layer. Scene.setLayer changes only the layer of that source. The enclosing scene memo checks layers and re-enters the derivation, but its private cache returns the old outline and bounds. Both should reflect the source's new layer.
- evidence: read
- severity: medium
- size: function
- cause: dependency layer is absent from the inner memo key
- confidence: sure

## Text decorations draw bridges over gaps between path contours
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:66 (ribbonPart)
- scenario: Lay underlined text over a guide with two separated line segments in one path, with the underline spanning their move-to break. Glyphs are laid on the segments, but the ribbon polygon connects samples on opposite sides of the jump and paints across the empty space. The underline should be split at the run's lift.
- evidence: read
- severity: medium
- size: function
- cause: ribbon sampling ignores track lifts
- confidence: sure

## Fitting mixed-width underlined text can erase part of an earlier item's underline
- where: packages/core/src/core/scene/pathEffects/textAlongBands.ts:45 (bandParts)
- scenario: Fit adjacent underlined items with lengths 30 and 10 onto an open run of length 20. The gap is -20, so both centers land at 15 and both items are kept. The first band spans 0 to 30 and the second 10 to 20. Joining by replacing the first band's end with 20 erases its final 10 units, even though its glyph still paints in full.
- evidence: read
- severity: low
- size: line
- cause: merged ribbon endpoint can move backward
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

<!-- done: 6 findings, files read: 16 -->
