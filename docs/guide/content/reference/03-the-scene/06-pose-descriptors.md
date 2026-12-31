---
packages: [core, kernel3d]
---

# 3.6 Pose descriptors

A **pose descriptor** is the object through which the kit reads and rewrites poses whose shape it does not
know. A scene is generic over its pose ([§3.5](05-poses-and-frames.md)), while the kit's
moving, resizing, rotating, picking, and selection chrome are written against a box. The descriptor answers
a pose's box and writes a changed box back into a pose of the same kind.

`PoseDescriptor`, `RECT_POSE_DESCRIPTOR`, `AUTO_POSE_DESCRIPTOR`, `pathPoseDescriptor`, and the helpers
below are exported from the root of `@weasel-js/core` and from `@weasel-js/core/engine`. None of them needs
React. `usePoseDescriptorDepSource` is a hook. The 3D descriptor is `createPoseDescriptor` from
`@weasel-js/kernel3d`.

How a child's pose composes with its parent's is a different object, the scene's `PoseComposition`
([§3.5](05-poses-and-frames.md)). The box type is geom's `FramedRect`
([§2.1](../02-foundations/01-geometry.md)): `{ x, y, width, height }` with an optional `rotation` and
`transform`. Path poses are taught in [Chapter 24](../../24-paths.md).

## `PoseDescriptor<TPose, TNode>`

```ts
interface PoseDescriptor<TPose, TNode = unknown> {
  getBounds(pose: TPose): FramedRect;
  remapBounds(pose: TPose, src: FramedRect, dst: FramedRect): TPose;
  fromBounds(bounds: FramedRect, template: TPose): TPose;
  translate?(pose: TPose, dx: number, dy: number, lead?: TranslateLead<TPose>, landing?: unknown): TPose;
  lerp?(a: TPose, b: TPose, t: number): TPose;
  axes?(like: TPose): TargetAxes<TPose> | null;
  getRotation?(pose: TPose): number;
  supportsRotation?(pose: TPose): boolean;
  withRotation?(pose: TPose, rotation: number): TPose;
  withTransform?(pose: TPose, transform: PoseLinear): TPose;
  forNode?(node: TNode): PoseDescriptor<TPose, TNode>;
  forGesture?(): PoseDescriptor<TPose, TNode>;
}
```

| Member | Required | What it answers | When it is absent |
|---|---|---|---|
| `getBounds(pose)` | Yes | The pose's box. | |
| `remapBounds(pose, src, dst)` | Yes | The pose under the affine map that carries rect `src` onto rect `dst`. | |
| `fromBounds(bounds, template)` | Yes | A pose occupying `bounds`, of the same kind as `template`, carrying none of the template's shape. | |
| `translate(pose, dx, dy, lead?, landing?)` | No | The pose moved by `(dx, dy)`. | Callers translate through `remapBounds` onto the pose's own box, shifted. |
| `lerp(a, b, t)` | No | The pose between `a` and `b` at `t`. | Animation helpers interpolate as a rect, which fails for any other shape. |
| `axes(like)` | No | How a pose of `like`'s kind maps to the flat numbers an animation moves, and which are angles. `null` for a pose the descriptor cannot map. | A pose animates by its flat numeric fields. |
| `getRotation(pose)` | No | The rotation in radians, about the center of `getBounds(pose)`. | 0 |
| `supportsRotation(pose)` | No | Whether the pose can carry a rotation. The rotation handle hides when it is `false`. | The kit assumes `true`. |
| `withRotation(pose, rotation)` | No | The pose with that rotation and the same bounds. | The rotate action leaves the pose alone. |
| `withTransform(pose, transform)` | No | The pose drawn with that linear part, `[a, b, c, d]`, inside its rotation, with the same bounds. | A node riding a mirrored rig turns and is not mirrored. |
| `forNode(node)` | No | A descriptor specialized to one node. | Every node is read through the descriptor as given. |
| `forGesture()` | No | A descriptor for one gesture to use from press to release. | The gesture uses the descriptor as given. |

- **One method covers resize of a single node and of a group.** `remapBounds(pose, src, dst)` with `src` the
  pose's own box sets the box to `dst`. With `src` and `dst` the box of a group before and after, it scales the
  pose as a leaf inside the group. They are the same affine map.
- **`remapBounds` keeps the shape; `fromBounds` does not.** A polygon path remapped is the polygon scaled. A
  polygon path as the `template` of `fromBounds` answers a rect path.
- **`lead`.** In a move of several poses, `lead` is how another pose in the same move went under this same
  `(dx, dy)`: a `TranslateLead` of `{ from, to }`, both in the frame the translated pose is stored in. A
  descriptor for which `(dx, dy)` is one translation for every pose ignores it. One that resolves `(dx, dy)`
  from where the pose sits, as under a perspective camera, moves the pose by the lead's own change, so every
  pose in the move lands by the amount the lead landed.
- **`landing`.** The host's own exact answer for where this `(dx, dy)` puts the pose, as its snap session
  reported it ([§5.18](../05-input/18-snapping.md)). Core passes it through without reading it. A
  descriptor that recognizes it lands there, so a snapped coordinate is stored as the target it snapped to.
- **`forNode`.** Every other method sees only the pose, so shapes that share a pose type are indistinguishable
  to them. A descriptor that implements `forNode` reads `node.data` once and hands back a descriptor that
  knows which shape it describes. A caller holding a node asks through `poseDescriptorForNode(descriptor,
  node)`; a caller holding only an id uses the unspecialized descriptor.
- **`forGesture`.** Move, resize, rotate, and clone each ask for one descriptor as they start, through
  `poseDescriptorForGesture(descriptor)`, and use it, and what its `forNode` answers, to the end. It is where a
  descriptor keeps state that must not outlive the gesture, as the 3D one keeps the last camera that cast a ray.
  A one-shot edit, such as a nudge, uses the descriptor itself. A descriptor that wraps another wraps this too.

`TargetAxes` is the animator's type ([§8.2](../08-motion/02-the-animator.md)).

## Shipped descriptors

| Descriptor | Pose | From |
|---|---|---|
| `RECT_POSE_DESCRIPTOR` | geom's `FramedRect`: a rect pose, with or without `rotation` and `transform` | `@weasel-js/core` |
| `pathPoseDescriptor` | geom's `Path` | `@weasel-js/core` |
| `AUTO_POSE_DESCRIPTOR` | Either of the two above, decided per call | `@weasel-js/core` |
| `createPoseDescriptor(world, viewId?)` | `Pose3` | `@weasel-js/kernel3d` |

| | `RECT_POSE_DESCRIPTOR` | `pathPoseDescriptor` |
|---|---|---|
| `getBounds` | The pose itself. | `boundsOfPath(path)`. |
| `remapBounds` | Scales `x`, `y`, `width`, and `height` per axis; other fields carry through. | `transformPath` under the `src` to `dst` map. |
| `fromBounds` | `{ x, y, width, height }`. | A `kind: 'rect'` path. |
| `translate` | Adds to `x` and `y`. | `translatePath`. |
| `lerp` | Interpolates the box, `rotation` the short way round, and `transform` component by component. | Two rects, or two polygons with one command stream. Anything else throws. |
| `axes` | Nine: `x`, `y`, `width`, `height`, `rotation` (an angle), and the four numbers of `transform`. `null` when the box fields are not numbers. | A rect's four numbers, or a polygon's world coordinates. |
| Rotation | `getRotation` reads `rotation ?? 0`; `withRotation` writes it, and `withTransform` writes `transform`. | None of the rotation members. |

- **`AUTO_POSE_DESCRIPTOR` is the default.** It asks `isPathLike(pose)` on every call, routes a `Path` to
  `pathPoseDescriptor`, and treats anything else as a rect pose. Its `supportsRotation` is `false` for a
  path and `true` otherwise, and its `lerp` throws when one end is a path and the other is not. A scene of
  rect poses, of `RotatedPose`, or of paths needs no descriptor passed.
- **`isPathLike(p)`** is true for an object whose `kind` is `'polygon'` or `'rect'`. **`isRectPose(p)`** is
  true for an object with numeric `x`, `y`, `width`, and `height`, the only shape the rect descriptor and the
  built-in painters can read.
- **`RotatedPose`** is `FramedRect` with `rotation` required.
- **The 3D descriptor reads a `FramedRect` as the screen box the node covers.** Its `forNode` is what lets a sphere
  bound itself as a sphere, since the shape is on `node.data`; unspecialized, it answers the looser default
  local box. Its `remapBounds` and `fromBounds` take a screen rectangle and resolve it against the plane
  through the pose they were handed, facing the camera, so nothing they produce changes depth.

## Helpers over a descriptor

| Function | Answers |
|---|---|
| `poseDescriptorForNode(descriptor, node)` | `descriptor.forNode(node)` when it declares one, else `descriptor`. |
| `poseDescriptorForGesture(descriptor)` | `descriptor.forGesture()` when it declares one, else `descriptor`. |
| `translatePoseViaDescriptor(pose, dx, dy, geometry, lead?, landing?)` | `geometry.translate` when present, else `remapBounds` onto the pose's own box shifted by `(dx, dy)`. |
| `framedBounds(pose, geometry)` | The pose's box with the rotation and `transform` it is drawn in. |
| `visualBoundsViaDescriptor(pose, geometry)` | The axis-aligned box that covers `framedBounds`: the extent of a turned or skewed shape's ink. |
| `remapRotatedLeaf(pose, src, dst)` | A rotated or skewed rect pose under a group resize, where `src` and `dst` are in the world's frame and not the leaf's. |
| `leadUnder(composition, frameWorld, lead)` | A world `TranslateLead` expressed in the frame whose world pose is `frameWorld`. `null` for `frameWorld` is the root, where the lead is unchanged. `undefined` in a singular frame. |

`remapRotatedLeaf` exists because `RECT_POSE_DESCRIPTOR.remapBounds` scales a leaf's own `width` and
`height` by the group's per-axis factors and carries `rotation` through. That is right when `src` and `dst`
are in the leaf's frame. In a group resize they are in the world's: at a quarter turn a horizontal stretch
should grow the leaf's `height`. The function applies the group's map to the leaf's frame instead. The center
moves exactly, each box axis takes the length of its own image, `rotation` follows the image of the box's x
axis, and the parallelogram that a non-uniform scale makes of a turned box goes into the pose's `transform`.

## Where it is read

- **`<SceneCanvas poseDescriptor>`.** Every built-in action, the selection chrome, and picking read it. The
  default is `AUTO_POSE_DESCRIPTOR`.
- **The `poseDescriptor` dep.** The canvas publishes the prop to actions as a dep
  ([§5.4](../05-input/04-deps-dependencies.md)). `usePoseDescriptorDepSource(descriptor)` publishes one
  from a component that is not a `<SceneCanvas>`, falling back to `AUTO_POSE_DESCRIPTOR` when given
  `undefined`.
- **The `geometry` prop overrides it per question.** `geometry.pickEvery(world, view?)` replaces the canvas's
  hit test, answering the topmost id, the whole stack back to front, or `null`. `geometry.boundsOf(id)`
  replaces a node's box. Picking is [§5.16](../05-input/16-picking.md).

## Read from

`packages/core/src/core/geometry/poseDescriptor.ts`, `autoPoseDescriptor.ts`, and `pathPoseDescriptor.ts`;
`packages/core/src/canvas/deps/poseDescriptor.ts`; `packages/core/src/canvas/SceneCanvas/props.ts` and
`geometryProps.ts`; `packages/kernel3d/src/world/deps.ts` (the doc comment and signature of
`createPoseDescriptor`); `packages/animator/src/target.ts` for `TargetAxes`; and
`packages/core/src/barrel/interactions.ts`, `barrel/editingSeams.ts`, `barrel/paths.ts`, and
`import-shims/engine.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: the members of `TargetAxes`, and the body of
kernel3d's descriptor.
