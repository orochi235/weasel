## Disabling or replacing a pose transition leaves its in-flight glides alive
- where: packages/core/src/animation/poseTransition.ts:110 (usePoseTransition)
- scenario: Start a settling glide with a transition owned by the caller, then disable the seat or replace it with a different transition. Cleanup only unbinds the write listener and disposes departures. The old transition keeps its override and can continue showing an obsolete trajectory over subsequent writes. After replacement, the new transition also skips the node while the old override is present.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no ownership or cleanup of seat-started settling glides
- confidence: sure

## A pose write retargets a lower glide while a drag owns the visible pose
- where: packages/core/src/animation/poseTransition.ts:86 (bindPoseTransition)
- scenario: With one transition supplied for both reflow and pose writes, let it hold a displaced node, put a drag pose override above its glide, and issue a direct pose write. The transition detects its own glide first and retargets it despite the drag's override. If the drag releases the preview before the glide finishes, the node shows the lower glide's trajectory. The binder promises to leave nodes with another pose owner to that owner.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts
- size: design
- cause: ownership check only runs when the transition has no claim
- confidence: sure

## A descriptor change is ignored when the glide destination stays the same
- where: packages/core/src/animation/reflow.ts:215 (makeGlides)
- scenario: Use useAnimatedReflow with a geometry descriptor, start a glide, then supply a different descriptor and ask the transition to glide to the same slot. The shortcut returns before reading the descriptor, so the glide stays on the old path. The geometry option promises a fresh glide from the shown pose when asked under a different descriptor. The settle shortcut and the active same-slot reuse inside run also skip this check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: same-slot checks omit descriptor identity
- confidence: sure

## Canceling all animations can leave reflow showing a stale cached pose
- where: packages/core/src/animation/reflowGlide.ts:115 (createGlideFeed)
- scenario: Start a reflow glide and read the node through scene.overrides.read so its folded pose is cached. Call animator.cancelAll mid-glide between frames. The animator halts the frame loop and shows the target's final value synchronously. That show only marks the feed dirty. The base transition has no watch subscription, so the folded override can keep returning the previous pose and the feed remains subscribed even though no animation can drive its cleanup.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts
- size: function
- cause: final publication and unsubscribe depend on a future animator tick
- confidence: sure

## Reflow retains deleted nodes indefinitely when used without a pose transition
- where: packages/core/src/animation/reflow.ts:115 (createClaims)
- scenario: Use createReflowTransition directly, glide each of a series of newly added nodes to a preview slot, and remove each node after its glide ends. With no pose-transition binding, nothing sends stop on removal. The transition retains every claim and pose, even after the scene discards its overrides. Calling poseOf on a deleted id also returns the stale claim because of explicitly keeps it when scene.get is undefined.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no removal cleanup for non-settling claims
- confidence: sure

## A pose target keeps stale axis names when the new pose has the same axis count
- where: packages/core/src/animation/poseTarget.ts:236 (scenePoseTarget)
- scenario: Use the documented flat numeric pose fallback with a pose union of { x, y } and { u, v }. Make a target for the first shape, set the node to the second shape, and fetch its target again. The cached target survives because both shapes have two axes. liveAxes switches the conversion functions to u and v while keeping the original x and y names and paths. A named animation can still resolve x to index zero and move u, and u cannot be resolved by name.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cache compatibility checks only axis count while axis metadata stays fixed
- confidence: sure

## Spring pose starts under an existing override from the target's own pose
- where: packages/core/src/animation/poseHelpers.ts:187 (springPose)
- scenario: Call springPose without from on a scene-backed node currently shown at a different pose by a reflow override. The spring's target has its own committed pose and animation voices, so target.read returns that result without the reflow override. When the spring takes over, it starts from the document pose instead of the position already on screen.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target read bypasses the scene's effective pose
- confidence: sure

## A same-pose rewind cannot distinguish undo and redo when the axes omit the changed field
- where: packages/core/src/animation/rewind.ts:65 (rewindingTween)
- scenario: Tween a custom rect pose that includes a discrete facing flag outside its geometry axes. Supply an explicit visual from with x = 0 and a committed start and destination both at x = 100, with different facing flags. Undo partway through the travel. The document holds the original flag but holds reports that it matches both endpoints, and the first comparison keeps the leg going forward. On the scene target, overwrite detection then drops the glide, so the node snaps home instead of retracing the explicit entrance. The spring check has the same endpoint ambiguity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direction selection compares just animation axes
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 8 findings, files read: 6 -->
