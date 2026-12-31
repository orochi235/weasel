# 1. What weasel is

weasel is an engine for apps whose substance is objects on a canvas that a user can grab, move, and arrange:
diagram editors, vector drawing tools, schematic editors, scene composers, label designers. It is published
as `@weasel-js/core` and a family of sibling packages under the same scope, all released together at one
version.

This chapter has no code. It says what the engine owns, how its packages divide the work, and what the
example that runs through the rest of the book will become.

## An engine that ships with a widget kit

weasel is an engine first. It hands you the machinery a canvas app is built from, and expects you to decide
what your objects are. It is also a widget kit, because it ships one: panels, fields, menus, toolbars,
widgets drawn on the canvas, and the frame around an editor, all built on that machinery. You can take those
pieces whole, and Chapters 28 to 32 do; this book starts beneath them, with the engine.

Most apps built on weasel are a hybrid of the two: one or more rendered viewports, each a canvas the engine
paints, set inside chrome made of React components in the DOM. The boxes you drag are drawn; the panel that
edits them is DOM.

What weasel owns:

- **The scene**: a tree of nodes, each with a kind, a layer, a pose (its geometry), and data of a type you choose.
- **The view**: the transform between the scene's world coordinates and the pixels on screen, with panning and zooming.
- **Input**: pointer, wheel, and keyboard input, turned into gestures and routed to the actions they are bound to.
- **Changes**: every edit as an invertible op, recorded in an undo history.
- **Rendering**: layers drawn in order from draw commands, on WebGL 2 or WebGPU.
- **Settings**: a schema that declares each setting once, with its type, default, units, and when it applies.
  The same schema drives an app's stored preferences, the parameters a user can change after an action, and
  every panel that edits either.

Input and changes meet in one pipeline, which later chapters take a stage at a time:

```weasel-figure "From a press to a repaint"
flowchart LR
  input[Pointer, wheel, or key] --> gesture[Gesture]
  gesture -->|binding| action[Action]
  action --> ops[Ops]
  ops --> history[History]
  ops --> scene[Scene]
  scene --> paint[Repaint]
```

What you bring is the meaning: what your node data holds, what a pose looks like for your kinds of node, how
each kind is drawn, and which gestures do what. A minimal app supplies node data and nothing else, and the
engine draws each node with a default painter. A full editor replaces almost every default.

## Packages and tiers

weasel is many packages rather than one, and each package's manifest says which of four tiers it belongs to:

| Tier | What it means | Examples |
|---|---|---|
| `base` | `core` depends on it. | `geom`, `history`, `registry`, `renderer`, `routing`, `text` |
| `core` | The scene graph, `<SceneCanvas>`, the view, and the action pipeline. | `core` |
| `plugin` | Higher-level features a canvas takes in through core's or the renderer's extension points. | `editing`, `path-tools`, `text-tools`, `guides`, `minimap`, `diagram` |
| `other` | Everything else: format readers and writers, app frames, and libraries that stand beside the engine. | `svg`, `pdf`, `editor`, `labkit`, `ui`, `kernel3d` |

The `base` packages are built to feed core, but most of them do their job without it. `geom` is a geometry
kernel. `history` is an undo engine with no React and no DOM. `renderer` takes draw commands and knows nothing
of a scene. An app that needs only one of them can install only that one.

Core itself is deliberately small. It does not know how to resize a shape, edit a path, or draw a grid.
Selecting, moving, resizing, and rotating come from `editing`; the pen and anchor editing from `path-tools`;
text from `text-tools`; grids and snapping from `guides`. An app opts into each as a *preset*, a bundle of
actions and tools that a canvas takes in through one prop.

Beside the engine sit libraries that aren't about the canvas at all: `ui`, a React component library for an app's
chrome; `prefs`, the store that loads, validates, and saves values against a preferences schema; `labkit`, for
building interactive lab pages; and `audio`, a Web Audio engine.

The repository's README lists every package with what it needs at runtime: React, a browser, or WebGL 2.

## Composers and players

A common shape for an app built on weasel is a pair. One half is a *composer*: a full authoring app (an
editor, a timeline, a level builder) that takes in most of weasel. The other half is a *player*: a small
distributable that shows what the composer made and installs only what it needs to load and draw it.

The package lines are drawn where a player would cut. Loading, playing, or rendering a document is designed
never to pull in editing, tools, chrome, or devtools, and a feature with both a runtime half and an authoring
half ships them in separate packages or separate subpaths. Chapter 51 builds a player for the book's example
along this line.

## Not just 2D

Core draws in 2D, but its scene graph and input pipeline are not limited to two dimensions. `@weasel-js/kernel3d`
puts a 3D pose in core's scene and drives core's dispatcher with screen points; each part of the pipeline that
needs to know what is under the pointer builds a ray from its own camera. Charts (`plot`) and diagrams (`diagram`)
are scenes too, and their scales and layouts answer positions in whatever geometry they live in rather than as
fixed `{x, y}` pairs. The same dispatcher also runs outside canvases, behind controls in weasel's own UI.

So the ideas in this book (nodes, poses, ops, actions, bindings) carry over to 3D, charts, and UI. Chapters
45 through 47 show how.

## The example: Stoat

Each chapter adds a step to one app, *Stoat*: a diagram editor that starts as three rectangles and ends as
WeaselChart, the diagram editor in this repository (`apps/chart`). These are the main things it gains, and
where:

| Chapter | What Stoat gains |
|---:|---|
| 2 | Three boxes on a canvas, with no interaction. |
| 3–4 | A page with a paper size; fills, strokes, labels, and a grid behind the boxes. |
| 5–10 | Labels as children of boxes; buttons that add, delete, duplicate, and group boxes, each undoable. |
| 11 | Saving to a file and reopening it with its undo history. |
| 12–19 | Moving, resizing, and drawing boxes by hand; shortcuts; a tool palette; snapping with alignment guides. |
| 20–21 | Preferences kept across reloads, an inspector, and settings the user can change after drawing. |
| 22–27 | Aligning and styling; swimlanes and pages; connectors that follow boxes; labels edited in place; a stencil palette. |
| 28–32 | Menus, panels from the UI kit, themes, and the editor frame with autosave. |
| 36 | A document of 50,000 boxes. |
| 40 | Export to SVG, PNG, and PDF. |
| 46–47 | Charts as nodes; stencils, connectors, and automatic layout from `@weasel-js/diagram`. |
| 53 | Nothing new: this is WeaselChart, read whole. |

Some chapters teach a feature WeaselChart does not have, and each does it with a side example of its own.
Chapter 45, on 3D, leaves Stoat altogether, and Chapter 46 comes back to it.
