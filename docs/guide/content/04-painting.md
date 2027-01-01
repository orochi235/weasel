# 4. Painting

Chapter 2 left the drawing to the default painter: a plain rectangle in each box's fill, with its label in
the corner. This chapter takes the drawing over. Stoat paints its own boxes, with rounded corners, a stroke,
and a label centered in each, and lays a grid over the page beneath them:

```weasel-embed
chapter: 4
height: 384
```

```tsx
--8<-- "stoat/src/steps/04-paint/Stoat.tsx"
```

Three things changed from Chapter 3: each box's data now says how it is stroked, the scene has a painter of
its own that draws its boxes, and the canvas has a grid. The sections below take them in turn.

## Draw commands

A canvas never hands your code a drawing context. Code that draws returns **draw commands** instead: plain
objects, each one instruction to the renderer, and the canvas passes the whole list to the renderer once per
frame. A painter that returns data can be called for a canvas, a thumbnail, or an export alike, and its output
can be cached, culled, and compared, none of which a function that draws as it goes allows.

Each command has a `kind`:

| `kind` | Draws |
|---|---|
| `'path'` | A path, filled, stroked, or both. Every shape that is not text, an image, or a shader. |
| `'group'` | Its `children`, under a shared transform, alpha, and clip. |
| `'text'` | Styled text, laid out when it is drawn. |
| `'image'` | One bitmap, stretched over a rect. |
| `'sprites'` | Many small quads sampled from one bitmap. |
| `'shader'` | A quad shaded by a registered fragment shader. |

A frame is a tree of these, because a group holds more of them. A group's `transform` maps its children into
the group's parent's space, and transforms nest. Its `clip` is a path the children paint only inside, and a
clip inside another intersects with it. This is how the canvas places world-space content: it wraps a layer's
commands in a group whose transform is the view, so the commands themselves stay in world units.

**A command must never change once it has been drawn.** The renderer and the canvas key their caches on
object identity: a path's triangulated mesh is cached by the path object, and a cached layer's commands are
handed to the renderer again on later frames. A command edited in place draws its old mesh, or corrupts a
cached frame, and nothing warns. Build a new object instead.

[Draw commands](reference/04-drawing/01-draw-commands.md) has every field of every kind, and the two kinds left
out here.

## Paint is data

A command's fill and stroke are data too, of the same types a node's `data` holds. A `Fill` is `{ paint }`.
A `Paint` is a color, or a gradient, or a pattern:

| Paint | Spelled |
|---|---|
| A solid color | `{ color: '#9ecae1' }`. `kind` defaults to `'solid'`. |
| A linear gradient | `{ kind: 'linear-gradient', from, to, stops }`, each stop an `offset` from 0 to 1 and a `color`. |
| A radial or conic gradient | `'radial-gradient'` with a `center` and `radius`, `'conic-gradient'` with a `center` and `angle`. Either takes a `transform` that stretches, skews, or turns it. |

A gradient's `units` say what its points are measured in. `'bounds'` measures them as fractions of the
painted shape's box, so the gradient travels and stretches with the node; that is what the last box in Stoat
uses, running left to right across it. The default, `'screen'`, measures them in canvas pixels.

A fill or stroke field holds one of three things: a paint; none, spelled by leaving the field out, as
`null`, or as a record with no `paint`; or `'inherit'`, which takes the nearest enclosing node's paint and is
useful once nodes have parents (Chapter 5). Absent is none everywhere: no reader makes up a default color,
which is why Chapter 2's boxes needed a `fill` to be seen at all.

A `Stroke` is a paint plus the line's style:

| Field | Default | What it sets |
|---|---|---|
| `width` | `1` | The line's thickness, in world units. |
| `cap`, `join` | `'butt'`, `'miter'` | How open ends and corners are drawn. |
| `dash` | solid | Dash and gap lengths, in the width's units. The "Done" box uses `[6, 4]`. |
| `align` | `'center'` | Whether the stroke straddles the edge, or sits inside or outside it. |

Any length a stroke takes can also be given as `{ px }`, in screen pixels: `width: { px: 1 }` stays one pixel
thick at every zoom, where `width: 2` grows and shrinks with the view.

Arrowheads are stroke style as well. `markerStart` and `markerEnd` put a head at an open line's first or last
point (`markerEnd: 'arrow'`), and the line stops short of the head so its end doesn't poke through the tip.
Stoat draws no lines yet; Chapter 25 gives it connectors.

Patterns, images, and registered kinds of paint exist too, and
[Paint and stroke](reference/02-foundations/02-paint-and-stroke.md) has all of them. Chapter 22 edits paint, and
Chapter 48 says where a new kind registers.

## Registering a painter

The canvas draws its scene through the **scene slot**, one of the places in its drawing order described
below. The slot walks the scene's nodes and hands each to the default painter from Chapter 2. That painter
draws little itself. It asks a registry of **painters** which one claims the node, returns what that painter
draws, and lays the label over it. The rules Chapter 2 listed, a `shape` drawn as that shape and a bare rect
pose drawn as a rectangle, are the built-in painters, each claiming the nodes it recognizes.

So Stoat teaches the engine to draw a box by adding a painter of its own. A painter is a `NodeShapeEntry`:

| Field | What it is |
|---|---|
| `id` | The painter's name, unique within its registry. |
| `matches(node)` | Whether this painter draws the node. The first painter that answers `true` draws it. |
| `paint(node, pose)` | The node's draw commands. |
| `drawsLabel` | Set when `paint` draws `data.label` itself. Without it, the default painter lays its own label over whatever `paint` returns. |

Stoat's painter claims every mark in the scene, and draws from the node's `data`, which now carries a stroke
beside the fill:

```ts
--8<-- "stoat/src/steps/04-paint/drawBox.ts"
```

The body is one path command. `roundRectPath` builds the outline from the pose's box. `commandFill` and
`commandStroke` turn the node's `Fill` and `Stroke` into what a command takes: a command has no node, so a
gradient in `'bounds'` units has to be resolved against the box first, and they do that. Each returns `null`
for a field that paints nothing, which the command spells as an absent field.

The label is a text command. `textCommand` takes a corner, the string, a style, and a box to lay it out in;
with `align: 'center'` and a vertical alignment of `'center'`, the text sits in the middle of the box. Text
has no color until a paint gives it one, so the label passes a fill. The font is the default, the one Stoat's
app shell registers; Chapter 26 covers fonts and text. Because the painter draws the label, it sets
`drawsLabel`, or the box would show its label twice, once centered and once in the corner.

The pose arrives in world units, and the commands stay in them: the canvas wraps the output in the view's
transform, and turns it by the pose's `rotation` when there is one. A painter draws its node upright and in
place.

Painters live in registries, and there are two to choose from. `registerNodeShape` adds a painter to the
module-wide registry, which every scene in the app reads. `nodeShapesOf(scene)` is one scene's own registry,
consulted before the module-wide one, so its painters draw that scene and no other. Stoat registers there,
from an effect that returns the disposer `register` hands back:

```tsx
--8<-- "stoat/src/steps/04-paint/Stoat.tsx:register-painter"
```

The painter goes ahead of the built-in rectangle, which claims only what nothing else does, and registering it
repaints the canvas. A painter can answer more than paint: picking and clipping read its optional `silhouette`
and `ink` (Chapter 18). A preset can install painters too (Chapter 17).
[Painters](reference/04-drawing/06-painters.md) has the evaluation order and the other fields.

The scene slot also takes a `drawOne` function in place of the default painter. That is the hook for
decoration drawn across every node, whatever painter it has, not for teaching the engine a kind of node.

## Painting is not rendering

The canvas does not paint when React renders. It keeps a dirty flag and paints from an animation frame of its
own: anything that changes what it shows marks it dirty, and the next frame draws it. `requestRedraw()` on the
canvas's ref is the explicit form. Any number of requests before that frame cost one paint, and a frame that
finds the canvas clean does nothing.

So most changes paint without any React render. A write to the scene repaints the canvas, because the canvas
subscribes to the scene and its layers read the scene when they draw, not when React renders. A `setView`
repaints it, as Chapter 3's buttons showed. React renders only what reads the scene through React: a component
that called `useScene`, or a panel subscribed to it.

That means pixels and DOM can be a frame apart, and the pixels lead: the canvas paints on the next frame, and DOM
built from the scene arrives on its subscriber's render. Where DOM has to be in step with the pixels, there are two
answers:

| Tool | What it does |
|---|---|
| `getPaintedVersion()` | On the ref: the scene version the current pixels were painted from. DOM that must not run ahead compares it with the version it is about to show, and waits a frame while they differ. |
| `syncPaint` | A `<SceneCanvas>` prop: every redraw request paints at once, in the commit or event that asked, at the cost of one synchronous paint each time. |

Nothing paints in a hidden tab, or while the canvas is scrolled wholly out of sight. Requests made meanwhile
are held, not dropped, and the canvas paints once it can be seen again.

That gate belongs to `useVisibleRaf`, from `@weasel-js/react` and re-exported by core. It is the one way
weasel runs a frame loop: a `requestAnimationFrame` loop that runs only while someone can see it. An app's own
animation runs behind it too, never on a bare `requestAnimationFrame` or `setInterval`; it asks for each
frame with `request()`, and takes an `onResume` callback so that an hour in a background tab does not arrive
as one hour-long frame. [Shared React pieces](reference/02-foundations/07-shared-react-pieces.md) has its
options.

[The paint loop](reference/04-drawing/04-the-paint-loop.md) lists everything that asks for a paint, and what
happens inside one frame.

## Render layers and slots

A frame is drawn from a stack of **render layers**. A `RenderLayer` is a named draw function:

| Field | What it is |
|---|---|
| `id` | The layer's name, which the canvas's visibility, order, and cache refer to. |
| `label` | A name for people, for a panel that toggles layers. |
| `draw(data, view, dims)` | Returns the layer's commands. |
| `space` | `'world'` (the default): the commands are in world units and the canvas applies the view. `'screen'`: they are in canvas pixels, for something that stays put as the view moves. |
| `deps(data, view, dims)` | Optional. A list the canvas compares between frames to skip calling `draw`. |

The scene is drawn by layers like any other: the scene slot builds one per scene layer. Chapter 3's page was a
render layer too, made by `createPagesLayer`.

**Slots** are the fixed places in the stack. `<SceneCanvas>`'s `layers` prop maps a slot's name to what fills
it. The standard slots, bottom to top:

| Slot | Holds | Left out |
|---|---|---|
| `grid` | A grid. | Empty. |
| `cellHighlight` | A highlighted grid cell. | Empty. |
| `scene` | The scene's nodes. | `defaultDrawOne`. |
| `selectionOverlay` | Selection chrome. | Drawn by a preset, when one provides it. |

A slot takes a config the canvas builds its layer from, such as the scene slot's options; a pre-built
layer, as `{ layer }`; or `null`, to leave it empty.

`<SceneCanvas>` names two more: `dispatcherOverlay`, beneath the selection overlay, for a gesture in flight, and
`pathEditingOverlay`, above it, for anchor editing. Any other key in the map is a custom entry: `{ layer }`, placed
with `after` or `before` naming a slot or another custom key. Chapter 3 placed the page `before: 'scene'`. This
chapter moves it to `before: 'grid'`, so the stack reads page, grid, boxes, and the grid shows on the white page
instead of being covered by it. An entry with no anchor goes above every standard slot.

A layer with `deps` is drawn again only when a value in its list changes; otherwise the canvas reuses its
last commands. That saves the `draw` call, not the drawing: the commands still go to the renderer every frame,
unless the layer is large and unchanging enough for the canvas to keep its pixels. A world-space layer can
leave the view out of its `deps`, since the canvas applies the view itself; a screen-space layer that reads
the view must list it, or it keeps the first view's output. A layer without `deps` draws every frame.

Render layers are not scene layers. A scene layer, like Stoat's `'boxes'`, holds nodes and is part of the document;
a render layer is part of one canvas's drawing. Chapter 5 covers scene layers.
[Render layers and slots](reference/04-drawing/05-render-layers-and-slots.md) has the full slot order, the rest of
a layer's fields, and layer groups.

## A grid behind the boxes

`createGridLayer`, from `@weasel-js/guides`, builds a render layer that draws a world-space grid:

```tsx
--8<-- "stoat/src/steps/04-paint/Stoat.tsx:grid-layer"
```

`spacing` is the distance between lines, in world units, and `accentEvery` draws every fifth line darker.
`bounds` is the world rectangle to cover, read on every paint; Stoat gives it the page, so the grid stops at
the paper's edge. Without it the grid covers whatever the canvas shows. The layer goes in the `grid` slot as
`{ layer: gridLayer }`.

The grid only draws. Snapping to it is a separate piece, and waits for Chapter 19.

## Testing the step

```tsx
--8<-- "stoat/src/steps/04-paint/Stoat.browser.test.tsx"
```

The test sets the view to 100%, so that world units are CSS pixels, and reads back the canvas: the first box's
fill and its stroke come from the box's data, a grid line shows on the page between the boxes, and a box covers
the grid line beneath it.
