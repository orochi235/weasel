# 2. A scene and a canvas

Two pieces put something on screen: a **scene**, which holds what there is, and a **canvas**, which draws it.
This chapter builds the first step of Stoat with nothing else: three colored boxes, with no interaction.

Here it is running, then the whole step:

```weasel-embed
chapter: 2
height: 180
```

```tsx
--8<-- "stoat/src/steps/02-scene/Stoat.tsx"
```

Run it with `npm run dev:stoat` and pick chapter 2. The code lives in `apps/guide-stoat/src/steps/02-scene/`.

## The scene

`useScene` creates a scene once per component and re-renders the component when the scene changes. A
scene is a tree of **nodes** arranged on **layers**, and it is plain data: nothing about it is visual
until a canvas draws it.

`systemLayers` names the layers the scene has. Stoat has one, `'boxes'`, and the layer names are a type
parameter, so a node naming a layer the scene doesn't have is a type error. Layers set drawing order and
can be hidden or locked; Chapter 5 covers them, and Chapter 4 the other kind of layer a canvas draws.

`initial` is what the scene starts with. Each node has four fields that matter here:

| Field | What it is |
|---|---|
| `kind` | `'mark'` for a thing that is drawn, or `'group'` for a container of other nodes (Chapter 5). |
| `layer` | Which layer the node is on. |
| `pose` | The node's geometry. Here it is a rect: `x`, `y`, `width`, and `height` in world units. |
| `data` | Anything else about the node. Its type is yours: `BoxData` here. |

A node also gets an `id`. Leave it out, as Stoat does, and the scene makes one.

The split between `pose` and `data` is the most important line in the engine. The pose is where a node is
and what shape it takes, and the engine reads it to draw, pick, snap, and transform. The data is what the
node means, and the engine reads it only where you tell it to. Chapter 3 covers poses; this chapter uses
the default, the rect.

For a flat list of rectangles there is a shorter form, `useScene({ items })`, which puts every item on one
layer and uses each item as both pose and data. Stoat uses the full form from the start because it will
need more than one layer.

## The canvas

`<SceneCanvas>` draws a scene into one `<canvas>` element. It takes the scene and a size in CSS pixels;
leave out `width` or `height` and the canvas fills its parent on that axis instead. Until Chapter 3 moves
the view, one world unit is one CSS pixel, with the world's origin at the canvas's top-left corner.

The canvas reads the scene when it paints, not when React renders. Chapter 4 explains why, and what it
means for code that draws.

## The default painter

Stoat gives the canvas no instructions for drawing, so every node goes to the **default painter**. It
picks a painter for each node from what the node holds:

- A node whose data names a `shape` (`'ellipse'`, `'star'`, and so on) is drawn as that shape inside its
  pose's box.
- A node whose data holds a `path`, or an image, is drawn as that.
- A node with a rect pose that nothing else claims is drawn as a rectangle.

Each of these reads `fill` and `stroke` from the node's data, and draws a `label` over the node when the data
has one. Stoat's nodes have neither a shape nor a path, so they fall to the last rule: rectangles in their
`fill`, labeled.

Labels need a font. The renderer draws text from a font atlas the app registers, and with none registered
it draws no glyphs at all. Stoat's app shell (`src/main.tsx`) registers one before anything mounts, so every
step has it; Chapter 26 covers fonts and text properly.

A missing `fill` means no fill. The engine never makes one up: a box with no `fill` and no `stroke` is
invisible, though it is still there to be picked. That's why `BoxData` holds a fill at all.

Chapter 4 replaces the default painter with one Stoat writes itself.

## Testing a step

Each step of Stoat has a test beside it, and the book quotes its code from the same files, so an engine change
that breaks a step fails a test rather than leaving the book wrong. This step's test reads back the pixels the
canvas painted:

```tsx
--8<-- "stoat/src/steps/02-scene/Stoat.browser.test.tsx"
```

It runs in a real browser, because jsdom has neither WebGL nor layout, and so does every step's test after it.
`expect.poll` waits for the first paint, which lands on an animation frame after React mounts the canvas. Later
tests poll for the same reason after each click or drag: the pixels follow a frame behind.
