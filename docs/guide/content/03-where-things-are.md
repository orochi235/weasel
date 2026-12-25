# 3. Where things are: poses, world, and view

Chapter 2 put three boxes on a canvas at fixed pixels. This chapter separates where a box *is* from where it
*appears*. A node's position lives in its **pose**, in world units. The canvas shows the world through a
**view**, which can pan and zoom without touching a single node.

Stoat gains a white page of a fixed size behind the boxes, a striped workspace around it, a caption pinned to
the page's corner, and buttons that zoom in, zoom out, fit the page, and return to 100%:

```weasel-embed
chapter: 3
height: 384
```

```tsx
--8<-- "stoat/src/steps/03-view/Stoat.tsx"
```

The page and the canvas's size live in a file of their own, which every later step reads them from:

```ts
--8<-- "stoat/src/steps/03-view/page.ts"
```

The scene is unchanged from Chapter 2. Everything new is in how the canvas looks at it.

The buttons come from weasel's UI kit, `@weasel-js/ui`. Each is a `Button`, and the `Bar` around them lays
controls on one line and, given a `label`, is a toolbar of that name. Stoat builds its controls from the kit
from here on. The kit's components take their colors, spacing, and type from the theme's tokens: CSS custom
properties named `--wzl-*`, which the page loads once from `@weasel-js/theme/tokens.css`. Stoat's own
stylesheet reads the same tokens, so the workspace is the theme's (`--wzl-workspace`) and not a gray of
Stoat's choosing. Chapter 30 covers the kit.

## A pose is a node's geometry

Every node carries a `pose`: where it is and what shape it takes. Stoat uses the default shape, the rect
pose, with four fields:

| Field | What it is |
|---|---|
| `x`, `y` | The top-left corner, in world units. |
| `width`, `height` | The size, in world units. |

With no parent involved, as in Stoat so far, these are plain world coordinates: the first box's top-left
corner is 40 units right of the world origin and 40 units down.

The pose's shape is the app's to choose. The scene's third type parameter is its pose type, and the rect is
only the default. A rect pose can also carry a `rotation` (Chapter 5), a node can take a path as its pose
(Chapter 24), and `@weasel-js/kernel3d` gives nodes a 3D pose with a position, a rotation, and a scale
(Chapter 45).

You read a node's pose with `scene.get(id).pose` and replace it with `scene.setPose(id, pose)`. A pose is
replaced whole, never edited in place: the scene keeps the object you give it, and a development build
freezes it so a stray write throws. Each `setPose` is one undo step. Chapter 6 covers changing a scene
properly, through ops.

[Poses and frames](reference/03-the-scene/05-poses-and-frames.md) holds every pose shape and the rules for
nested ones.

## World and screen

A pose is in **world units**, never in pixels. The same box can be 120 pixels wide at 100%, 60 at 50%, and
480 at 400%, and none of that is the box's business. If nodes stored pixels, every zoom would rewrite every
node, and every zoom would be an edit in the undo history.

The **view** is the transform between the two. It is a plain value of type `View` with three fields. `x`
and `y` are the world point drawn at the canvas's top-left corner. `scale` is how many CSS pixels one world
unit covers, given as `{ x, y }` so that a timeline can zoom in `x` alone. A world point `p` lands at
`(p.x - view.x) * view.scale.x` pixels from the canvas's left edge, and the same in `y`. `viewWorldToScreen`
is that formula, and `viewScreenToWorld` is its inverse.

Chapter 2's canvas opened on `HOME_VIEW`, `{ x: 0, y: 0, scale: { x: 1, y: 1 } }`: the world origin at the
top-left corner, one unit to a pixel. That is why its poses looked like pixel positions.

Two conversions come up often enough to have names:

| Name | Answers |
|---|---|
| `canvas.clientToWorld(clientX, clientY)` | The world point under a pointer event's client coordinates, measured against the canvas's own rect and current view. |
| `viewportWorldRect(view, size)` | The world rectangle a view shows in a canvas of a given CSS size. |

The type is named for the **viewport**, the part of the world a canvas shows; a `View` is the viewport's
state.

## Moving the view in code

Stoat keeps a handle to the canvas by passing a ref, `ref={setCanvas}`. It holds the handle in state
rather than in a `useRef`, so that the caption renders again once the canvas has mounted and can subscribe
to it. The handle is a `SceneCanvasApi`. Three of its methods own the view:

| Method | What it does |
|---|---|
| `getView()` | The current view: the one the next paint will use. |
| `setView(next)` | Sets the view, given a `View` or a function from the current one. The next frame paints with it. |
| `subscribeView(fn)` | Calls `fn` with each new view, and returns a function that unsubscribes. |

`setView` causes no React render. The canvas holds its view itself and paints on its own frame, so a camera
moving at 60 frames a second costs React nothing. You can instead pass a `view` prop, which makes the canvas
*controlled*: it then draws only the view you give it, reports changes through `onViewChange`, and every
camera move becomes a React render. Chapter 4 explains why the uncontrolled canvas is the normal case.

Each button builds its new view with a pure function from a view to a view, passed to `setView` so it
starts from the current view:

**`zoomAt(view, anchor, factor, limits)`** multiplies the scale by `factor` and shifts `x` and `y` so the
world point under `anchor` stays under the same pixel. The anchor is a screen point; Stoat zooms about the
canvas's center, and a wheel zoom would pass the pointer.

**`fitViewToPage(page, size, view)`** returns the view that shows the whole page in a canvas of `size`,
centered, with 16 pixels of padding. It is `fitViewToBounds` applied to the page's rect, and
`fitViewToBounds` fits any world rectangle the same way: the selection, or everything in the scene. Both
return `null` when there is nothing to fit, so Stoat keeps the current view then. Stoat also uses the fitted
view as its `defaultView`, the view the canvas opens on.

**Going home** is `setView(HOME_VIEW)`: back to the world origin at 100%.

## Limits

A view has two kinds of limit, and Stoat sets both:

| Limit | Where Stoat sets it | What it does |
|---|---|---|
| Zoom | `ZOOM_LIMITS`, passed to `zoomAt` | Keeps the scale between 25% and 400%. With none given, the engine's own bounds of 10% and 800% apply. |
| Pan | `viewBounds={PAN_LIMIT}` | A world rectangle the visible area must stay inside. Every write to the view passes through `clampView` first, `defaultView` included. Where the visible area is larger than the bounds, the bounds are centered. |

Pan bounds never change the scale, which is why the zoom limit is separate.

The canvas's `ref`, `defaultView`, and `viewBounds` are all Stoat needs to move the view from code. A user
can't yet pan with the wheel, pinch to zoom, or press Cmd-0: that navigation comes from a preset, a bundle of
behavior a canvas turns on, and waits for Chapter 17.

[The view](reference/04-drawing/07-the-view.md) covers the rest: fitting modes, flipped axes, the navigation
options, and animating the camera.

## Four words for four things

Several things here could each be called "the canvas". weasel gives each one its own word, and uses it
consistently in code, docs, and conversation:

| Word | What it is | In Stoat |
|---|---|---|
| **Workspace** | The area around the page, usually gray or striped. | The stripes around the page. Stoat has no host element around its canvas, so the canvas plays this part. |
| **Canvas** | The HTML `<canvas>` element that `<SceneCanvas>` renders. | The element itself, 560 by 320 CSS pixels. |
| **Page**, or **document** | The paper drawn on the canvas, at the world origin and the paper's size. | The white rectangle, 600 by 300 world units. |
| **Scene** | The tree of nodes the engine owns. Logical, not visual. | The three boxes, wherever the view puts them. |

The page in Stoat is not in the scene. It is drawn by a **render layer**, a list of things the canvas paints
in a fixed order around the scene, which `createPagesLayer` builds and the `layers` prop places before the
scene's own layer. Chapter 4 covers render layers, and Chapter 23 makes pages part of the document.

The words matter most when placing something over the canvas. "Inside the workspace" means inside the
host's rectangle, which stays put as the view moves: a zoom readout or a toolbar goes there. "On the page"
means the paper's rectangle on the canvas, which pans and zooms with the view: a page number or a margin guide
goes there.

[Words with fixed meanings](reference/01-orientation/03-words-with-fixed-meanings.md) lists the rest of the
engine's fixed vocabulary.

## DOM that follows the world

Stoat's caption is an ordinary DOM element placed on the page. It has to move whenever the view does, and it
has to move on the same frame as the pixels; a caption that trails the page by a frame looks loose.

`subscribeView` gives exactly that. The canvas calls its subscribers as it takes each new view, before the
frame that paints it, so the caption and the page land together:

```tsx
--8<-- "stoat/src/steps/03-view/PageCaption.tsx"
```

The caption converts the page's top-left corner to screen pixels with `viewWorldToScreen` and writes the
result to two CSS custom properties, which `Stoat.css` turns into a `transform`. React renders the caption
once; after that only the subscription moves it. The stage around the canvas is positioned so the caption's
offsets count from the canvas's corner, and it clips the caption when the page's corner leaves the canvas.

The same pattern places any element in world coordinates: a label editor over a box, a tooltip, a handle
drawn in the DOM.

## Testing the step

```tsx
--8<-- "stoat/src/steps/03-view/Stoat.browser.test.tsx"
```

The first test reads pixels back after each button: the canvas opens fitted, with workspace in its corner;
zooming in covers the corner with page; 100% puts the first box back where Chapter 2 drew it; and fitting
again brings the workspace back. The second test pins the caption to the page's corner as the view moves. Both run in a real
browser, because jsdom has no WebGL and does no layout.
