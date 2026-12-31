# 22. The editing presets

Chapter 21 put controls on what Stoat stores. This chapter turns to the kit's actions, which change it. Stoat has had
every one that `@weasel-js/editing` ships since Chapter 17 turned on `presets.draw`, but the page does not reach them
all: nothing swaps two boxes, and no color control can pick a gradient. The chapter goes through the package a family
at a time. On the way it adds swap to the "Arrange" menu, and gives Stoat a "Style" panel that edits the selected
boxes' fill and stroke as whole paints.

```weasel-embed
chapter: 22
width: 832
height: 628
```

## What is in the package

`@weasel-js/editing/presets` exports each preset under a short name. These are the ones that select and edit nodes,
all of them included in `presets.draw`:

| Preset | Actions | Reached by |
|---|---|---|
| `select` | `areaSelect`, `lassoSelect`, `clearSelection`, `select.pick`, `select.deep`, `group.enter`, `group.leave` | The select and lasso tools; a double-click; Escape |
| `selectAll`, `escape` | `selectAll`; `deselect` | Mod+A; Escape |
| `move` | `move`, `clone` | A drag on a body; with Alt, a drag that copies |
| `resize`, `rotate` | `resize`; `rotate` | A drag on a handle; a drag on the ring around the selection |
| `nudge` | `nudge.up`, `nudge.down`, `nudge.left`, `nudge.right` | An arrow key; with Shift, 10 units |
| `flip` | `flip` | Shift+H, Shift+V |
| `duplicate` | `duplicate`, `transformAgain` | Mod+Shift+D; Mod+D |
| `group` | `group`, `ungroup` | Mod+G; Mod+Shift+G |
| `reorder` | `reorder.forward`, `reorder.backward` | Mod+] and Mod+[; with Shift, all the way |
| `align`, `distribute`, `swap` | `align.left` and one for each other edge and center; `distribute.horizontal`, `distribute.vertical`; `swap` | No key |
| `style` | `setFill`, `setStroke`, `setFillOpacity`, `setStrokeOpacity`, `setStrokeWidth`, `setVertexColor` | No key |
| `delete` | `delete` | Delete, Backspace |
| `clipboard` | `clipboard.cut`, `clipboard.copy`, `clipboard.paste` | Mod+X; Mod+C; no key for `clipboard.paste`. They run once the app sources a `clipboard` dep (Chapter 27). |

`presets.draw` also brings `pathfinder`, the boolean operations on paths that Chapter 24 covers, and `ingest`, which
is Chapter 27's.

Bundles gather most of these rows. `presets.arrange` is flip, reorder, align, distribute, and swap. `presets.edit` is
select all, Escape, duplicate, delete, group, nudge, style, the clipboard, and the context menu. So a canvas given
only `presets.arrange` cannot group.

Each of these actions works on the operands, which are the selection unless an app says otherwise (Chapter 10), and
each edit to the document commits one undo entry. [Presets](reference/05-input/14-presets.md#editings-presets)
lists what every preset installs.

## Selecting

The first family chooses what the rest act on. Under the select tool a press runs `select.pick` on pointer down,
before any click, so a drag that follows starts from the new selection. What it selects is the **press target**: the
outermost group above the node under the pointer. So a press on Work selects its group. Modifiers extend the selection
by Chapter 8's click policy.

A press on one member of a selection of several may be the start of a drag of all of them, so it is held back: only a
click without a drag selects that member alone.

The other ways to select each have an action of their own:

| Input | Action | Selects |
|---|---|---|
| A drag from empty page, under the select tool | `areaSelect` | The **marquee**: every node the rectangle touches. |
| A drag under the lasso tool | `lassoSelect` | Every node the drawn outline touches. |
| Mod+Alt and a press | `select.deep` | The node under the pointer itself, past every group. |
| A double-click on a group | `group.enter` | Nothing yet: it enters the group. |

The marquee and the lasso take each hit at the depth a click would, add to the selection when Shift is held at the
press, and write no undo entry. A drag with no extent counts as a click on empty page, which clears the selection.

**Entering a group** lets a press reach its members. Double-click the group, and a press on Work selects Work, a
marquee takes members, and Mod+A selects only what the group holds. Escape leaves one level before it clears the
selection, and a press outside the group's box leaves it too. [Selecting](reference/06-editing/01-selecting.md) has
each rule.

## Transforming

Move, resize, and rotate are ongoing actions of the kind Chapter 14 built: each frame's poses sit in the scene's
overrides, release commits one batch, and Escape drops it. Shift constrains each one (a move to an axis, a resize
to its aspect, a rotate to steps of 15 degrees), and Ctrl suspends snapping. They take their options from
`<SceneCanvas selectTool>`, a `SceneCanvasSelectTool` with a `move`, a `resize`, and a `rotate` field. The table
adds the actions that run at once, from a key or a menu:

| Action | Does | Worth knowing |
|---|---|---|
| `move` | Translates the selection. A press on an unselected body selects it first. | A node in a turned group moves the way the pointer does on screen. |
| `clone` | The same drag with Alt held: copies each selected node with its subtree, and selects the copies. | The originals stay, and stay snap targets. |
| `resize` | One node resizes in its own frame, so a turned box keeps its angle and the corner opposite the handle stays put. | Several nodes share the axis-aligned box around what they draw; a turned member keeps its own frame. A stroke does not scale. |
| `rotate` | Turns the selection about the center of what it draws. | `selectTool.rotate.pivot` set to `'each'` turns every node about its own center; `rotate: false` hides the handle. |
| `nudge.*` | Moves by 1 world unit, or 10 with `magnitude: 'big'`. | Refuses a step that rounding would absorb. |
| `flip` | Mirrors each node in place, left to right for `axis: 'x'` and top to bottom for `'y'`. | `pivot: 'union'` mirrors about the selection's box, so nodes trade sides. A mirror negates a rotation. |
| `duplicate` | Copies the selection 12 units down and right, and selects the copies. | |
| `transformAgain` | Repeats the last move, nudge, rotate, resize, or duplicate on whatever is selected now. | With nothing to repeat, it duplicates. |

`flip` declares **variants**: named sets of params, each with its own label and icon, here "Flip Horizontal" and
"Flip Vertical". A menu lists a row for each variant of an action, and a key binding passes the same params.

What `transformAgain` repeats is kept for each scene as a relative change, so it applies to whatever is selected
next. A drag of a duplicate's new copies folds into the duplicate: duplicate a box, drag the copy aside, and each
Mod+D after that steps one more copy along by the same offset.
[Transform again](reference/06-editing/02-transforming.md#transform-again) lists what records and what forgets.

**Behaviors** change a kit drag without replacing it, as Chapter 14 showed with `clampMinSize` on Stoat's resize.
A move takes its own from `selectTool.move.behaviors`, in order of priority:

| Behavior | What it does |
|---|---|
| `clampMove({ bounds })` | Keeps every dragged node inside a world rect, in the preview, the commit, and a clone's copies. It goes last in the array. |
| `snapBackOrDelete({ radius, onFreeRelease })` | Puts the nodes back on a release within `radius` of where they started. Past it, `onFreeRelease` puts them back too (`'snap-back'`) or deletes them (`'delete'`). |

[Built in](reference/05-input/08-behaviors.md#built-in) has the rest of the behaviors, and
[Transforming](reference/06-editing/02-transforming.md) has each action's rules.

## Arranging

Where a transform changes each node, arranging changes where nodes sit against each other. `group` and `ungroup` have
been in Stoat since Chapter 9. The others are:

| Action | Needs | Does |
|---|---|---|
| `reorder.forward`, `reorder.backward` | A selection | Moves it in paint order within its parent, never out of it. Each has a variant for one step and one for `distance: 'extreme'`: "Bring Forward", "Bring to Front", "Send Backward", and "Send to Back". |
| `align.left` and the rest | Two nodes | Puts one edge or center of each on that of the box around them all. |
| `distribute.horizontal`, `distribute.vertical` | Three nodes | Makes the distances between centers equal, or with `mode: 'gaps'` the empty runs between boxes. The outermost two stay put. |
| `swap` | Two nodes, no more | Trades their places. By default the two must be of one kind and one size. |

Align and distribute measure each node by its **drawn box**: the axis-aligned box around what the node draws,
stroke included. So a turned box lines up by the reach of its corners. A selected node that moves with another
selected one is left out.

Align's `to` param names what to line up against in place of the union: a point, a rect, `{ node }`, or `'pointer'`.
One selected node is then enough. Aligning what is already aligned records nothing.

Align, distribute, and swap have no keys. Stoat bound some of the aligns in Chapter 15's keymap, and reaches the rest
from the "Arrange" menu. As Chapter 9 showed, a `pref.actions(group)` leaf in the menu's schema draws a row for every
registered action in one of the kit's **action groups**, whose names `@weasel-js/editing/groups` exports. This step
adds the swap group's row beside flip's:

```ts
--8<-- "stoat/src/steps/22-editing/menus.ts:arrange"
```

The menu is resolved each time it opens, against the canvas last pressed. Each row shows its action's key and asks
its `enabled`, so "Distribute Horizontally" is disabled while only two boxes are selected. Chapter 28 covers menus,
and [Arranging](reference/06-editing/03-arranging.md) has the rules of each action.

## Style

The last family changes how nodes are painted. `setFill` and `setStroke` are ongoing actions that no gesture is bound
to. A control runs them instead, and a drag in a color picker is one run. Both take `PaintParams`:

| Param | Meaning |
|---|---|
| `color` | A hex color, written into the paint already there. Six digits keep that paint's alpha. |
| `paint` | A whole `Paint` of any kind, written as given. `null` is None: the record loses its `paint` and keeps the rest, so a stroke keeps its width and dash for the next paint. |
| `ids` | The nodes to paint, in place of the selection. |

While one runs, the canvas draws each target with the new paint and the document is untouched. A commit reads each
node again, merges the paint in, and writes one entry, "Set fill" or "Set stroke"; a cancel writes nothing.
`setFillOpacity` and `setStrokeOpacity` take `{ alpha01 }`, from 0 to 1, and change only the paint's `opacity`, the
one alpha every kind of paint has.

### Controls that run an action

`useOngoingAction(actionId)`, from `@weasel-js/routing/react`, is a control's hold on such an action: `input(params)`
opens a run or moves it, `commit(params?)` ends it as one edit, and `cancel()` ends it unkept.
`useActionEdit(actionId, toParams, value)`, from `@weasel-js/ui`, turns that hold into the callbacks of Chapter
21's edit protocol, so any kit control can drive any ongoing action. It also returns `shown`, the value to draw,
which follows the preview while the document still holds the old paint.

The kit's **paint editors** keep that protocol, and all but the last write nothing themselves:

| Component | From | Edits |
|---|---|---|
| `PaintInput` | `@weasel-js/ui` | A whole paint or None: a bar of kinds over the chosen kind's editor. |
| `PaintField` | `@weasel-js/ui` | The same in one row: a swatch naming its kind, which opens `PaintInput` in a popover. |
| `GradientEditor` | `@weasel-js/ui` | A gradient's kind and stops. |
| `FillStrokeSwatch` | `@weasel-js/ui` | A fill and a stroke as one overlapping pair. |
| `SceneGradientHandles` | `@weasel-js/ui-canvas` | One node's gradient on the canvas: where it starts and ends, dragged on the artwork. It writes through `setFill` or `setStroke` itself. |

Each row of Stoat's style panel is a `PaintField` over `setFill` or `setStroke`, inside a `Field` that shows its
name. The panel names the selected boxes as `ids`. Without them the actions would paint whatever is selected, and a
selected group would be handed a fill its data has no place for.

```tsx
--8<-- "stoat/src/steps/22-editing/StylePanel.tsx:paint-row"
```

Stoat now has two editors over one fill. The inspector's "Fill" row, from Chapter 21, is one leaf at one path,
`data.fill.paint.color`, and exists only while the paint is a solid color. The style panel edits the paint whole, of
any kind. Both read the scene, so each shows the other's edit: set Start's fill to None or to a gradient in the panel,
and the inspector's "Fill" row leaves, as it always has for Done, which opens with a gradient.

Stoat mounts no gradient handles, so a gradient set here keeps the direction its editor gave it. A box set to None is
picked on its outline alone, as Chapter 18 said of an unfilled shape: its painter's `ink` counts the interior only
while the box has a fill.

### Paints for the next shape

The **active paints** are the fill and stroke the next drawn shape takes, with a focus saying which of the two a
color pick edits. They are the shared `fill` and `stroke` tool options, read with `useActivePaints`. Painting the
selection with them is a separate step, `usePaintSelection`. Stoat has none: its box tool takes a new box's colors
from the preferences, as Chapter 20 set up.

The **eyedropper**, `useEyedropperTool({ onPick })`, is a tool on the key I that samples the color under a click, from
the canvas's pixels or, given `colorOf(id)`, from the node's data. It hands the color to `onPick` and writes nothing.
[Style](reference/06-editing/04-style.md) covers all of it.

## Delete

`delete` removes its operands as one "Delete" entry and empties the selection. A removal takes more than what was
selected. It takes the **removal closure**: each node, its subtree, every node that derives from any of those
(Chapter 25), and their subtrees in turn. Deleting Start takes its label, and deleting the group takes Work and Done.
`scene.removalClosure(ids)` answers the set without removing anything.

The action reads the closure before it acts. When the removal would reach a locked node, whether selected, inside a
selected group, or a dependent, `enabled` answers `'locked'` and nothing is removed. Undo puts every node back in its
place among its siblings. `createDeleteAction({ commit })` builds a delete with a commit of the app's own.
[Delete](reference/06-editing/05-clipboard-duplicate-and-delete.md#delete) has the op order.

## Rotated poses

Rotation touches every family above. A rect pose's `rotation`, from Chapter 5, is a turn about the center of the
unrotated box, and a child's adds to its parent's. Pick "Turn group" from the "Arrange" menu, and the rest of the app
meets turned nodes:

| Part | What rotation asks of it |
|---|---|
| A painter | Nothing. It draws its node upright in the pose it is handed, and the canvas applies the turn. |
| Picking | Nothing. A press is tested against the painter's ink, in the node's frame. |
| An affordance | Nothing, when its regions are declared in the node's frame, as Chapter 18's handle is. The kit's resize handles sit on the turned box's corners, and their cursor turns with it. |
| Code that reads `pose.x` and `pose.y` as a place on screen | A change. They are the corner of the unrotated box in the parent's frame. Chapter 14's own move was right only under a parent that was not turned. |
| Anything that needs one box for several nodes | A choice the kit has made: the drawn box, axis-aligned, which align, distribute, a new group, and a shared resize all use. |

A pose that cannot hold a turn, such as Chapter 24's path pose, is left out of a rotate, and the handle shows only
when every selected node can turn.
[Poses and frames](reference/03-the-scene/05-poses-and-frames.md#transforms-on-a-pose) has the arithmetic.

## Taking part of a preset

Stoat takes the whole package, but an app can take less. Any preset in this chapter's first table can be turned on
without the others, as Chapter 15 turned on `presets.align`. Each brings what it needs: `presets.align` includes
`presets.selection`, so it has a selection to act on.

Nothing takes one preset out of a bundle. To leave a part out, list the others: `presets.arrange` without swap is
`presets.flip`, `presets.reorder`, `presets.align`, and `presets.distribute`. To leave one action out of a preset,
mute it with `null` in the canvas's `actions` prop, as in `actions={{ 'align.left': null }}`, or write a preset of the
app's own whose `actions` are the ones wanted, such as `alignLeftAction` from `@weasel-js/editing`. A menu drawn from
an action group needs no change either way, since it lists what is registered.

## Testing the step

```tsx
--8<-- "stoat/src/steps/22-editing/Stoat.browser.test.tsx"
```

The tests pin that "Align Left", picked from the menu, moves only the box that was not already leftmost, as one "Align"
entry. In the style panel, picking None is one "Set fill" entry that lets the backdrop show through Start and leaves
the stroke alone, and the inspector's "Fill" row leaves with the color it edited.
