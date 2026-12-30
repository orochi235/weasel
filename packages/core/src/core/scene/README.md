# scene: nesting

Hierarchy math: composing local poses into world space, walking children, and
hit-testing through nesting.

> **Naming.** "Group" here means a structural `GroupNode`
> (`kind: 'group'`) — the real Cmd+G group that round-trips to SVG `<g>`.
> It is *not* a saved selection. See `docs/taxonomy.md`.

## The central fact

Since nesting landed, `getPose(id)` on an adapter returns the **local** pose —
relative to the object's direct parent. Anything that needs to draw, hit-test,
snap, or otherwise reason in world coordinates must route through
`composeWorldPose`, which walks the parent chain folding local poses together.
Over a `Scene`, `worldPoseOf(scene, id)` and `worldPoses(scene)` (one lookup to
ask per node) do that under the scene's own composition, reading the world as
shown (a gesture's in-flight pose, scrolled containers' offsets) unless given
`'document'`.

Forgetting this is the classic nesting bug: everything looks correct until an
object is moved *inside a group that itself has a non-identity pose*, and then
the offsets are wrong by exactly the parent's transform.

## Files

| File | Role |
| --- | --- |
| `composeFrame.ts` | `PoseComposition`, `composeWorldPose` (local chain → world), `rebaseLocalPose` (world → local under a new parent). |
| `composePose.ts` | The rect and rigid compositions (`RECT_POSE_COMPOSITION`, `RIGID_POSE_COMPOSITION`) and their parts, `decomposeRectPose`, `worldPoseLookup`; re-exports `composeFrame.ts`. |
| `../layers/children.ts` | `createChildrenLayer` — z-ordered child renderer. Replaces hand-rolled `for (id of getChildren())` loops with a `RenderLayer` over an `OrderedAdapter`. Index 0 draws first (bottom). No-ops silently when the adapter omits the optional `getChildren`, so z-order can be adopted incrementally. |
| `../../canvas/nestedHit.ts` | `createNestedHitTester` — hit-testing that descends through containers. |
| `unionOfChildren.ts` | `unionOfChildrenVia` — a container's pose as the envelope of what it holds, read through a pose descriptor. Returns `null` for an emptied container. |

## Pose shape is generic, so composition is too

The kit doesn't assume your pose shape, so it can't assume how to compose two
of them. A scene carries a `PoseComposition` (`createScene({ composition })`),
and `composeWorldPose` takes its `compose`.

- For the common axis-aligned `{x, y, width, height}`, `RECT_POSE_COMPOSITION`
  — translation only, child dimensions preserved; `RIGID_POSE_COMPOSITION`
  adds rotation.
- Custom pose shapes (paths, matrix transforms, kernel3d's `Pose3`) supply
  their own.

## `rebaseLocalPose` — why reparenting needs an inverse

When a node moves to a new parent, its *visual* world position must not jump.
`rebaseLocalPose` converts a world pose into the local pose that reproduces it
under the target parent. Any reparent that skips this will teleport the node by
the difference between the two parents' transforms.
