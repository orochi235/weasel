# 37. More than one view

Stoat has drawn one document in two canvases since Chapter 15: the main canvas, and the overview in the sidebar. This
chapter says what two canvases on one scene keep apart and what they share, whether they share a selection, how one
canvas holds several views of its own, what a minimap is made of, and how parallax and DOM work across views. Its
example leaves Stoat for a small app of its own: two full, editable views of Stoat's first document side by side,
and a minimap in the corner of the left one. Chapter 40 picks Stoat up again where Chapter 36 left it.

```weasel-embed
chapter: 37
width: 832
height: 540
```

Drag a box in the left view: the right view and the minimap follow it while it moves. Scroll in either view to pan
it, or hold Cmd (Ctrl off a Mac) and scroll to zoom it, and the other stays where it was. Drag the seam between them
to share the width another way. In the minimap each view is an outline in the color of its header: drag the right
view's and it goes with it, or press anywhere else to center the left. Press R in either view and both have the box tool.

## Two canvases, one scene

Step 36's overview is a second `<SceneCanvas>` on the same scene, handed the same selection, presets, and yoke as the
main canvas. The example does the same with two canvases of equal standing:

```tsx
--8<-- "stoat/src/steps/37-views/Views.tsx:views-editor"
```

Each pane is a canvas with every kit behavior and Stoat's own preset. It has a height and no width, so it fills its
pane and measures it again when the seam moves. Its view is uncontrolled: `defaultView` is where it opens, and the
canvas holds the camera from then on (Chapter 3).

```tsx
--8<-- "stoat/src/steps/37-views/Pane.tsx:pane"
```

What a canvas keeps for itself, and what it shares because it is the scene's:

| Kept by each canvas | So |
|---|---|
| Its view and its size | A pan or a zoom in one view leaves the other where it was. |
| Its input scope: actions, deps, keys, and pointer (Chapter 15) | Keys go to the canvas last pressed, and a keymap mounted on one is not on the other. |
| Its active tool, unless it joins a yoke | The example's views join one, so R picks the box tool in both. |
| Its level-of-detail record (Chapter 36) | A group can be collapsed in a view zoomed out and open in one zoomed in. |
| The ghost of a drag it runs (Chapter 14) | Only the canvas running a drag paints its ghost. The other follows through the overrides below. |

| Shared through the scene | So |
|---|---|
| The nodes and their history | An edit in either view shows in both, and Undo in either undoes it. |
| The overrides a drag publishes | Chapter 14's `publishPreviews` copies each drag's proposals into `scene.overrides`, so every other view follows a drag while it runs, not only once it lands. |
| The painters a preset installs | A preset's `shapes` go in the scene's own registry while any canvas runs it, so every canvas on the scene draws Stoat's boxes and labels, one that runs no preset included. |
| The selection, when each canvas is handed the scene's | The next section. |

A yoke shares input on purpose: one active tool for every member, and a change of tool cancels any gesture a member
has in flight (Chapter 15). The palette is inside `<Yoke value={yoke}>`, so it shows and sets the yoke's tool
whichever view was used last. [Input scopes](reference/05-input/10-input-scopes.md) has the rest of what a yoke
carries.

A second view that nobody edits can be lighter than a `<SceneCanvas>`. **`<SceneViewCanvas>`** is a read-only render
of a scene at a view, with a GL context of its own: it takes `scene` and `view`, repaints when the scene or its
overrides change, and attaches no listeners, so it has no dispatcher, scope, tools, or presets. It also takes
`cull`, `layerVisibility`, and a `drawOne` of its own. The minimap package's own canvas is built on one.
[Canvases](reference/04-drawing/03-canvases.md) lists its props.

## Selection across views

Two canvases can be handed one `SelectionApi` or one each. `useSelection({ scene })` keeps the selection on the
scene, where every reader of that scene sees it and undo restores it; without `scene`, the hook keeps one that no
one else sees, and undo does not bring it back. The example hands both views the scene's, so a box selected in one
shows its handles in both. That is the choice an app with one document in several panes usually wants: the selection
is part of what the person is editing, not of where they are looking.

Views inside one canvas, the next section's, have no choice: they act on their canvas's selection. Chapter 38's
editing sessions make the choice explicit.

## Views inside a canvas

A canvas can hold more than one camera. A **`<CanvasView>`** is a camera over a rect of its canvas, drawn through
the same GL context and clipped to the rect, and input inside the rect goes through its camera. It renders nothing;
it can be a child of `<SceneCanvas>`, an entry in its `views` prop, a contribution's `views`, or a call to the
handle's `addView`. The site's `CanvasViewDemo` puts a picture-in-picture in one corner of its canvas, a closer view
nested inside that, and an overview in another corner.

| Prop | Says |
|---|---|
| `id`, `bounds` | Its name, unique on the canvas, and its rect in the canvas's CSS pixels, or a function of the canvas's camera and size, read every frame. |
| `view`, `defaultView`, `onViewChange` | A camera of its own, controlled or not. A `view` function derives one from the canvas's camera. |
| `aim` | Instead of a camera: the world rect it shows, fitted into its rect. |
| `shape` | `'round'` cuts the view to the ellipse inscribed in its rect; input in the corners reaches what is beneath. Default `'rect'`. |
| `parent` | A view to nest in, which its `bounds` are measured from. |
| `interactive` | `false` paints only, and input passes to what is beneath. |
| `layers`, `layerVisibility`, `background` | Which of the canvas's layers it paints, and what it paints first. |
| `cameraRef` | A handle with `getView`, `setView`, and `subscribeView`. |

A press that lands in a view stays with it: a drag that leaves the rect keeps measuring in the view it began in.
Inside a view, the **`view` dep** answers that view's camera, so every action runs there unchanged: a marquee
measures in the view's world, and a drag pan pans the view the drag landed in. The **`rootView`** dep is still the
canvas's own camera, for an action that must steer it from inside a view.

**Bindings scoped to a view.** Chapter 13 left one binding option for this chapter. `views` on a binding's options
lists the view ids it is live in, `null` naming the canvas's own camera, and a binding that names the view an input
landed in outranks every binding that does not, whatever their tiers. Without that rule, a drag inside a minimap view
would lose to the active tool's marquee. The routed view reaches the action as `InvocationCtx.viewId`.

The example leaves views inside a canvas out. Its views are canvases of their own, so each sits in a pane the seam
in the DOM can size, and each keeps its own keys. [Views within a canvas, and
parallax](reference/04-drawing/08-views-within-a-canvas-and-parallax.md) covers the rest: viewport layers, the view
resolver, and aims.

## The minimap

A **minimap** is a view whose camera frames the document and whose input moves another view. The minimap package
ships it in two forms that share one set of actions:

| Form | Where it paints | How it goes in |
|---|---|---|
| `createMinimapContribution({ rect })` | A view on the main canvas's own surface. | One `ambient` entry, built once. It uses every role a `SurfaceContribution` has: a view, its actions, bindings scoped to that view, an overlay with the indicator, and an `attach`. |
| `<MinimapCanvas>` | A canvas of its own beside the main one, on `<SceneViewCanvas>`. | A component, given `scene`, `mainView`, `mainViewDims`, and `onMainViewChange`. |

In either, a press centers the main camera on the point pressed, a drag keeps it centered on the pointer, and, with
`zoom` on, the wheel or a pinch zooms it. Every one of those actions moves `rootView`, the camera of one canvas, whose
extent the minimap's indicator shows. The example has two views, each the camera of a canvas of its own, so the other
one goes in the minimap's `markers`: an outline for each further view, which a drag moves.

That outline is a **view marker**: one view's **aim**, what it shows as a world rect, drawn inside another view's
frame. Declare one as a `<ViewMarker>` child of a canvas or in a contribution's `markers`, the role Chapter 17 named
and left for here.

| Prop | Says |
|---|---|
| `id` | Unique among the markers on one canvas. |
| `source` | Whose aim: a view id on this canvas, `null` for the canvas's own camera, or an **aim source** handed in by value. |
| `target` | The view whose frame it is drawn in, or `null` for the canvas's own. |
| `style` | `stroke`, `width`, and `dash`, in screen pixels: a white dashed line unless it says otherwise. |
| `interactive` | Whether dragging it moves its source. On unless `false`. |

A drag on a marker runs `view-marker.drag`, which every `<SceneCanvas>` installs, and it moves the source's aim with
the pointer. A press grabs a marker inside its outline or within 4 pixels of it, or only near its rim when it covers
more than three quarters of its frame, so the frame keeps its presses.

The right view lives on another canvas, so its marker's source is an aim source. The canvas handle answers
`aimOf(null)` with what its own camera shows, and `setAim(null, aim)` moves the camera to show it, through the
canvas's own camera writer. A subscription repaints the marker after each frame the view paints:

```tsx
--8<-- "stoat/src/steps/37-views/minimap.ts:create-aim-source"
```

The minimap sits in the left canvas's bottom right corner, 8 pixels in. The seam can leave that canvas narrower than
the minimap's 180 pixels and their insets, since a row too narrow for both views is split in half, so the rect
narrows to keep inside the canvas rather than run past its left edge:

```ts
--8<-- "stoat/src/steps/37-views/minimap.ts:minimap-rect"
```

The minimap itself is one entry on the left view. Its rect follows the canvas's corner as the seam moves, its `fit`
frames the pages in the rect it is handed, so a narrowed minimap still shows every page, and each outline takes its
color from the theme, read as a value by `useColorHex` (Chapter 31) since a canvas paints plain colors:

```ts
--8<-- "stoat/src/steps/37-views/minimap.ts:minimap"
```

A press on the right view's outline is the marker's, and moves the right view alone. A press anywhere else in the
minimap is the minimap's, and centers the left. `<MinimapCanvas>` takes `markers` too, each with an aim source, since
a canvas of its own has no view ids to name.

The site's `MinimapDemo` shows both of the package's forms: the contribution in a corner of its canvas, and a
`<MinimapCanvas>` beside it. [The
minimap](reference/04-drawing/08-views-within-a-canvas-and-parallax.md#the-minimap) lists their options and actions.

## Parallax

**Parallax** draws some layers through a view derived from the camera, so a background moves less than the scene
and a foreground more. `deriveParallaxView(outer, { pan, zoom, anchor })` is that view: `pan` is the share of the
camera's movement the plane follows (1 moves with the scene, 0 holds still), `zoom` is an exponent on the camera's
zoom, and `anchor` is the camera position at which every plane lines up. A plane at `pan: 1, zoom: 1` draws exactly
as no parallax at all.

| | Paint plane | Scene-layer plane |
|---|---|---|
| Declared by | `createParallaxLayer({ source, parallax })`, from `@weasel-js/parallax` | `parallax` on a scene layer's record |
| Draws | Any render layers | The layer's nodes, through the scene walk |
| Clickable | No: input goes through the camera's view | Yes: picking, marquee, and selection chrome go through the plane |
| Changed live by | A writable plane, `createParallaxPlane` | `scene.setLayerParallax` |

A scene-layer plane stays editable because the kit's move, resize, rotate, clone, and insert are wrapped in
`inPlane`, which carries a pointer into the plane of the layer being edited and the chrome back out. The site's
`ParallaxDemo` has both kinds: sky and ground as tiled paint planes, and hills and trees as scene layers a click
still selects. The example leaves parallax out: Stoat's document is one plane.
[Parallax](reference/04-drawing/08-views-within-a-canvas-and-parallax.md#parallax) has the plane maps and tiled
layers.

## DOM pinned across views

DOM that follows the world follows one camera. Chapter 3's caption subscribed to its canvas's `subscribeView`, which
calls it after each view change. In several views, the same world point needs an element for each view, each
subscribed to its own camera: a canvas's handle for a view that is a canvas, and a `<CanvasView>`'s `cameraRef` for
a view inside one. `useNodeOverlayFrame`, which maps a node's box into an element's pixels, takes the view to project
through as its `view` option; hand it each canvas's `getView`. The example pins no DOM.

## The example

The example is Stoat's first document in a small app of its own, with no session: a reload starts it afresh.

| File | Holds |
|---|---|
| `Views.tsx` | The theme and the kit's providers, the scene, its selection, the yoke, the palette, the seam, and the two views. |
| `Pane.tsx` | One view: a header naming it, and a canvas that fills its pane. |
| `split.ts` | How far the seam may go in the row the views share, and the width it settled on and the one being dragged. |
| `minimap.ts` | The minimap's camera and place, the aim source for a view on another canvas, and the entry the left view carries. |
| `Views.css` | The layout, in the theme's tokens. The left pane's width is the seam's, carried in a custom property. |

From step 36 it imports, unchanged, `createFirstScene` from `document.ts`, Stoat's preset with its painters, box
tool, and labels from `preset.ts`, the palette's tool set from `tools.ts`, the glyphs from `icons.ts`, and the theme
from `theme.ts`. Each view opens at a fixed camera, so the test knows where every box is drawn:

```tsx
--8<-- "stoat/src/steps/37-views/Views.tsx:view-starts"
```

The seam's range assumes a row wide enough for both views, so `useSplit` measures the row and narrows it. It holds
two widths: the live one while the seam is dragged, and the one the last drag settled on. A narrow row clamps only
what is drawn, so a wider frame gives the settled width back. A drag starts from the width drawn, and one given up,
by Escape or a release where it began, hands that start back, which `useSplit` takes as clearing the live width
rather than as a new width to keep. The caller says whether the sized pane leads the row or trails it, and the hook
answers the seam's `invert`: set for a trailing pane, the one after the seam. `ResizeHandle` reads the row's
direction itself, so a drag or an arrow moves the seam the way it goes in a right-to-left layout too, where the
panes trade sides. The hook hands the `ResizeHandle` all three callbacks with its bounds and direction, and an owner
that must outlive the row, as Chapter 38's tabs do, can hold the settled width instead. How far the seam may go:

```tsx
--8<-- "stoat/src/steps/37-views/split.ts:pane-bounds"
```

## Testing the step

```tsx
--8<-- "stoat/src/steps/37-views/Views.browser.test.tsx"
```

Each test waits for both views to paint, then reads pixels with `pixelAt` at points worked out from each view's
opening camera. The first drags Work in the left view and waits for the right view to paint it where it landed. The
second pans the left view with the wheel and finds four points of the right view unchanged. The third grabs the
right view's outline in the minimap and drags it 13 pixels left, which moves the right view by that distance over
the minimap's scale, and waits for Start to appear where Work was. The fourth mounts the example in a frame 375
pixels wide and sends the seam to each end: both views keep a width inside the frame. The fifth drags the seam and
arrows it in a left-to-right layout, then a right-to-left one, then the first again, and finds it follows each way.
The sixth sends the seam to each end in the 375-pixel frame and finds the minimap's rect inside the left canvas at
each. They run in a real browser
because the canvases need WebGL and the dispatcher measures real pointer events against each canvas's rect.
