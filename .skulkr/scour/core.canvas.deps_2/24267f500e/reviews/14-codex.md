## Page clamping uses the paper plane for an insert on a different plane
- where: packages/core/src/canvas/deps/insertSite.ts:93 (insertSite)
- scenario: Turn the pasteboard off and insert into an ink-layer group on a page whose paper layer has parallax. If the paper page spans x=110–210 in its own plane and x=55–105 in the ordinary ink plane, an ink rect at x=60–65 is already on that page. The insert dep passes that ink-plane pose to `local`, which clamps it against x=110–210 instead. The page clip is projected to x=55–105, so the inserted rect can disappear entirely.
- evidence: read
- severity: medium
- size: function
- cause: page rectangle and inserted pose measured in different planes
- confidence: sure

## Outlining a turned rect-kind line drops its frame
- where: packages/core/src/canvas/deps/pathLeaf.ts:49 (storePiece)
- scenario: Outline the stroke of a vertical box-backed path with a zero-width pose such as `{ kind: 'rect', x: 10, y: 0, width: 0, height: 40, rotation: 0.7 }` using the default pose descriptor. The outline has width, so storage unrotates it and creates a new pose with `fromBounds`. The new pose is a plain RectPath, for which the default descriptor ignores `withRotation` and `withTransform`. The outline then draws in its unrotated storage frame instead of over the stroke it replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.ts
- size: function
- cause: widening rebuilds a pose whose descriptor dispatch differs from the source
- confidence: sure

## Transform preview omits data-only writes from earlier followers
- where: packages/core/src/canvas/deps/pathEditCommits.ts:203 (createTransformPreview)
- scenario: Register a transform follower before the path-edit follower that updates a linked node's constraint data without moving that node, using the supported data-only preview entry and a setData op at commit. Drag the other node in the link. Preview reads the linked node's original data because it only copies entries whose ids are in the pose map. Commit reads the patched data and also treats that data-only node as transformed, so it can skip the link that preview followed. The previewed deformation can disappear on release.
- evidence: read
- severity: medium
- size: function
- cause: pending node data is indexed only by posed ids during preview
- confidence: sure

## Transform preview leaves dependents visible when their source will be deleted
- where: packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)
- scenario: A documented `finishTransform` extension removes an obsolete helper mark that has a dependent label elsewhere in the scene. The drag preview hides only the helper. Releasing the drag deletes both the helper and the label via the scene removal cascade. The preview should hide the label as well.
- evidence: read
- severity: low
- size: function
- cause: preview reports explicit removals without expanding the scene removal closure
- confidence: sure

## An extension's cascade deletion can abort another extension's edit
- where: packages/core/src/canvas/deps/pathEditCommits.ts:89 (otherOps)
- scenario: One path-edit extension returns a removal for a helper mark and a second returns a data patch for the helper's dependent label. Both nodes exist when the ops are built. If the removal comes first, its cascade deletes the label, then the label's setData targets a missing node and the edit fails. If the update comes first, the batch can succeed and both nodes are deleted. Extension order should not decide whether this edit commits.
- evidence: read
- severity: low
- size: function
- cause: writes to nodes in a deletion cascade survive removal merging
- confidence: sure

## Mode exit skips the default tool in a shared active slot
- where: packages/core/src/canvas/deps/modeDefaultTool.ts:15 (useModeDefaultToolDepSource)
- scenario: Two canvases share an active-tool slot and mode registry. Only canvas A mounts the mode's default tool. Mode entry activates that tool through A. After selecting a tool available in both canvases, invoke the exit shortcut on B. B's dep reports no default because it only checks B's registry, so the shortcut leaves the mode immediately. The same shortcut on A returns to the default tool first.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/useModeDefaultTool.ts, packages/routing/src/tools/returnToModeDefault.ts
- size: design
- cause: exit resolves the default against one registry while entry resolves it against the shared slot
- confidence: sure

## Transform finish reads dependent poses from before the transform
- where: packages/core/src/canvas/deps/pathEditCommits.ts:154 (transformOthers)
- scenario: A mark with an editable path derives its pose from a different mark, as supported by the scene's `dependsOn` and `derivePose` fields. Move the source mark. A `finishTransform` extension that walks `ctx.dependents(source)` and asks `ctx.path(dependent)` sees the dependent's pre-move position. The pending pose map only substitutes direct writes and the derivation runs on the unchanged scene, so the extension can place other nodes relative to a stale path.
- evidence: read
- severity: medium
- size: design
- cause: staged poses are substituted after evaluating document derivations
- confidence: sure

## Files read

packages/core/src/canvas/deps/insertSite.ts
packages/core/src/canvas/deps/inspection.ts
packages/core/src/canvas/deps/kitSettings.ts
packages/core/src/canvas/deps/layout.ts
packages/core/src/canvas/deps/modeDefaultTool.ts
packages/core/src/canvas/deps/nodeAtPoint.ts
packages/core/src/canvas/deps/operands.ts
packages/core/src/canvas/deps/pathEditCommits.ts
packages/core/src/canvas/deps/pathLeaf.ts
packages/core/src/canvas/deps/poseDescriptor.ts
packages/core/src/canvas/deps/previewPaths.ts
packages/core/src/canvas/deps/selectionSnapshot.ts
packages/core/src/canvas/deps/snap.ts
packages/core/src/canvas/deps/surface.ts
packages/core/src/canvas/deps/transformFollowers.ts
packages/core/src/canvas/deps/view.ts

<!-- done: 7 findings, files read: 16 -->
