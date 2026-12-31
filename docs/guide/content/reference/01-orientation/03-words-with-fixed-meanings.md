# 1.3 Words with fixed meanings

Some words have one referent in weasel's code, docs, and conversation, and using a neighbor in its place is
an error. This page groups them by the confusion each group prevents. The [glossary](../../glossary.md) holds
every fixed word alphabetically with a short definition, and `docs/taxonomy.md` in the repository holds the
long form with the decisions behind it.

Naming rules for functions and ids are [§1.4](04-conventions.md).

## Surface words

Things a person might each call "the canvas":

| Word | What it is | In code |
|---|---|---|
| **Workspace** | The striped or gray area around the page. | In WeaselDraw, `.wd-canvas-host`. An app with no separate host has the `<canvas>` element play this part. |
| **Canvas** | The HTML `<canvas>` element. In WeaselDraw it fills the workspace. | `<SceneCanvas>` renders one. |
| **Document**, **page** | The paper drawn on the canvas, at the world origin and the paper's size. "Document" in talk about the UI means the page, never the canvas element. | In a document with pages, each is a group with a `page` field under the page run ([§3.10](../03-the-scene/10-pages.md)). |
| **Scene** | The tree the engine owns. Logical, not visual: it says what exists and where, and nothing about how it is painted. | `Scene<TData, TLayer, TPose>` |
| **Viewport** | The part of the world a canvas shows. Its state is a **view**. | `View`; see [§4.7](../04-drawing/07-the-view.md) for the three things `viewport` names in code. |

Positioning something "inside the workspace" means inside the host's rect. "On the page" means the paper's
rect on the canvas, which moves with the view.

"Document" has a second meaning in talk about sessions: what is saved and undone, as against an editing
session's selection and view ([§3.17](../03-the-scene/17-editing-sessions.md)).

## Input words

| Word | What it is | Examples |
|---|---|---|
| **Gesture** | The form input takes: how it arrives. | click, drag, wheel, keystroke, drag-rect, drag-radial, pinch |
| **Action** | A user-intent operation: what to do. | move, marquee, lasso, resize, rotate, insert, delete |
| **Interaction** | A gesture composed with an action. It has no type or runtime of its own; the word describes what a feature does ("Cmd-click toggles selection"). | drag-rect + insert makes a rectangle |
| **Binding** | The declared pairing that makes an interaction: a gesture spec and an action id. | `{ kind: 'drag' }` → `insert` |

A field is named for what its values are. One whose values are `'move'` or `'marquee'` is not called
`gesture`, and one whose values are `'drag'` or `'click'` is not called `action`.

The pipeline these belong to is in [§1.1](01-what-weasel-is.md#one-pipeline); each has its own section in
[Part 5](../../ontology.md#5-input).

## Tree words

A node's **kind** says whether it draws itself. Having children is not a kind.

| Word | What it is | In code |
|---|---|---|
| **Mark** | A node that draws itself through its painter and is hit by its painter's ink. It may have children. | `kind: 'mark'`, `MarkNode` |
| **Group** | A node that draws nothing of its own, whatever its data, and is hit anywhere in its box. What Cmd+G makes, and what SVG `<g>` round-trips to. | `kind: 'group'`, `GroupNode` |
| **Leaf** | A node with no children, and nothing else. | `isLeaf(node)`; `hasChildren(node)` is its opposite |
| **Container** | A node taken as the frame of its children: their poses are local to it, and it may clip them, lay them out, and set their units. Either kind can be one. | [§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md) |

## Group is not selection

| | Group | Selection |
|---|---|---|
| What it is | A structural node in the scene. | The set of currently active ids. |
| Lifetime | Persistent: saved with the document. | Transient. The scene holds the current one so undo can restore it, but it is never part of the document. |
| Identity | Has an id, and is selectable as a unit. | Has none. It is not a scene entity. |
| Made by | The `group` and `ungroup` actions, which create or dissolve a group and reparent the selection under it. | `SelectionApi.set(ids)` |

There is no persistent membership list. An app that wants named, saved selections keeps its own
`Record<string, string[]>` and passes one to `selection.set`. Selection is
[§3.16](../03-the-scene/16-selection.md).

## Params

The settings-editing surfaces as a family: `PropertyPanel`, `Prefs`, `SelectionPanel`, and labkit's
`ControlPanel`. It is not a component. The `--wzl-params-*` custom properties are named for it
([§1.4](04-conventions.md#styling)), and one schema draws every one of these surfaces
([§12.4](../12-settings/04-one-schema-every-surface.md)).

## Feature, preset, domain

| Word | What it is | Where |
|---|---|---|
| **Preset** | A `FeaturePreset` object: the actions, tools, bindings, chrome, and contributions one behavior brings, and the presets it includes. It turns behavior on for one canvas. | The `<SceneCanvas features>` prop; [§5.14](../05-input/14-presets.md) |
| **Feature** | Behavior a canvas turns on through that prop. A feature ships as a preset. | The prop keeps the word. |
| **Domain** | A source directory, `packages/core/src/domains/<name>/`, that bundles the primitives of one area of core: `selection`, `paths`, `snap`, `viewports`. An organizing principle for the repository, not a runtime concept. | Core's source only |

Neither list is drawn from the other. The directory was once `features/` and shared the prop's word; it was
renamed "domain" (2026-10-24) and the prop kept `features`.

## Consumer-side and dev-side vocabulary

The words fall into two families, by who uses them.

**What an app wires.** These name things a consumer declares or passes:

| Word | What it is | Written up in |
|---|---|---|
| **Contribution** | A registry entry: what it contributes (bindings, actions, deps, an overlay) and when it is eligible. `SurfaceContribution` is the canvas's form, and the unit a feature ships as. | [§5.13](../05-input/13-contributions.md) |
| **Tool** | A declarative shell: bindings from gestures to actions, live while it is the active tool. | [§5.12](../05-input/12-tools.md) |
| **Layer** | Two things. A *scene layer* is the tag a node carries. A *render layer* is what paints at a place in the canvas's stack. | [§3.4](../03-the-scene/04-scene-layers.md), [§4.5](../04-drawing/05-render-layers-and-slots.md) |
| **Op** | An invertible mutation of the scene. | [§3.12](../03-the-scene/12-changing-a-scene.md) |
| **Action** | As above. | [§5.3](../05-input/03-actions.md) |

**How the kit's own source is organized.** These name nothing at runtime:

| Word | What it is |
|---|---|
| **Domain** | As above. |
| **Primitive** | An exported building block of a domain: a hook, a layer factory, a type, a helper. The unit of public consumption. |
| **Role taxonomy** | A way to sort a domain's primitives, not a code shape. `api`: typed state for other domains to read and set. `attrs`: native DOM attributes and handlers spread onto the canvas host. `layers`: render layers the domain contributes. |
| **Hook** | A React hook (`use…`), the kit's primary primitive shape. |

## Kit

The engine's own shipped surface, as against what an app adds: a *kit action*, a *kit painter*, a *kit
setting*. In ids the `kit:` prefix marks the same thing (`kit:setData`, `kit:rect-fallback`), and it is
reserved where an app registers its own: registering an op kind that starts `kit:` throws.

## Read from

`docs/taxonomy.md` ("Gesture", "Action", "Interaction", "Contribution", "Domain", "Primitive", "Role taxonomy",
"Hook", "Group vs Selection", "Marks and groups", "Page"), the repository's `CLAUDE.md` ("Terminology"),
`docs/conventions.md` ("Panel labels"), `packages/core/src/core/scene/nodeTypes.ts` and `treeShape.ts` (kinds,
`isLeaf`, `hasChildren`), `packages/core/src/core/scene/types.ts` (`Scene`),
`packages/core/src/canvas/SceneCanvas/SceneCanvas/features.ts` (`FeaturePreset`),
`packages/core/src/core/scene/undoRecording/sceneRecording.ts` (the `kit:` reservation), and `apps/draw/src/app.css`
(`.wd-canvas-host`) (2026-12-12).
