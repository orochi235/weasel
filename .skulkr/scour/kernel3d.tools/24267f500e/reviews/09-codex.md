## A required plane is discarded when the gesture already lies in it
- where: packages/kernel3d/src/snap/session3d.ts:229 (candidatesOf)
- scenario: A custom insertion source offers a required plane coincident with the ground, with a mark showing the active construction plane. Every ground pointer position meets it. The direction-only filter drops it before the resolver can admit a required member that adds no constraint, so the construction-plane mark never appears. A required candidate the input can meet should reach the resolver.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parallel-plane optimization ignores required candidates
- confidence: sure

## Replacing a view's LOD record can leave snapping on the old exclusions
- where: packages/kernel3d/src/snap/session3d.ts:202 (offeringOf)
- scenario: A host swaps the optional world.lod record during a drag, for example when replacing the surface that draws the world. The old record has drawn a group folded once and the new one has drawn it open once. Both records report generation 1, so the session still excludes the group and its children and sends custom sources a drawnAs callback bound to the old record. The next frame should see the new record's open group and offer its children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache key omits LOD record identity
- confidence: sure

## A deferred camera host can retain every intermediate camera for an entire drag
- where: packages/kernel3d/src/tools.ts:67 (cameraStepper)
- scenario: A controlled camera host renders its first pending drag update and then coalesces further writes until the interaction settles, continuing to answer get() with that first camera. Every move slices the history from index zero and appends another camera. Memory grows with every move and each move copies the full history, even though the host only intends to render the latest value.
- evidence: read
- severity: low
- fix:
- size: design
- cause: strong history of unacknowledged camera writes
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 3 findings, files read: 6 -->
