# 1.1 What weasel is

weasel is an engine for apps whose substance is objects on a canvas that a user grabs, moves, and arranges.
It is published as `@weasel-js/core` and the sibling packages [§1.2](02-packages.md) lists. This page says
what the engine owns, what an app supplies, and the one pipeline every later part is a stage of.

The words used here with a fixed meaning are in [§1.3](03-words-with-fixed-meanings.md). The guide teaches
this in [Chapter 1](../../01-what-weasel-is.md).

## An engine that ships with a widget kit

weasel is an engine first: it hands over the machinery a canvas app is built from, and the app decides what
its objects are. It is also a widget kit, because it ships one: finished pieces built on that machinery,
listed under [The kit that ships with it](#the-kit-that-ships-with-it).

| The engine owns | What that is | Written up in |
|---|---|---|
| The scene | A tree of nodes, each with a kind, a layer, a pose, and data of the app's type. Logical, not visual. | [Part 3](../../ontology.md#3-the-scene) |
| The view | Which part of the world a canvas shows, with panning and zooming. | [§4.7](../04-drawing/07-the-view.md) |
| Input routing | Pointer, wheel, and key input recognized as gestures and routed to the actions bound to them. | [Part 5](../../ontology.md#5-input) |
| Changes and undo | Every edit as an op with an inverse, recorded in a history. | [§3.12](../03-the-scene/12-changing-a-scene.md), [§3.13](../03-the-scene/13-history-on-a-scene.md) |
| Rendering | Layers painted in order from draw commands, on WebGL 2 or WebGPU. | [Part 4](../../ontology.md#4-drawing) |
| Settings | A schema that declares each setting once and drives stored preferences, action params, and the panels that edit them. | [Part 12](../../ontology.md#12-settings) |

The app brings the meaning, through the scene's three type parameters and the canvas's props:

```ts
interface Scene<TData, TLayer extends string, TPose = RectPose>
```

| The app brings | Where it goes | With nothing supplied |
|---|---|---|
| Node data | `TData`. The engine never inspects it. | Required: it is the one thing a minimal app supplies. |
| Layer names | `TLayer`, a union of strings, declared as the scene's `systemLayers`. | Required: every node names its layer. |
| Pose shape | `TPose`, with a `poseDescriptor` that tells the engine how to read and move one. | `RectPose`: `{ x, y, width, height }`. |
| Painters | Registered per node kind or data shape. | Two fallbacks claim whatever nothing else does: `kit:path-pose` for a node posed by a path, `kit:rect-fallback` for one posed by a rect. |
| Which gestures do what | Presets in `<SceneCanvas features>`, tools in `tools`, and contributions. | Nothing: a bare canvas renders its scene, keeps a selection nothing sets, and undoes and redoes whatever changed it. |

So the smallest app is a scene and a canvas:

```tsx
const scene = useScene<BoxData, 'boxes'>({
  systemLayers: [{ id: 'boxes' }],
  initial: [{ kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 }, data: { label: 'Start', fill } }],
});
return <SceneCanvas width={560} height={160} scene={scene} />;
```

The rect fallback paints each node as a rectangle in its data's `fill` and `stroke`, and the canvas lays a
node's `data.label` over any node whose painter does not draw the label itself. A full editor replaces almost
every default.

### The kit that ships with it

Most apps are a hybrid: one or more rendered viewports, each a `<canvas>` the engine paints, inside chrome
built from React components in the DOM. The scene, its overlays, and anything from `hud` are drawn in the
viewport; the panels, toolbars, menus, and dialogs around it are DOM. An app takes the pieces below whole or
builds its own from the engine beneath them.

| The kit | Package | Written up in |
|---|---|---|
| Chrome with no dependency on a canvas: panels, fields, dialogs, toasts, tool rails, a command palette. | `@weasel-js/ui` | [§11.1](../11-app-chrome/01-the-ui-kit.md) |
| Menus. | `@weasel-js/menu` | [§11.5](../11-app-chrome/05-menus.md) |
| Components bound to a scene, such as `SelectionPanel` and `Rulers`. | `@weasel-js/ui-canvas` | [§11.7](../11-app-chrome/07-components-bound-to-a-scene.md) |
| Widgets drawn in WebGL that composite into a canvas. | `@weasel-js/hud` | [§11.6](../11-app-chrome/06-widgets-on-the-canvas.md) |
| The frame around an editor's canvas: a shell, a menu bar, a topbar, a preferences dialog, and saving. | `@weasel-js/editor` | [§13.1](../13-app-frames/01-the-editor-frame.md) |

## One pipeline

Input and changes meet in one pipeline:

| Stage | What happens | Owned by |
|---|---|---|
| Input | The browser delivers a pointer, wheel, or key event to a surface. | The dispatcher (`@weasel-js/routing`) |
| Gesture | The event stream is recognized as a form of input: a click, a drag, a wheel turn, a keystroke. | The dispatcher, on the kinds and matchers of `@weasel-js/gestures` |
| Binding | The gesture is matched against the bindings in scope; one wins. | The dispatcher |
| Action | The winning binding's action runs with an invocation context: the point, the modifiers, and the deps it asked for. | The action registry |
| Ops | The action writes to the scene with ops, each of which carries its inverse. | `@weasel-js/core/ops` |
| Scene and history | The ops change the scene and are recorded in its undo history. | The scene, on `@weasel-js/history` |
| Repaint | The canvas paints the changed scene on its next frame. | `<SceneCanvas>` and `@weasel-js/renderer` |

A gesture says how input arrived and an action says what to do, and neither knows the other: the same
action runs from a drag, a key, a button, or a menu. A drag that previews before it commits is an ongoing
action ([§5.7](../05-input/07-ongoing-actions.md)): while the drag runs it shows its preview through
overrides ([§3.15](../03-the-scene/15-overrides.md)), which are never recorded or saved, and it writes ops
when the drag ends.

The dispatcher is not tied to a canvas. `useGestureDispatcher` mounts on any element: labkit's overlays,
`SegmentedBar`'s sweep row, and the menu bar's keys route through one.

## Not limited to 2D

Core draws in 2D. The scene and the input pipeline are not 2D:

- **The scene is generic over its pose.** `@weasel-js/kernel3d` puts a `Pose3` in core's `Scene` with its own
  composition (`createScene<TData, TLayer, Pose3>({ composition: POSE3_COMPOSITION, … })`).
- **The dispatcher hands every action two numbers.** `InvocationCtx.world` is a point in whatever space the
  host's `clientToWorld` maps the pointer into. A 2D canvas maps into the world. A 3D host passes identity,
  so the point is the pane's screen point, and each dep that needs to know what is under it casts a ray
  through the camera it closes over.
- **kernel3d hosts a renderer and does not own one.** The app brings its renderer and the kernel hands it
  poses.

Charts (`plot`, `scale`) and diagrams (`diagram`) are scenes too. They are 2D today, and their models are
held to one rule so that 3D stays open: a layout, a scale, an axis, or a mark answers positions as the
geometry it lives in, and `{ x, y }` is fixed only below the point where a renderer picks a dimension.

3D is [§10.1](../10-other-spaces/01-3d.md).

## Scope

weasel is an engine, and a feature goes in because the engine should have it. That sets how its surface is
designed:

- **A feature is engine surface.** It is general and composable on its own terms, never the minimum one app
  or demo happened to need.
- **A demo is a reference implementation.** It uses the scene graph, the gesture system, actions, and
  layers wherever they apply, because it shows the proper way to build against the API.
- **Boilerplate a consumer keeps writing is the kit's to absorb.** Being able to trim a demo or a simple
  consumer is a legitimate reason to change a default or add a helper.

## Read from

`packages/core/src/core/scene/types.ts` (`Scene`, `SceneNode`), `packages/core/src/canvas/shapeTrait/NodeShape.ts` (the
fallback painters), `packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts`,
`packages/core/src/canvas/nodeDraw/defaultDrawOne.ts` (the label), `packages/core/src/core/scene/poseOverrides/poseOverrideTypes.ts`,
`packages/core/src/canvas/SceneCanvas/SceneCanvas/features.ts` (what a bare canvas does),
`packages/routing/src/interactions/actions/invoker.ts` (`InvocationCtx`, `WorldPoint`),
`packages/kernel3d/src/index.ts`, `packages/kernel3d/src/world/deps.ts`, and `packages/kernel3d/README.md`,
`apps/guide-stoat/src/steps/02-scene/Stoat.tsx` (the smallest app), the `README.md` of `packages/ui`,
`packages/hud`, and `packages/editor` and the index of `packages/ui` and `packages/ui-canvas` (the kit), and
the repository's `CLAUDE.md` for the scope and dimension rules (2026-12-12).
