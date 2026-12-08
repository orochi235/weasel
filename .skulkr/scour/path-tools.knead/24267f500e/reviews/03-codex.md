## Knead deforms unrelated artwork when the selection has no editable outlines
- where: packages/path-tools/src/knead/kneadTargets.ts:31 (kneadTargets)
- scenario: Select a raster image beside an unlocked vector path and drag Knead over the vector path → the image produces no picked paths or text, so Knead falls back to all eligible artwork and deforms the unselected path. The selection should constrain the stroke even when it contains no eligible nodes, as ruled in docs/TODO.md.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback keyed to eligible leaves instead of selection presence
- confidence: sure

## Knead can apply one dab to the same path twice
- where: packages/path-tools/src/knead/kneadTargets.ts:29 (kneadTargets)
- scenario: A host supplies a group and one of its child paths as operands through createOperandList → leavesOf emits the child's ID twice, and the second pass in strokeFrom.dab deforms the path already produced by the first pass. A dab should affect each path once.
- evidence: read
- severity: low
- fix:
- size: line
- cause: expanded operand leaves are not deduplicated
- confidence: sure

## Knead reaches beyond its cursor ring when the view has unequal axis scales
- where: packages/path-tools/src/knead/knead.ts:67 (worldRadius)
- scenario: With a 40 px radius and view scale {x: 2, y: 1}, a path anchor 60 screen px horizontally from the brush center still moves. pxReach returns 40 world units, which gives the world disc an 80 px horizontal radius on screen. The same disc test can also outline text outside the visible ring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scalar world radius used for a screen-space brush
- confidence: sure

## Knead misses text first reached on the last pointer move
- where: packages/path-tools/src/knead/knead.ts:90 (strokeFrom.dab)
- scenario: Move the brush from just outside a text box's reach to overlap it, then release without another move → conversion tests only the previous center, so the visible brush reaches the text but it stays live. The documented contact rule calls for outlining as soon as the brush reaches its drawn box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: contact checks lag one pointer sample
- confidence: sure

## Switching paths directly through the host carries the old path's anchor selection
- where: packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)
- scenario: Create a host on path A with anchor 2 selected, then call host.setEditingId('B') with another path that has a corner at index 2 → the host exposes B and A's selected index together, so the fillet panel treats B's corner as selected. The canvas dep clears anchor indices when it switches IDs, but direct host calls bypass that reset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection persists across target identity changes
- confidence: sure

## Handle snapping rejects negative finite angle steps
- where: packages/path-tools/src/handleSnap/handleSnap.ts:58 (handleSnapSource)
- scenario: Configure angleStep to -45° from a clockwise angle setting, set opposite to false and drag a handle to 43° → no candidates are offered even though 45° is a multiple of -45° and is within reach. The option documents zero and nonfinite values as disabling steps, and the underlying stepAngles helper accepts signed finite nonzero steps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sign check disables valid step magnitudes
- confidence: sure

## Handle snapping misses step directions across the half-turn for custom increments
- where: packages/path-tools/src/handleSnap/handleSnap.ts:59 (handleSnapSource)
- scenario: With a 70° step, 6° reach and opposite disabled, drag to −151° → the source offers −210°, −140° and −70°, none in reach. The 210° step is the same direction as −150° and is only 1° away. Candidate enumeration around atan2's signed angle omits that step before the snap session can wrap it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unwrapped candidate enumeration before circular comparison
- confidence: sure

## Changing the editable predicate can change the open path without notifying its subscribers
- where: packages/path-tools/src/host/usePathEditMode.ts:30 (usePathEditMode)
- scenario: Mount on an editable path with a memoized panel subscribed to pathEdit, then rerender the hook owner with an editable predicate that rejects that path → the ref updates at commit and editingId() returns null, but the host emits no change. The panel can keep displaying the old path until an unrelated event refreshes it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/host/createPathEditHost.ts
- size: function
- cause: live predicate update bypasses store notification
- confidence: sure

## A target-only host calls close again after the target has closed
- where: packages/path-tools/src/host/createPathEditHost.ts:77 (createPathEditHost)
- scenario: Construct a host with a target and no modes registry, open a path and call setEditingId(null) twice → both calls invoke target.close() because inMode() is unconditionally true without a registry. A target that requires an active edit can throw on the second call, even though its contract promises close is called only while editing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absence of a registry treated as proof that the target is open
- confidence: sure

## Files read

packages/path-tools/src/handleSnap/handleSnap.ts
packages/path-tools/src/host/createPathEditHost.ts
packages/path-tools/src/host/usePathEditMode.ts
packages/path-tools/src/icons.gen.ts
packages/path-tools/src/icons.table.ts
packages/path-tools/src/index.ts
packages/path-tools/src/kitSettings.ts
packages/path-tools/src/knead/knead.ts
packages/path-tools/src/knead/kneadTargets.ts

<!-- done: 9 findings, files read: 9 -->
