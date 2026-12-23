## The parallel-plane filter drops a required snap the gesture already meets
- where: packages/kernel3d/src/snap/session3d.ts:229 (candidatesOf)
- scenario: A custom 3D insert source offers a required ground-plane locus with a mark for the pointer, while another source offers a nearby optional point. The pointer already meets the required locus, so the resolver can retain it and display its mark even though it adds no positional constraint. The session strips it before resolution, so the required target and its mark disappear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parallel-plane filter ignores required candidates
- confidence: sure

## Hidden marks and their descendants still attract built-in snaps
- where: packages/kernel3d/src/snap/session3d.ts:201 (offeringOf)
- scenario: Hide a cube via its node flag or layer, then drag a visible cube near the hidden cube's former position. The renderer omits it, but both built-in box sources read document render-order nodes, which retain hidden nodes, and the session excludes only gesture subjects and nodes recorded as skipping by LOD. The drag can lock to the invisible cube and show its snap guides. Hiding a parent likewise leaves the subtree's targets available.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/boxIndex.ts, packages/kernel3d/src/snap/sources.ts
- size: function
- cause: snap box queries omit scene visibility gates
- confidence: sure

## A deferred camera host can retain every intermediate camera in an ongoing gesture
- where: packages/kernel3d/src/tools.ts:76 (cameraStepper)
- scenario: A controlled host coalesces camera writes and publishes the latest camera when the drag ends, keeping only one pending camera. During a long orbit or pan, each getter read still yields the original camera, so the gesture appends one snapshot per move and scans the entire growing history on each move. The host keeps one pending value, but the gesture retains all intermediate values and its move processing grows slower until release.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unbounded history of unacknowledged writes
- confidence: sure

## Camera getters that return snapshots cause a drag to rebase on its own writes
- where: packages/kernel3d/src/tools.ts:66 (cameraStepper)
- scenario: A controlled camera dep returns a fresh snapshot of its current camera on each get call. Orbit past the pitch limit and reverse the pointer slightly while its cumulative displacement still exceeds the limit. Each fresh snapshot looks like an external write, so the action rebases on the clamped pitch and immediately starts backing away from the limit. Stepping from the original camera and the cumulative displacement would keep the pitch clamped until the pointer returns past the threshold. The declared dep supports snapshot getters without an object identity requirement.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/cameraDep.ts
- size: design
- cause: object identity used as a camera revision
- confidence: sure

## Files read

packages/kernel3d/src/snap/session3d.ts
packages/kernel3d/src/snap/sources.ts
packages/kernel3d/src/testScene.ts
packages/kernel3d/src/toolSets.ts
packages/kernel3d/src/tools.ts
packages/kernel3d/src/world.ts

<!-- done: 4 findings, files read: 6 -->
