# 17. Presets and contributions

Since Chapter 8, Stoat has turned on the kit's behaviors one preset at a time, and built the rest by hand: a select
action and its two clicks in Chapter 13, a move of its own in Chapter 14, a select tool in Chapter 16. This chapter
replaces the hand-built parts with `presets.draw`, which turns on every behavior the kit ships, and packages what is
Stoat's own (its painters, its box tool, and its `insert` dep) as a preset of its own. Stoat gains along the way what
it never had: the wheel pans and Cmd+wheel zooms, a drag on empty page draws a marquee, a selected box shows a
rotation handle, and the palette lists the kit's lasso.

```weasel-embed
chapter: 17
width: 832
height: 600
```

The two presets are the whole of each canvas's `features`:

```tsx
--8<-- "stoat/src/steps/17-presets/Stoat.tsx:features"
```

## A bare canvas does nothing

A `<SceneCanvas>` with no `features` renders its scene, keeps a selection that no input sets, and undoes and redoes
whatever changed the scene. That is all. It mounts no tools, so it has no active tool; it registers no standard
action and no key; and it has no clipboard, no drop or paste, no selection chrome, and no navigation: the wheel
does nothing. Undo and redo are the exception, registered on every canvas whatever its presets, as Chapter 9 said.

The dispatcher is mounted all the same, so a binding the app adds routes as usual. That is how Chapters 13 to 16
worked: Stoat added its own actions, bindings, and tools to a canvas that brought almost nothing of its own.

## Presets

A **preset** is a `FeaturePreset` object: everything that turning one behavior on means for a canvas, from the
actions it registers to the chrome it draws and the other presets it brings along. `<SceneCanvas features>` takes a
list of them. Nothing in core imports a preset's actions, so a canvas reaches only the presets it is handed.

The kit's presets come from `@weasel-js/editing/presets`, conventionally imported as `import * as presets`, with
core's two view presets beside them. These are the ones `presets.draw` turns on:

| Preset | Turns on |
|---|---|
| `presets.view` | Wheel pan, Cmd+wheel and the zoom keys, pinch, edge pan, a middle-button drag that pans under any tool, and the hand tool held on Space. |
| `presets.select` | The select and lasso tools; a marquee on an empty drag; clearing on an empty click; entering a group on a double-click. |
| `presets.outline` | The selection's outline. |
| `presets.move` | Dragging a body moves the selection, and Alt-drag clones it. |
| `presets.resize`, `presets.rotate` | The resize handles and the rotation handle, drawn and bound. |
| `presets.edit` | Escape, the context menu, select all, duplicate, delete, group, nudge, fill and stroke, and the clipboard. |
| `presets.arrange` | Flip, reorder, align, distribute, and swap. |
| `presets.pathfinder` | The boolean operations on paths. |
| `presets.ingest` | Images, SVG, and copied nodes pasted or dropped onto the canvas. |
| `presets.insert` | The `insert` action and dep that every tool making a node needs. |

`presets.draw` also offers the kit's shape tools, the rectangle, ellipse, line, polygon, and star, without
mounting them: a canvas mounts one by naming it, as Chapter 16's `tools` prop named the hand.
[Editing's presets](reference/05-input/14-presets.md#editings-presets) lists every one with what it includes, and
Chapter 22 goes through them.

**Navigation comes from `presets.view` and nothing else.** The canvas turns on wheel pan and zoom, pinch, and edge
pan only while a preset with the id `view` is on. The `viewport` prop configures that navigation (which axis the
wheel pans, the zoom limits, inertia), and a development build warns when `viewport` is passed without the preset.
A tool brings the actions it binds, which is why Chapter 16's hand could drag the view without it.

### Bundles, atoms, and includes

A preset's `includes` names other presets it turns on with itself. `presets.draw` holds nothing else: it is a list
of includes. `presets.edit` is the same, a list of `delete`, `duplicate`, `group`, `nudge`, and the rest, each of
which Stoat turned on alone in Chapter 9. A canvas takes every include at any depth and keeps each preset once, so
passing `presets.delete` beside `presets.draw` changes nothing.

A preset that holds only actions, built-in tools, and includes is a **bundle**: its parts work alone, and any of
them can be turned on without the rest. Any other role makes it an **atom**, whose parts work only together.
`presets.resize` is an atom: its handles, its action, and the bindings between them make no sense apart.
`isAtom(preset)`, from `@weasel-js/core`, says which a preset is.

Order matters where two presets bind one gesture. A canvas registers each preset after the ones it includes, and
an action registered earlier is tried first. A preset can also say it `refines` another, which places it ahead:
`presets.resize` refines `presets.move`, because a resize handle sits over the selected body, where `move`'s drag
would match too. [Order](reference/05-input/14-presets.md#order) has the rules.

### Names and what ships

`features` takes preset objects. A string there throws. Where a preset is chosen by name, from a setting or a
saved file, `namedFeatures('pick', 'move')` from `@weasel-js/editing` returns the objects, and means exactly what
passing them would.

A bundler drops every preset an app does not import, with the actions, tools, and components it would bring. That
is why presets are objects an app imports rather than names a canvas looks up. `namedFeatures`, by contrast, loads
every kit preset, whatever names it is given. [Only what is imported
ships](reference/05-input/14-presets.md#only-what-is-imported-ships) covers the rest.

## What you built is in there

Every binding Stoat wrote by hand in Chapters 13 to 16 has a counterpart in `presets.draw`:

| Chapter | What Stoat built | What `presets.draw` brings |
|---|---|---|
| 13 | `stoat.select`, bound to a click, and the kit's `clearSelection` bound to a click on empty canvas | The kit's select tool, which selects on the press by the selection's click policy and clears on an empty click |
| 14 | `stoat.move`, a drag on a selected body | `presets.move`, which also selects an unselected box as the drag begins, works in the parent's frame, and clones on Alt |
| 14 | `presets.move` and `presets.resize`, turned on alone | Both, with `presets.rotate` |
| 16 | A select tool holding Chapter 13's clicks | The kit's select tool, with the lasso beside it |
| 16 | The hand, asked for with `hand: true` | `presets.view`, which mounts it through `presets.viewTools` |

So this step deletes `bindings.ts` and `move.ts`, the "Drag with" select, the `actions` prop, and the `tools` prop.
The palette names the kit's tools by their sets, the select set holding the select tool and the lasso, with Stoat's
box between them in a `shape` set of its own:

```ts
--8<-- "stoat/src/steps/17-presets/tools.ts:stoat-tools"
```

**Move, resize, and rotate belong to the selection, not to the select tool.** The select tool's own bindings only
choose: a press selects, an empty drag draws a marquee, and an empty click clears. Dragging a selected body is an
ambient binding of `presets.move`, and dragging a handle is an ambient binding of `presets.resize` or
`presets.rotate`. So they apply under any tool that leaves the drag unclaimed. Under Box, the box tool's drag is
active and outranks them, as Chapter 16 said; under the lasso, the lasso's drag does. A tool that only clicks would
leave the selection draggable.

## Contributions

Each preset's actions, bindings, and chrome reach the canvas through **contributions**. A contribution is an entry
in a canvas's registry: an `id`, its **eligibility** (when its bindings are live), and what it contributes. Every
role is optional, so an entry that only routes input declares only `bindings` and the `actions` they name. The
roles are `bindings`, `actions`, `deps` (dep sources installed while the entry is), `menus`, an `overlay` it paints,
and a `presentation` for a palette. Chapter 15's keymap was two contributions, and Chapter 16's tools are
contributions too.

A canvas's own form is a **`SurfaceContribution`**, which adds what only a mounted surface can install: `views` and
`markers` (Chapter 37), hit-tested `layers`, an `attach(api, deps)` that runs once the canvas mounts and returns its
teardown, and the frame hooks `beforePaint` and `afterPaint`. It is the unit a feature ships as: installing the
entry installs every role it declares, and removing it removes them all. The minimap, the rulers, and the
on-canvas HUD each ship as one.

Eligibility is a set of conditions, and the dispatcher's tier comes from whichever one is live, never from where
the entry was passed:

| Condition | Live | In Stoat |
|---|---|---|
| `focus` | At `active`, while the entry is the focused one: the active tool. | Each tool |
| `offhand` | At `hotkey`, while this key is held. | The hand, on Space |
| `always` | At `ambient`, whatever is focused. | The Arrange keymap's leader; `presets.move`'s drag |
| `claimed` | At `ambient`, only for input that hit one of the entry's own affordances. | None |
| `capabilities` | A filter: live only while the active mode allows every tag (Chapter 29). | None |
| `keymap` | At `hotkey`, only while it is the innermost open keymap. | The Arrange keymap's keys |

So a binding's tier follows from its entry's eligibility: a tool's bindings are `active` because a tool takes
focus, and the hand's reach `hotkey` because it is held.
[Eligibility](reference/05-input/13-contributions.md#eligibility) gives the order in which the conditions are
tested.

`<SceneCanvas ambient>` takes always-on entries of the app's own. Stoat has used it since Chapter 15, for the
Arrange keymap on the main canvas only. A preset adds entries to the same list through its `contributions` role,
or through `build` (below) when an entry needs the canvas, and the canvas installs the presets' entries ahead of
the app's. [Installing](reference/05-input/13-contributions.md#installing) has the full order, and the entries
an `AmbientContributionsProvider` supplies to every canvas below it.

## Writing a preset

A preset of Stoat's own carries what is Stoat's rather than the kit's:

```ts
--8<-- "stoat/src/steps/17-presets/preset.ts"
```

**A preset is data first.** Each role is a field the canvas reads, combined across every preset it runs:

| Role | Stoat gives | Replaces |
|---|---|---|
| `shapes` | Its two painters, installed in the scene's own registry while the canvas runs the preset, and removed when it stops. | The effect in `Stoat.tsx` that registered them (Chapter 4) |
| `tools` | The box tool, mounted on each canvas the preset is on. | The `tools` prop (Chapter 16) |
| `insertKinds` | `box`, a kind its `insert` dep builds. | Nothing: a canvas leaves off a tool whose every insert names a kind nothing builds, with a warning in development. |
| `insertNodeFactories` | `GROUP_FACTORIES`, the data the Group action gives a new group. | The `insertNodeFactories` prop on each canvas (Chapter 9) |
| `components` | `BoxInsert`, rendered inside the canvas. | `<BoxInsert>` as a child of each canvas (Chapter 16) |
| `includes` | `presets.insert`, which registers the `insert` action the box tool binds. | `insert` in Chapter 16's list |

A preset's component is rendered by the canvas with `PresetComponentProps`: the scene it draws, the canvas element,
and the canvas's build context. So `BoxInsert` takes the scene from there rather than from Stoat:

```tsx
--8<-- "stoat/src/steps/17-presets/BoxInsert.tsx:box-insert"
```

Chapter 10 ranked dep sources: the canvas's own at 0, its presets' components at 1, and its children at 2. Moving
`BoxInsert` from a child into the preset moves its source from rank 2 to rank 1, beside the source the `insert`
preset's component registers. Inside one rank the newest answers. The canvas renders its presets' components in
preset order, and `stoatPreset` comes after `presets.insert`, which it includes, so `BoxInsert` registers second and
covers the kit's dep, passing the kinds it does not make to `below()` as before.

`presets.draw` lets the reader enter a group with a double-click, and what is drawn then belongs in that group. So
`BoxInsert` now asks core's `insertSite` where a box lands: the parent, its layer, and how a world pose becomes one in
that parent's frame. When the layer is locked it answers `null`, which tells the drag its insert was refused.

Two presets that give one key different values throw, naming both. Stoat's painters and tool have ids no kit preset
uses, so nothing collides; a preset that means to replace another's value says so with `refines`.
[Combining roles across presets](reference/05-input/14-presets.md#combining-roles-across-presets) gives the rule for
each role.

**What must be made from the canvas goes in `build(ctx)`.** Some parts cannot be written as data, because they need
the canvas they run on: its pickers, its adapter, or its selection. `build(ctx)` is called once per canvas and
returns `{ tools, contributions }`: tools it offers by id, and entries for the always-on list. `presets.select`
uses it for the contribution that enters a group on a double-click, which has to pick with the canvas's own picker.
`build` is not a hook, and what it is handed reads the canvas live, so a tool built once sees the canvas as it is
when a gesture runs. Stoat's preset needs nothing from the canvas, so it has no `build`.
[Roles built from the canvas](reference/05-input/14-presets.md#roles-built-from-the-canvas) lists what the context
answers.

## The example

This step is Chapter 16's app with its hand-built input replaced. `preset.ts` is new; `tools.ts` keeps only the box
tool and the palette's set; `BoxInsert` becomes the preset's component. The clipboard, reorder, flip, and
distribute actions `presets.draw` registers get rows in the Edit and Arrange menus. Both canvases take the same two presets,
and the main canvas keeps the Arrange keymap and the resize behavior from Chapter 14:

```tsx
--8<-- "stoat/src/steps/17-presets/Stoat.tsx:tool-palette"
```

Try the wheel over the main canvas, which pans, and Cmd+wheel, which zooms. A drag on empty page draws a marquee
that selects every box it meets. Under Box, a drag draws a box as before. The overview has the same presets, so it
pans and zooms on its own.

## Testing the step

```tsx
--8<-- "stoat/src/steps/17-presets/Stoat.browser.test.tsx"
```

The first test drags a marquee from empty page into Start and checks that the list marks Start selected and the
group not, then turns the wheel and reads Start's fill 100 pixels to the right with the history unchanged. Both pin
what `presets.draw` brings: a marquee comes from the kit's select tool, and the wheel pans only under
`presets.view`. The second presses R and draws a box, which pins that Stoat's preset mounts its tool, accepts its
kind, installs its painters, and sources the `insert` dep. The rest mount Stoat in narrow frames and check that the
panels stay inside, that Fit page shows the whole page at the canvas's size there, and that the narrowest sidebar still
holds the overview. They run in a real browser because the canvas needs
WebGL and the dispatcher measures real pointer and wheel events against the canvas's rect.
