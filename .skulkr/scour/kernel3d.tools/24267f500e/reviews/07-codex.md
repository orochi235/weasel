## The 3D session discards required planes that the gesture already lies in
- where: packages/kernel3d/src/snap/session3d.ts:229 (candidatesOf)
- scenario: Register a custom pointer source that offers a required ground plane with a placement mark and a second required target off the ground. A point gesture on the ground already meets the first candidate. The session drops it before the resolver can choose the feasible required candidate or publish its mark. The resolver explicitly admits a required member even when it adds no constraint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parallel rejection ignores required status
- confidence: sure

## A point trail that starts above the horizon cannot snap after it reaches the ground
- where: packages/kernel3d/src/snap/session3d.ts:82 (createSession3d)
- scenario: Use core's documented reusable pointSnap trail with a 3D snap dep and the ground grid. With a shallow camera above the ground, start the trail above the horizon and move it down to a point that casts onto the ground between grid lines. The session still requires a cast through its original press and returns the raw cursor point every frame. Placing at that same cursor point starts a fresh session and snaps, so the trail and the placed point disagree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a point query depends on a fixed press ray
- confidence: sure

## A replacement LOD record with the same generation reuses the old fold exclusions
- where: packages/kernel3d/src/snap/session3d.ts:202 (offeringOf)
- scenario: Keep a snap session open while replacing world.lod with a new createLodState record. Give each record one completed walk, with a different group folded in each. Both report generation 1, so the session still excludes the first group and its children, offers targets under the newly folded group, and passes custom sources the old drawnAs record. Each view record needs its own cache identity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache key lacks LOD record identity
- confidence: sure

## Built-in box sources offer targets from hidden scene layers
- where: packages/kernel3d/src/snap/sources.ts:26 (boxesNear)
- scenario: Put a reference cube on a layer, hide that layer, then click to place a footprint within snap reach of a cube corner on the ground. The box source still sees the cube through snapBoxes and renderOrderNodes, and the placement can jump to its corner. The alignment source similarly offers planes through the hidden cube via boxesInSlabs. Drawing and picking filter the hidden layer, while the built-in snap sources still use its targets.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/boxIndex.ts
- size: function
- cause: snap index uses render order without visibility filtering
- confidence: sure

## Returning to a previous orbit sample can be mistaken for a delayed camera write
- where: packages/kernel3d/src/tools.ts:65 (cameraStepper)
- scenario: With a synchronous camera dep, orbit to 10 px, then 20 px. Restore the camera object shown at 10 px through a saved camera or a home callback, then drag to 25 px. Both samples are still in written, so the lookup takes precedence over caughtUp and the action orbits 25 px from the original camera. It should orbit 5 px from the restored camera. At the default rate this yields yaw −0.15 instead of −0.09 from a zero-yaw start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acknowledged camera references still mask external writes
- confidence: sure

## World3d documentation promises snap targets on folded container boxes
- where: packages/kernel3d/src/world.ts:47 (World3d.lod)
- scenario: A host enables LOD and uses a box snap source expecting a container drawn as one box to pick and snap on that box, as the shared field comment describes. Picking sees the box, but offeringOf excludes the folded container and everything under it. The repository's December 17 decision explicitly gives folded boxes no snap target, so the field documentation should distinguish the two behaviors.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared documentation conflates picking and snap targets
- confidence: sure

## Files read
packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts
<!-- done: 6 findings, files read: 6 -->
