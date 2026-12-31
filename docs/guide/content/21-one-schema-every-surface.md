# 21. One schema, every surface

Chapter 20 gave Stoat a schema and bound a control to each leaf by hand. This chapter stops binding controls: it
hands the schema to components that draw it. The gear after Open on the toolbar, or Preferences in the File menu, now
opens a dialog drawn from the schema, with a "Rulers" section the rulers' own package supplies: tick "Show rulers"
and they appear along the canvas. Select Start and the "Inspector" panel beside the canvas shows its place and paint;
type 100 into "X" and Start moves, as one "Edit X" entry. Press R and a bar under the canvas shows the box tool's
options, "Label" and "Stroke width". Draw a box and a "Draw box" panel appears over the canvas's corner, holding the
values it was drawn with; change "Label" there and the box is drawn again with the new text, still one entry in the
history.

```weasel-embed
chapter: 21
width: 832
height: 628
```

Four surfaces, each a schema and a place its values live:

| Surface | Schema | Values |
|---|---|---|
| Preferences dialog | `STOAT_PREFS`, in `prefs.ts` | The preferences store |
| Inspector | `BOX_PROPERTIES`, in `properties.ts` | The selected nodes |
| Options bar | `BOX_OPTIONS`, in `tools.ts` | The tools' option values |
| "Draw box" panel | `BOX_OPTIONS` again | The last run of `insert` |

Each is one component of the UI kit: the dialog and the options bar from `@weasel-js/ui`, the inspector and the
"Draw box" panel from `@weasel-js/ui-canvas`, whose components read a scene or an action. None binds a control by
hand, so Chapter 20's `PrefsBar.tsx` is gone.

## Sources

A **params surface** is any component that draws a prefs schema as controls and writes the edits somewhere. Every
surface maps a leaf's kind to a control the same way, so a leaf looks and behaves alike wherever it is mounted.
What differs is where the values are. A surface reads and writes them through a **source**, a `PrefsSource`, which
answers a handful of questions about one schema: `valueAt(path)` reads a leaf, `write(path, value)` writes one,
`stateAt(path)` says whether a condition hides or disables it, and `reset(paths)` puts leaves back. A store, a
plain record, and a selection each make one:

| Factory | Over | A leaf holding nothing reads |
|---|---|---|
| `createValuesSource(schema, get, set)` | One tree of values, such as a store's | Its default |
| `createRecordSource(leaves, values, onChange)` | Values keyed by dotted path, for one bar or control | Nothing |
| `createSelectionSource(input)` | Several targets, each with its own value | Unset |

Stoat never builds one; each surface builds its own from its props.

A source matters most for a selection, which has several **targets**, one per selected node. Where they differ,
`valueAt` answers `MIXED` and the field draws itself mixed. A write lands in every target as one undo step, and a
number field also takes `+=` or `-=`, moving each target from its own value. Where the targets agree on holding
nothing, the field is **unset** and draws empty rather than the leaf's default, which the next edit would otherwise
write everywhere. [Stores](reference/12-settings/02-stores.md#sources) has every member and factory.

## App preferences

`PrefsForm` draws a whole schema from a tree of values and reports each edit by its leaf's path. `PrefsDialog` is
the same form inside a dialog, titled with the schema root's name, so Stoat's root group now has one, "Preferences".
Edits apply as they are made; there is no OK or Cancel, and saving is the owner's job.

A store already has everything the form needs: `usePrefsState(store).form` is the schema, the values, the change
handler, and the reset and auto handlers, under the form's own prop names. Opening the dialog is a command like
Stoat's others, `stoat.preferences`, which the File menu's row and the toolbar's gear both name:

```tsx
--8<-- "stoat/src/steps/21-surfaces/Preferences.tsx"
```

The form lays out the schema's groups by `layout`:

| `layout` | Draws |
|---|---|
| `'columns'` (default) | Each top-level group in a column of its own, wrapping sideways past two. |
| `'rail'` | A list of pages beside one page at a time, each top-level group a page. |
| `'list'` | Every group down one column, nested groups as boxes inside it. |

Stoat's few short groups fit one column; pages' worth of settings want `'rail'`. A group's `as` says more:
`'page'` gives a group nested in a page its own rail entry, a run of `'tab'` groups shares one place with a tab each,
and `'panel'` draws a group as a titled box. `filterable` adds a search field that narrows the form to the leaves
whose name, description, path, or `tags` match, which is what Chapter 20's tags are for.

The form reads the schema's conditions too: untick "Snap" and "To other boxes" goes gray, with no `prefStatusAt` call
of Stoat's own. And every leaf is there, whether or not Stoat ever drew a control for it. Type a "Width" under
"Panels" and the panels beside the canvas take it, as they do from a drag of their seam, since both write the one
leaf.

## Node properties

The dialog edits settings. The inspector draws a schema over the selected nodes. Its schema is a **property schema**:
a section whose keys are whole paths into a node, `pose.x` or `data.stroke.width`. It is built of Chapter 20's
sections, not groups, because a section's own key adds nothing to the paths under it:

```ts
--8<-- "stoat/src/steps/21-surfaces/properties.ts"
```

A node's **kind** picks its schema. A routing entry names the kind a node belongs to by testing its data, and a
properties entry gives that kind a schema. Both travel in a preset, beside the painters for the same nodes:

```ts
--8<-- "stoat/src/steps/21-surfaces/preset.ts:routing"
```

`SelectionPanel` from `@weasel-js/ui-canvas` is the inspector. It takes the scene, the selection, and the canvas's
presets, from which it reads the routing and property entries:

```tsx
--8<-- "stoat/src/steps/21-surfaces/Stoat.tsx:sidebar-panel"
```

Select Start and the panel draws its kind's schema, headed "Box". Select a group and it draws the schema the kit
registers for groups. Select two boxes and every field shows what they share or reads mixed; two kinds together show
only the leaves both schemas declare alike. The fill's `showIf` reads the node itself: Done's gradient has no `color`,
so its "Fill" row is hidden while the stroke's still shows.

**A committed edit is one batch.** It writes every selected node in one `scene.batch`, labeled "Edit" and the leaf's
name, so typing 100 into "X" is one "Edit X" entry that Undo reverses. A path under `pose` is written with
`scene.setPose`, and a path under `data` with `scene.update`.

**One drag is one undo step.** The "Stroke width" slider writes as it moves, so the box repaints under the drag,
but as **drafts**, kept out of the history. Letting go puts back what the drafts wrote over and writes the final width
in one batch, recorded from the width before the drag. That is the result Chapter 7 got for "Start's color" with an
override. [Components bound to a scene](reference/11-app-chrome/07-components-bound-to-a-scene.md#selectionpanel)
has the panel's props and the rules for what each path writes.

## Tool options

Chapter 16 said that a tool's **options** are the settings someone changes while using it. They are declared on the
tool as a prefs group whose leaves are params of the actions it binds:

```ts
--8<-- "stoat/src/steps/21-surfaces/tools.ts"
```

`options.actionId` names the action, here `insert`, and each leaf of `options.prefs` is the param of the same key.
While the box tool is the live tool, the canvas lays its options under the params its binding passes, so a drag
with the box tool runs `insert` with `{ kind: 'box', label, strokeWidth }`. The tool's binding names none of them.

The binding's own params can be a function, read as the drag ends. `boxTool(colors)` passes the "New boxes"
preferences that way, as the insert's `fill` and `stroke`. In Chapter 20 the insert dep looked the colors up as it
committed; now they are part of what the draw recorded, which matters once a draw can be rerun, below.

The values are kept outside the tool, in a `ToolOptionValues`, one record per tool. Stoat keeps them in memory with
`createToolOptionValues()`, passes the one store to both canvases as `toolOptionValues`, and hands it to the bar:

```tsx
--8<-- "stoat/src/steps/21-surfaces/Stoat.tsx:active-tool-options-bar"
```

`ActiveToolOptionsBar` follows the active tool, labeled with the tool's name, and draws nothing for a tool without
options. The options last as long as the page. A host that keeps them across reloads uses
`prefsToolOptionValues(store, base)` instead, with `toolOptionsPrefs(tools)` mounted in its schema to give each tool's
options a group there.

At the other end, the insert dep reads the values from what `insert` hands it. A kind the kit does not know carries
every param through to `extras`, and the kit gathers the style params, `strokeWidth` among them, under `extras.style`:

```tsx
--8<-- "stoat/src/steps/21-surfaces/BoxInsert.tsx:insert-params"
```

**Options can be shared between tools.** `options.share` maps an option to a shared key, which every tool naming it
reads and writes. The standard case is a **brush size**: `shareBrushSize` from `@weasel-js/brush` maps a brush's size
to the key `brushSizePx`, so resizing one brush resizes them all, each holding the value to its own bounds. A tool
whose options name a `size` also gets `[` and `]` to step it. Stoat has one tool with options and shares nothing.
[Brushes and tool options](reference/06-editing/15-brushes-and-tool-options.md) has the rules.

## Action params

A tool is not the only thing with params to fill in. Any action can declare `params`: a prefs group, one leaf per
param, with its label, range, and default, which a surface draws as a form for one run. An action can also declare
`settings`, a form whose every change runs the action: `ActionSettingsPopover` opens it under the action's button, and
the command palette opens it in a dialog. Stoat declares no settings.

A params form is most useful after the run, when its effect can be seen. The **last operation** is the latest run of
an action that has a params form and committed exactly one history entry. `LastOperationPanel` draws it, titled with
the form's name, at the values the run used:

```tsx
--8<-- "stoat/src/steps/21-surfaces/Stoat.tsx:last-operation-panel"
```

The panel sets no position of its own, so Stoat gives it one, in a dock along the canvas's bottom edge with the
keymap's keys.

`insert` itself has a form only for shapes with params of their own, such as a polygon's sides. A tool's options
count too: while a tool is live, its options are added to the form of each action they are params of. So drawing with
the box tool makes the draw the last operation, and the panel is titled "Draw box", the name of `BOX_OPTIONS`.

**A change reruns the action in place.** Type a new "Label" and leave the field: the panel undoes the draw, puts the
selection back as it was before the draw, and runs `insert` again with the new label, so the history still holds one
"Draw box" entry. The new value is also written back to the box tool's options, so the bar shows it and the next box
takes it.

A drag reruns from what it recorded: the points and modifiers of the original gesture, never the pointer as it is now,
and the params its binding passed then. So a box keeps the colors it was drawn in, even if "New boxes" has changed in
the preferences since.

The panel empties when anything else reaches the history, when its close button is pressed, and, for a run a gesture
made, when the active tool changes. An action whose run cannot be recomputed from what it recorded leaves the panel
empty. [The last operation](reference/06-editing/16-the-last-operation.md) has the conditions and the rerun's steps.

## Menus and bars

A form is not the only shape a schema takes. Two values of a group's `as` turn a group into chrome rather than a block
of rows:

| Group | In a form | On a bar | In a menu |
|---|---|---|---|
| `as: 'bar'` | Its leaves on one framed line | A run set off by dividers | |
| `as: 'menu'` | A titled box | A button opening a menu | A submenu |

`PrefsBar` draws a schema as a bar, a cell per leaf. A leaf of the kind `action` draws as the button of the action it
names, and one of the kind `actions` as a button for every action in a group: `ActionBar` is a bar over one such
leaf. A menu built this way holds no code, only rows naming actions and leaves, read again each time it opens. Stoat's
menu bar has been one since Chapter 9, and Chapter 28 covers menus.

## Kit settings

Some settings belong to no app's schema but to every component: how long a double click may take, how far a press
travels before it is a drag, how big a handle is to grab, how long a typed field waits before it writes. These are
**kit settings**. A component reads one by path, `useKitSetting('gestures.dragPx') ?? DRAG_THRESHOLD_PX`, falling
back to its own constant where nothing sets it, and `<KitSettingsProvider value={...}>` sets values for everything
inside it.

Each package declares its **area** of them as a prefs schema, such as core's `coreKitSettingsSchema` and ui's
`uiKitSettingsSchema`, so an app can mount them in its preferences and keep them in a store, which
`KitSettingsFromPrefs` turns into the provider. Stoat sets none, so every component uses its constant.
[Kit settings](reference/12-settings/03-kit-settings.md) lists every area and leaf.

## A feature's settings

A feature with settings of its own exports them as a group, for an app to mount in its schema at any key. Stoat
mounts the rulers' group from `@weasel-js/guides`, `rulersSchema`:

```ts
--8<-- "stoat/src/steps/21-surfaces/prefs.ts:rulers"
```

It holds one leaf, `visible`, named "Show rulers", which starts off, so Stoat now opens without rulers. The dialog
draws the leaf and the store keeps it with the rest. The feature owns what its settings mean, and the app owns where
they are kept. Stoat reads this one with `usePref(prefs, 'rulers.visible')` and puts the rulers on the canvas only
while it is on:

```tsx
--8<-- "stoat/src/steps/21-surfaces/Stoat.tsx:main-features"
```

Turning them off hides only the strips. The guides are in a preset of their own, so they are still drawn and still
snapped to.

`pageGridSchema` from `@weasel-js/editor` does the same for a page grid. A condition in a schema like these reads
`from: 'group'`, relative to wherever the group is mounted, so it holds at any key.

## The edit protocol

Every surface in this chapter has had to decide when an edit is worth writing, because a slider drag is many values
and one edit. They decide from the same three callbacks, which Chapter 7's slider introduced and every kit control
that edits a value continuously has:

| Callback | Means | Fires |
|---|---|---|
| `onInput(next)` | A value to preview | Any number of times while the edit runs |
| `onChange(next)` | The edit is finished | Once, with the final value; never for a canceled edit, nor one that changed nothing |
| `onCancel()` | The edit was abandoned | Once, after the preview is put back |

A surface decides what each one writes. The inspector writes `onInput` as drafts and `onChange` as one batch, which
is how a drag becomes one step. A typed field's edit ends on blur, on Enter, or when typing pauses, and Escape cancels
it. Each kind of surface also decides which controls write only the value an edit settles on:

| Surface | Drawn by | A typed field writes | A slider writes |
|---|---|---|---|
| Form | `PrefsForm`, `PrefsDialog`, `LastOperationPanel` | When the edit ends | When the edit ends |
| Panel | `SelectionPanel`, `PrefsBar`, `ActiveToolOptionsBar` | When the edit ends | As it moves |
| Lab | labkit's `ControlPanel` | As typed, after a pause | As it moves |

So "Stroke width" in the options bar changes the box tool's option as it slides, while the same leaf in the "Draw box"
panel reruns the draw once, when it is let go. Kit settings under `params` change the policy for each kind of surface.
[One schema, every surface](reference/12-settings/04-one-schema-every-surface.md#when-a-surface-writes) has the whole
table.

## Editing a schema itself

A schema is data, so it can be edited like any document. `PrefSchemaEditor`, from `@weasel-js/prefs-editor`, shows
a schema as a tree beside a form for the selected node's fields and a live preview of what the schema draws, and
reports each edit through `onChange`. It suits an app whose users define settings of their own; Stoat's users do not.
[Editing a schema](reference/12-settings/05-editing-a-schema.md) covers it.

## Testing the step

```tsx
--8<-- "stoat/src/steps/21-surfaces/Stoat.browser.test.tsx"
```

An edit typed in the inspector moves Start and is one "Edit X" entry. The box tool's options reach the box it draws,
and changing one in the "Draw box" panel redraws the box as one entry and writes the change back to the options bar.
The dialog draws the schema's conditions, writes the store's records, and puts the rulers on the canvas.
