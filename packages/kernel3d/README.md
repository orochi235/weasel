# @weasel-js/kernel3d

Poses, an orbit camera, ray picking and screen-projected chrome geometry for
weasel, over `@weasel-js/core`'s scene graph and dispatcher.

**It hosts a renderer rather than owning one.** A consumer brings its own — a
bespoke WebGL pass, three.js, anything — and the kernel hands it poses. The one
thing here that touches WebGL is the line pass (below), which that renderer
calls into its own context.

```ts
import { createScene } from '@weasel-js/core';
import {
  POSE3_COMPOSITION, createCamera, createNodeAtPoint3dDep, createPoseDescriptor, pose3, type Pose3,
} from '@weasel-js/kernel3d';

const scene = createScene<MyData, 'solids', Pose3>({
  composition: POSE3_COMPOSITION,
  systemLayers: [{ id: 'solids' }],
});
const world = { scene, viewport: () => ({ camera, width, height }) };

// Every dep takes its camera from a thunk. That is the whole trick: the
// dispatcher keeps handing actions two numbers, and the camera each dep closes
// over is what makes them a ray.
const nodeAtPoint = createNodeAtPoint3dDep(world);
const poseDescriptor = createPoseDescriptor(world);
```

## On a `<SceneCanvas>`

The deps go where the canvas reads them: `poseDescriptor` and `geometry.pickEvery` as props, the
camera through `createCameraRigContribution`'s ambient entry, and the insert and the snap as another entry's deps.
`features={[presets.pick, presets.move]}` turns on the select tool's click and drag; the layers are yours to draw.

```tsx
const insert = createInsert3dDep({
  world,
  // The dep mints the id and commits the node as one undo step.
  node: ({ center, width, depth }) => ({ data: { color: 'tan' }, pose: pose3({ ...center, y: 0.5 }, { x: width, y: 1, z: depth }) }),
});
// The orbit tool carries orbit and pan; the rig adds the wheel, the pinch and the double-click home.
// `createCameraDep` reads the camera, the pane and the up from `world`, as every other dep does.
const rig = createCameraRigContribution(createCameraDep(world, { set: setCamera }));
const editing: SurfaceContribution = {
  id: 'editing',
  eligibility: { always: true },
  deps: {
    insert: () => insert,
    snap: () => createSnap3dDep(world, { sources: [groundGridSource({ world, step: 1 })] }),
  },
};

<SceneCanvas
  scene={scene}
  features={[presets.pick, presets.move]}
  tools={{ orbit: useOrbitTool(), box }} // `box` binds a drag to `insert`
  ambient={[rig, editing]}
  poseDescriptor={createPoseDescriptor(world)}
  geometry={{ pickEvery: createPickNearest(world) }}
  layers={{ scene: { drawOne: () => [] }, solids: { layer: mySolidsLayer, before: 'scene' } }}
/>
```

A world with another up (`up: { x: 0, y: 0, z: 1 }`) sets it on `World3d.up`, which every dep built
from the world reads. The renderer passes it too, to `cameraViewProjection`, `cameraEye` and
`projectPoint`: a camera holds no up of its own.

## What core did not have to change

`Scene` is generic over its pose and holds a `Pose3` — position, quaternion,
scale — with no adapter and no special case. `InvocationCtx` still carries two
numbers: a 3D host passes the dispatcher an identity `clientToWorld`, so
`ctx.world` is the screen point, and each dep rebuilds the ray itself. Tools,
the select tool included, transfer untouched.

One thing does not:

- **`ViewApi` has no orientation**, so an orbit camera cannot travel through
  the kit's `view`. The kernel declares a `camera3d` dep of its own.

## Level of detail

`drawnNodes3d(world, { dpr })` answers what to draw: each node with its world pose and the rung its size on screen
reaches, from `node.lod`, a painter's ladder or `collapseBelowPx`. A node is measured by its world box's longest side,
where the camera sees the box nearest (`pixelsPerUnitAt`). A container at `'box'` comes with the box of all it holds,
which the renderer draws in place of it, and a node at `'none'` is left out.

Put `lod: createLodState()` on the world and keep it there. The walk records what it drew, so a rung holds through a
camera parked on a threshold, and every dep reads it: a press or a marquee on a folded container's box takes the
container, and what is folded away offers no snap. Its own box is not a snap target. A change of rung is made in one
frame; the renderer is yours, so a fade is too.

## The camera's actions

`camera.orbit` turns the `camera3d` dep on a drag, `camera.pan` slides its
target across the screen plane, `camera.dolly` answers the wheel and both
trackpad pinches, `camera.pinchDolly` two fingers, and `camera.home` returns it
to the dep's `home()`. Both dollies go through `dollyToward`, which keeps the
point in the target's plane under the pointer still, as a 2D wheel zoom does,
measured against the dep's `size()`. Each holds the camera inside the dep's `limits()` — an
`OrbitLimits` in the scene's own units, defaulting to `DEFAULT_ORBIT_LIMITS` —
through `clampCamera`, which `orbitBy` and `dollyBy` take as well. labkit's
`orbit` capability is these actions on a dep the trial owns.

## Moving along an axis

Core's `move` keeps a dragged node at its height. `createAxisMove(world, {
selection })` adds the other three directions: a red, green and blue arrow per
world axis out of the selection's center (`handles(viewport)`, screen-space
geometry for the host to draw), a press claim on them for the dispatcher's
`affordanceAt` (`handleAt`), and a `contribution` binding a drag on one to
`move3d.axis`. The action is core's move with its snap session held to the
axis (`SnapBegin.along`): the pointer casts onto the plane through the axis
that faces the camera, the move previews and commits as one undoable batch, and
it snaps along the axis to whatever `createSnap3dDep`'s sources offer.

## Snapping lands exactly

A snap session answers core in screen points, which a descriptor would cast
back onto a plane to within rounding. `createSnap3dDep`'s sessions also report the
world point they landed on as `SnapOutcome.landing` (`Landing3d`), taking a
target's own coordinate on each axis it pins; core carries it to `translate`
and to `createInsert3dDep`, so a box snapped to a grid line at 0.5 is stored at 0.5.

## The depth a screen rectangle does not name

`PoseDescriptor` reads a `FramedRect` as the screen box a solid covers. `getBounds`
runs that way and needs nothing else — it is what drives selection chrome
through an orbit. `remapBounds` and `fromBounds` run the other
way, and a rectangle on screen names a pose only once something says how far
away it is.

**The answer is "as far as it already was."** Both keep the depth of the pose
they were handed, measured to its position, and answer the pose there whose
`getBounds` is the rectangle, perspective included. Three consequences:

- A resize scales uniformly. The rectangle names two extents and a pose has
  three, so the drawn box lands on the rectangle's middle and grows by the
  geometric mean of the two factors it names.
- `fromBounds` returns a world-axis-aligned, unrotated box whose third extent
  is the geometric mean of the two the rectangle gives it, and it reads `scale`
  as world extents — the unit-primitive assumption `aabbOfPose` makes by default.
- Where no such pose exists, as for one that would reach the near plane or a
  rectangle too thin for the view, both read the rectangle flat, on the plane
  through the pose facing the camera.

## Containers

`POSE3_COMPOSITION` stores a child's pose in its container's frame: moving,
turning or scaling a container carries everything under it. It is exact when a
container's scale is uniform; under a non-uniform one a turned child keeps its
own axes rather than shearing, which a `Pose3` cannot hold.

Every world read folds a node's pose up through its containers first: picking,
the marquee, snap targets and what a move drags. A renderer does the same with
`worldPoseOf(scene, id)`, which also honors a gesture's in-flight pose; drawing
`node.pose` draws a nested node at its container-relative position.

A saved scene comes back under the composition it was made with: `scene.loadState(json)` keeps the
live scene's, and `loadScene(json, { composition: POSE3_COMPOSITION })` has to be told it. Left
out, `loadScene` throws on a scene with a nested `Pose3`, which the 2D default cannot fold.

A `kind: 'group'` container selects as it does in 2D: a click on a nested node
selects its outermost container, a double-click enters it, and a click inside
then selects the next level in. `createNodeAtPoint3dDep` answers the solid the ray
hits and core's select tool walks up from it, so this needs nothing from the
host but `<SceneCanvas>`'s own select tool.

## The bounds seam

`World3d.bounds` is how a consumer says how big a node is. It is handed the node
at its world pose and answers a world box, or `null` for a node that occupies
nothing, which is then never picked or snapped to. The kernel's default carries
a unit cube by a mark's pose and gives a group no box; override it when a
primitive knows better, or when a container draws. A sphere is the case that
forces the seam to be shaped this way — its box is the same under every
rotation, and no transform of a local box reproduces that.

## Aims

A kernel3d viewport answers core's `ViewAim` contract, so a 2D view and a 3D
pane can mark each other. `aimOf3d(viewport, viewId)` is the `Aim3d` its camera
sees, whose extent is a `Frustum3d`: the eye and the near and far rectangles.
Outlined in a 3D space it draws its far rectangle; in a 2D one, its footprint on
the ground, the plane through the origin at right angles to the `up` option
(default the viewport's own `up`, else +y, as `createInsert3dDep` reads it), cut off at the far plane. The 2D x and
y lie along the two axes `up` is not: x and z for a y-up world. `aimSpace3d`
makes a pane a target, unprojecting onto the same ground, and `cameraOfAim3d`
gives back the camera a dragged aim stands for — what an `AimSource`'s `setAim`
writes.

## Lines

A stroke has no mesh a renderer can draw, so the kernel ships a pass for it.
`packLines` turns polylines into vertices, and `createLinePass(gl)` draws them
into a WebGL2 context the host owns, between its own draws:

```ts
const pass = createLinePass(gl);
const frame = cameraFrame(camera, width / height);
pass.draw(
  packLines([{ runs: [{ points }], color: [1, 0.4, 0.2, 1], width: 4, trim: { end: 0.6 }, model }], frame.origin),
  frame.viewProjection,
  { width, height }, // the viewport in CSS pixels
  { logDepth: frame.logDepth },
);
```

- **Positions are relative to the eye.** Points go in in world space; `packLines`
  subtracts the frame's origin, the eye, in doubles before writing float32, and
  `cameraFrame`'s view-projection holds no translation. A line at Earth's radius
  then holds still to a fraction of a millimeter where absolute float32 steps by
  half a meter. Lines that do not move need not be packed again as the camera
  does: pack them once against a fixed point near them, and draw each frame
  with `cameraFrame(camera, aspect, up, thatPoint)`, whose matrix carries the
  eye's offset from it. The error is about that offset times 6e-8, a
  millimeter at 15 km; pack again against a nearer point when the eye goes
  farther. A buffer and a matrix must name the same origin.

- **Widths are pixels.** Each line is widened after projection, so its shaft and
  head are the same size near the camera and far from it. Corners miter along
  the bisector, up to a limit past which they bevel, as canvas and SVG do.
- **A trim is a `StrokeTrim`, measured in the line's own space** before `model`
  places it, through geom's length table and stroke's `resolveTrim`, as a 2D
  stroke's is. It is applied when packing, so an animated trim repacks.
- **A head caps each open run's end**: `HEAD` by default, a `HeadShape` to set
  one, `null` for none. Its screen length is capped by a share of the visible
  tip piece's length and by that piece's farthest point from the tip. The
  shaft narrows with the head. The head's base lands on the path one head
  length from the tip in a straight line, and the shaft stops just inside
  the triangle or at the base if a bend takes it outside. A closed subpath,
  or a run cut from one, has no head.
- **A segment crossing the near plane is cut there**, and only its stretch in
  front of the eye is drawn, never a line across the screen; a segment wholly
  behind the near plane is dropped.

Depth is tested against the bound buffer by default and never written; pass
`{ depthTest: false }` to draw over everything. A translucent line covers each
pixel once where it overlaps itself (under its head, at a sharp turn, where it
crosses itself), through the stencil's lowest bit, which must be clear and is
left clear, a host's own stencil writes on opaque lines included; ask for `{ stencil: true }` when creating the context, or such a
line blends its overlaps twice. Opaque lines in a row share one draw; each
translucent line takes two. The pass puts back the GL state it changes. A three.js host calls it after `renderer.render`, with
`renderer.getContext()`, and then `renderer.resetState()`.

## Depth

A camera's `depth` is `'standard'` by default: GL's, from `perspective`. That
spends its precision beside the near plane, so past a near/far ratio of about
1e4 far surfaces share depth values and z-fight. `depth: 'log'` writes
logarithmic depth instead: steps a fixed length below a knee at
`sqrt(near * far)` and a fixed share of the distance beyond it, so two surfaces
1 m apart resolve at 1e6 m from a camera with near 0.1 and far 2e6. Reversed-Z
would need clip control, which WebGL lacks.

Log depth is written in the fragment shader, so the projection, the vertex
shader and clipping are unchanged, and the line pass tests against it when
drawn with `{ logDepth: frame.logDepth }`. A host drawing meshes into the same
buffer writes the same depth: paste `LOG_DEPTH_GLSL` into its fragment shader
under `precision highp float`, upload `logDepthUniform(frame.logDepth)` as a
`vec3`, and write

```glsl
gl_FragDepth = weaselLogDepth(u_logDepth);
```

`logDepthAt(w, frame.logDepth)` is the same depth on the CPU, for reading a
buffer back. Writing `gl_FragDepth` turns off a GPU's early depth test for that
draw. three.js's `logarithmicDepthBuffer` uses another curve, so its meshes and
the line pass would disagree.

## Math

Vectors, quaternions, 4×4 matrices and ray intersection live in
`@weasel-js/geom/3d` — the same dependency-free geometry package the 2D kit is
built on. They are immutable plain data, not classes — a vector is `{ x, y, z }`, a quaternion and a
matrix are number tuples: `History.serialize()` promises
a structured-clone-safe form, and `structuredClone` keeps a class instance's
data while dropping its prototype, so a `Vector3` in a pose would return from a
reload as a bare object whose first method call throws far from the cause.

Interop with three.js is close to free anyway — `Vector3.copy` reads a `{ x, y, z }`, and
`Quaternion` and `Matrix4` carry `fromArray`/`toArray` and agree with this layout (`[x, y, z, w]`,
column-major).

Direction: `docs/superpowers/specs/2026-08-22-3d-kernel-design.md`.
