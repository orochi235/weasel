# 18. Picking, affordances, and cursors

Every press on a canvas starts with one question: what is under the pointer? Since Chapter 13 the answer has
been a box, a group, or empty page, and since Chapter 17 it can also be a resize or rotation handle. This chapter
says how the canvas answers it, and adds a handle of Stoat's own. Select a box and a small dark square appears off
the middle of its right edge. Rest the pointer on it and the cursor turns into a crosshair with a plus. Drag from
it to another box and let go: a line now links the two, and the history gains one "Connect" entry. The handle
works under any tool: press R for Box and drag from it, and you get a link, not a new box.

```weasel-embed
chapter: 18
width: 832
height: 600
```

`Stoat.tsx` is Chapter 17's, its canvases still taking `[presets.draw, stoatPreset]`. What is new is a preset,
`connectPreset`, that Stoat's own preset includes:

```ts
--8<-- "stoat/src/steps/18-picking/preset.ts:includes"
```

It lives in `connect.ts`, which this chapter builds up a part at a time, with the handle in `handle.ts` beside
it and the link's painter added to `drawBox.ts`.

## Picking

**Picking** answers which nodes lie under a world point, or inside a marquee or lasso. The canvas picks for every
press, every hover, and the `nodeAtPoint` dep that actions read.

**A pick tests ink, not boxes.** A node is hit where its painter lays paint down, not anywhere in its pose box. A
filled box is hit anywhere inside it; an unfilled shape is hit on its outline, and a press in its empty middle
passes through to whatever is beneath. A painter says how it inks with two optional members: `silhouette`, the
path its shape follows, and `ink`, whether that path's interior is filled and how far its stroke reaches either
side. Stoat's link is a line across its pose box, from one corner to the opposite one, so its painter declares
both:

```ts
--8<-- "stoat/src/steps/18-picking/drawBox.ts:link-painter"
```

Without `ink`, the painter would be read as filled, and a press anywhere in the rectangle the line spans would
select the link. With it, the link is hit only within reach of the line: half its width either side, plus a
**pick tolerance** in screen pixels, 4 by default. The tolerance is measured on screen so a thin line keeps the
same grab zone at any zoom.

`<SceneCanvas geometry>` changes what a pick means:

| Field | Default | Effect |
|---|---|---|
| `picking` | `'shape'` | `'shape'` tests ink as above; `'pose'` tests the pose rect; `'pixels'` reads back what the canvas last painted, so a shader or a texture's transparent parts pick as they look. |
| `pickTolerancePx` | 4 | The grab slop around an outline, in screen pixels. |
| `pickEvery` | the canvas's walk | `(world, view) => ids`: replaces the hit test with the app's own, for a host whose nodes the 2D walk cannot see. |
| `boundsOf` | the drawn box | `(id) => bounds`: where the selection chrome goes. It does not change what a pick hits. |

Every pick skips what the user cannot reach: a node marked `pickable: false`, as Stoat's labels have been since
Chapter 5, a hidden one, a locked one, and anything on a locked layer, such as Stoat's backdrop. Of the nodes left,
the topmost wins, and a child wins over its own group, which is why a press on Work selects Work and not the group
around it. [Picking](reference/05-input/16-picking.md) covers the walk, the pick index, region selects, and the
id pass behind `'pixels'`.

### Target sizes and the device

A handle is grabbed within a **hit radius** of its center, in screen pixels. The kit's sizes are **kit settings**
under `targets`: `targets.handlePx` (8) for a resize handle, `targets.rotationDistancePx` (24) for the rotation
handle, `targets.pickTolerancePx` (4) for the slop above, and others for path editing and snapping. Chapter 21
shows kit settings to the user.

The **device profile** says whether the primary pointer is coarse, whether it can hover, and the pixel ratio.
From it comes `targetScale`: 1.75 for a coarse pointer such as a finger, else 1. The kit multiplies its handle
sizes and hit radii by it, for drawing and for hit-testing alike, so a handle is never drawn at one size and
grabbed at another. `<SceneCanvas device>` overrides the profile, which is how a test forces touch-sized chrome.
Stoat's handle uses the base size `HANDLE_BASE_PX` and does not scale with it.
[Devices](reference/04-drawing/11-devices.md) covers the profile, `useDeviceProfile`, and stylus pressure and tilt.

## Affordances

An **affordance** is a piece of interactive chrome declared once, as a list of **regions**. Each region has a
shape, an optional paint, and what a press on it reports, so the square you see and the square you grab come from
one declaration and cannot drift apart. Stoat's connection handle is one region per selected box:

```ts
--8<-- "stoat/src/steps/18-picking/handle.ts:connect-affordance"
```

**A region lives in its target's frame.** `targetId` names the node whose bounds the region is placed in, and
the canvas applies that node's frame, its rotation included, when it paints the region and when it hit-tests it.
So the handle sits off the right edge of a turned box too, and the affordance never converts coordinates itself.
The shapes are `point` (a square of `hitRadiusPx` screen pixels about a point), `rect`, `annulus` (a ring around a
box, which is how the rotation handle is grabbed), and `outline` (near a path). A point's `standoff` pushes it a
fixed number of screen pixels off an edge, here 20, so it clears the resize handle at the edge's middle at any
zoom. A point's `edgeOf` names the body it is the middle of an edge of: while that body spans under six hit radii
on screen, the point is neither painted nor hit, as the kit's own edge resize handles are, so on a box drawn a few
pixels across, zoomed out or in an overview, the handle cannot cover the box beside it and take its press. The
paints are `square`, `annulus`, and `custom`; a region with no paint is hit-only.

**`ChromeState`** is what a region reads: `selection`, the selected ids; `boundsOf(id)`, each one's bounds as
any drag in flight shows them; `multiActive` and `unionBounds`, for one set of handles around a multiple
selection; and the modifiers held. It holds no scene and no React state, so an affordance paints and hit-tests
anywhere. The connection handle needs one fact it lacks, which selected nodes are boxes, and asks the scene.

**`bind`** runs once, on the region a press hit, and returns the scratch the action will receive. Here it is the
box the handle belongs to.

**The kit's handles are affordances too.** `presets.resize` and `presets.rotate` turn on `SELECTION_CHROME`, from
`@weasel-js/editing`, which pairs the overlay that draws the selection with two affordances:
`createCornerResizeAffordance`, a point at each corner and edge middle reporting `handle:top-left` and the rest,
and `createRotationAffordance`, the ring around the box, reporting `rotate-handle`. A canvas has one selection
chrome, given by a preset.

**`composeAffordanceLayer(id, label, affordances)`** turns a list of affordances into one render layer that
paints them in screen space and answers `hitTest` with the winning region. Across affordances the later one wins,
as it is drawn on top; within one, the region whose center is nearest. Where the layer is registered decides
whether it can be pressed: `<SceneCanvas layers>` and a contribution's `overlay` only paint it, while a
contribution's `layers` paint it and hit-test it. [Affordances and
chrome](reference/05-input/15-affordances-and-chrome.md) has every field and option.

## Hits are claims

A press asks what is under the pointer before any binding is matched: first the layers contributions registered,
topmost first, then the kit's own chrome, and only then the nodes. The first answer rides on the press as an
**affordance hit**, with a `kind` bindings can match. A hit on a registered layer has the kind
`layer:<the layer's id>` and the **owner** `<the layer's id>`, and carries `bind`'s scratch as its `payload`.

The hit is also a **claim**. Its strength is `'shared'` by default: the hit's bindings compete on tier and
specificity like any other. That is how the kit's resize handle works. Under the select tool, the marquee's drag
targets empty page off the chrome, so it does not match on a handle, and `presets.resize`'s ambient drag wins.
Under Box, the box tool's drag has no target, matches anywhere, and outranks an ambient binding, so a drag on a
resize handle draws a box.

A region with **`strength: 'exclusive'`** bars every binding whose target does not consult the affordance, before
any ranking. A box tool's drag does not consult it, so it is out, and the handle's own binding wins under any
tool. `claimedKinds` narrows what the claim bars: `['pointer']` covers a press, a click, and a drag, and leaves a
double-click, a wheel, and the rest to route as usual. A middle-button press and every key are never barred, and a
tool that should reach through chrome, such as the hand, targets `THROUGH_CHROME`, which does consult it, so
Space-drag over the handle still pans.

The handle's bindings come in one contribution:

```ts
--8<-- "stoat/src/steps/18-picking/connect.ts:connect-contribution"
```

**`claimed` eligibility** makes an entry live only for input that hit its own affordance: input whose owner is the
entry's id, here the layer's. Its bindings sit at the `ambient` tier, and are not even candidates for a press
anywhere else. The target `affordance:layer:stoat.connect-handle` is the hit's kind, so the drag binding matches a
press on the handle and nothing else.

An exclusive claim that leaves no binding to take the input drops it, with a warning in a development build. The
handle claims a click as well as a drag, so the contribution binds the click too, to an action that does nothing:
a click on the handle should neither select nor clear.

## Showing and hiding chrome

Every piece of chrome has a **chrome id**: the selection outline is `selection.outline`, the resize handles
`selection.resize-handles`, a marquee `action.marquee`. An affordance's `id` is its chrome id. One **visibility
rule** per id decides whether that piece is painted, and the same rule decides whether it can be hit, so a handle
is never visible and ungrabbable, or the reverse. An id with no rule is shown.

A rule is a **condition** built from predicates such as `gesturing` (a drag with a `kind` is in flight),
`selectionAtLeast(n)`, `focused`, `hovering`, and `zoomAtLeast(z)`, combined with `and`, `or`, and `not`. The kit's
resize handles, for one, show while something is selected and no gesture runs. The connection handles follow the
same rule, through the preset's `chromeRules`:

```ts
--8<-- "stoat/src/steps/18-picking/connect.ts:connect-preset"
```

So the handle disappears while a box is moved or resized, and while its own connect drag runs. Rules come from four
places, each over the one before: the kit's defaults, the presets' `chromeRules`, `<SceneCanvas chromeVisibility>`,
and rules set at run time through the `chromeRules` dep. A tool can also list chrome ids in `hides`, which turns
them off while it is active, over every rule.
[Chrome visibility](reference/05-input/15-affordances-and-chrome.md#chrome-visibility) lists the kit's ids and
every condition.

The entry is made in `build`, Chapter 17's hook for parts that need the canvas, because the affordance asks the
canvas's scene which selected nodes are boxes.

## Cursors

The cursor over a canvas says what a press there would do. It comes from an affordance, an action, or the active
tool:

| Declared on | Shown |
|---|---|
| An affordance region's `cursor` | While the pointer rests on the region. Checked first. |
| An action's `cursor` | While the pointer rests where a drag, or failing that a click, would start the action. |
| An action's `activeCursor`, else its `cursor` | For as long as the action's drag is in flight. |
| The active tool's `cursor` | Whenever none of the above applies. |

The first three override the tool's. Between gestures, on every pointer move, the dispatcher asks which binding a
press at the pointer would route to, by the same walk a real press takes, and shows that action's cursor: a
**prediction**. The kit's drag-pan action declares `cursor: 'grab'`, a prediction that a drag would pan, and
`activeCursor: 'grabbing'`, the state while it does. A change of modifiers runs the prediction again with the
pointer still.

**Keep `enabled` truthful.** The prediction runs an action's `enabled` but not its `start`, so an action that
matches and then declines in `start` would still show its cursor. The connect action declines without the scene
or the `nodeAtPoint` dep, so its `enabled` refuses in the same case:

```ts
--8<-- "stoat/src/steps/18-picking/connect.ts:cursor"
```

Over the handle the region's cursor is shown first. Once the drag starts, the action's `cursor` keeps the
crosshair until the release.

**Authored cursors.** A cursor is a `CursorSpec`: a CSS cursor value such as `'crosshair'`, or a glyph from
`@weasel-js/cursor` with options. The handle's is the `crosshair` glyph with the `add` **mark**, a small sign in
the glyph's corner naming the operation:

```ts
--8<-- "stoat/src/steps/18-picking/handle.ts:connect-cursor"
```

A glyph is baked into an SVG image the browser shows as its cursor, with `fallback` as the keyword shown where
the image is refused. A glyph can turn (`angle`), which is how the resize cursor follows a turned box. One too
big for a CSS cursor, past 128 pixels, or one sized in world units so it tracks zoom, as a brush ring does, is
painted on the canvas at the pointer instead; the spec decides, and the tool never chooses.
[Cursors](reference/05-input/17-cursors.md) covers the sink that writes them, and Chapter 31 authors a cursor of Stoat's own.

## The example

The connect action is an ongoing action, in Chapter 14's form, that reads the press it was started by:

```ts
--8<-- "stoat/src/steps/18-picking/connect.ts:connect-action"
```

`ctx.drag.affordance` is the hit the press carried, and its `payload` is the scratch the handle's `bind` returned.
While the drag runs, the handle proposes a `polyline` overlay with the role `connector`, the kind of overlay Chapter
14 described for a marquee, since a link that does not exist yet has no node to ghost. On release it picks with the
`nodeAtPoint` dep and accepts the topmost hit only if it is another box. Let go over empty page, a group's border,
or the source itself, and nothing is written. The scene can also change while the drag runs: an undo, or a file that
finishes opening. So the action keeps the source's `scene.incarnation`, a token that changes whenever an id enters
the scene again, and shows no line and writes nothing once it differs, or once the source is hidden or locked; until
then it reads the source's center afresh, so a box moved mid-drag is linked from where it is. The link is added in one batch, at index 0 so every box
paints over it:

```ts
--8<-- "stoat/src/steps/18-picking/connect.ts:center-of"
```

`worldPoseOf` gives a node's pose in world coordinates, so a link to Work, whose pose is in its group's frame,
ends at the right place. The link records the two boxes it joins but does not follow them: move Start and its
link stays where it was drawn. Chapter 25 makes links that follow.

## Testing the step

```tsx
--8<-- "stoat/src/steps/18-picking/Stoat.browser.test.tsx"
```

The first test selects Start from the list, waits for the handle's color to appear off Start's right edge, rests the
pointer on it, and reads the canvas's cursor: an image with the crosshair fallback, so the region's authored cursor
reached the screen. The second switches to Box, drags from the handle to Work, and checks for one "Connect" entry
and the link's gray between the two boxes, which pins that the exclusive claim kept the box tool's drag off the
press. The rest mount Stoat in narrow frames, as Chapter 17's do. All run in a real browser because the canvas needs
WebGL, the handle's hit radius is measured on the canvas's rect, and the cursor is written to the canvas element's
style.
