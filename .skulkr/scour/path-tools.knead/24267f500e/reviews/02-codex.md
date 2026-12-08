## A negative finite handle angle step silently disables step snapping
- where: packages/path-tools/src/handleSnap/handleSnap.ts:58 (handleSnapSource)
- scenario: Pass `angleStep: -Math.PI / 4` and drag a handle without an opposite handle to 43°. The source yields nothing, so the handle stays at 43° instead of snapping to 45°, which is a multiple of the supplied step. The option documents zero and non-finite values as disabling steps, and `stepAngles` supports negative steps.
- evidence: read
- severity: low
- fix: packages/path-tools/src/handleSnap/handleSnap.ts
- size: line
- cause: positive-only step guard
- confidence: sure

## A failed mode transition changes the host's held path
- where: packages/path-tools/src/host/createPathEditHost.ts:80 (setEditingId)
- scenario: Create a host on path A in the registered path-edit mode with an unregistered `exitMode`. Closing it assigns null before the registry throws for the unknown exit mode. The mode stays in path edit, readers now see no open path, and subscribers receive no change notification. A rejected close should leave A open.
- evidence: read
- severity: low
- fix: packages/path-tools/src/host/createPathEditHost.ts
- size: function
- cause: target mutation before a fallible mode switch
- confidence: sure

## An empty-string path id is treated as a close in a mode-backed host
- where: packages/path-tools/src/host/createPathEditHost.ts:81 (setEditingId), packages/path-tools/src/host/usePathEditMode.ts:27 (usePathEditMode)
- scenario: Start the hook with `id: ''`, or call `setEditingId('')` on an existing mode-backed host. The hook starts in normal mode, and the setter either stays out of path edit or exits it. The host accepts a string id and uses null to mean closed. Without modes it already reports the empty-string id as open.
- evidence: read
- severity: low
- fix: packages/path-tools/src/host/createPathEditHost.ts, packages/path-tools/src/host/usePathEditMode.ts
- size: line
- cause: truthiness checks on nullable ids
- confidence: sure

## Changing the editable predicate leaves path-edit subscribers stale
- where: packages/path-tools/src/host/usePathEditMode.ts:24 (usePathEditMode)
- scenario: Open A with selected anchors and change the hook's `editable` prop so A is ineligible. The predicate ref updates at commit, but the host and mode registry emit nothing. A panel subscribed to the same store can keep showing A's anchor controls until an unrelated update, even though `editingId()` now returns null. A panel that renders in the same update can also read the previous predicate because the ref is updated after render.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/host/usePathEditMode.ts, packages/path-tools/src/host/createPathEditHost.ts
- size: function
- cause: predicate changes bypass store notifications
- confidence: sure

## Knead deforms paths outside the visible brush ring under non-uniform zoom
- where: packages/path-tools/src/knead/knead.ts:67 (worldRadius)
- scenario: With view scale `{x: 2, y: 1}` and a 40px brush, put an anchor 30 world units horizontally from the center and move the pointer. The anchor is 60px away on screen, outside the 40px cursor ring, but the 40-world-unit disc gives it positive weight. The same oversized reach can convert text outside the ring.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/knead.ts
- size: function
- cause: one world radius from the less zoomed axis
- confidence: sure

## A stationary or zero-strength Knead dab can replace editable text
- where: packages/path-tools/src/knead/knead.ts:90 (strokeFrom)
- scenario: Invoke Knead over a text node with `strength: 0`, then move and commit. The dab converts the text and commits that conversion even though `kneadPath` immediately returns its input. A repeated world point has the same effect if the brush meets text on a zero-motion dab. A dab that applies no deformation should leave editable text in place.
- evidence: read
- severity: low
- fix: packages/path-tools/src/knead/knead.ts
- size: line
- cause: outline conversion precedes no-op detection
- confidence: sure

## Knead applies each dab twice to a path selected through both itself and its group
- where: packages/path-tools/src/knead/kneadTargets.ts:29 (kneadTargets)
- scenario: Supply a group and one of its path children as operands. Group expansion includes the child, then the explicit child operand includes it again. `pathNodesOf` preserves both occurrences. The second iteration of the dab reads the first iteration's new path and pushes it again with the same delta, so selecting the child as well changes the brush strength for that path.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/kneadTargets.ts
- size: line
- cause: overlapping operand leaves are not deduplicated
- confidence: sure

## The package entry example overstates what the combined preset enables
- where: packages/path-tools/src/index.ts:4 (package documentation)
- scenario: Mount the documented `features={[presets.draw, pathTools.pathTools]}` expecting all path-editing families. Handle snapping and Drape are absent because the combined preset deliberately excludes them. The example should identify those separate opt-ins.
- evidence: read
- severity: low
- fix: packages/path-tools/src/index.ts
- size: line
- cause: aggregate preset documentation omits intentional exclusions
- confidence: sure

## Knead drops motion between the last move event and release
- where: packages/path-tools/src/knead/knead.ts:160 (kneadAction)
- scenario: Start a stroke at x=0, get a move at x=10, and release at x=20 before another move arrives. The dispatcher sends x=20 to `onEnd` without a final `onMove`. Knead discards that point, so geometry and last-operation replay both stop at x=10.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/knead/knead.ts
- size: function
- cause: release coordinates ignored
- confidence: sure

## A failing Knead commit can leave the text conversion journal open
- where: packages/path-tools/src/knead/knead.ts:105 (strokeFrom)
- scenario: Knead converts a text node on a move, then the host's `applyOps` throws while committing the deformation. `outlineSession.commit` runs the apply callback before closing the journal. The dispatcher drops the gesture handle before calling `onEnd` and logs the exception, so no subsequent cancel puts the text back or closes the journal.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/shared/outlineSession.ts
- size: function
- cause: journal cleanup skipped when the apply callback throws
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

<!-- done: 10 findings, files read: 9 -->
