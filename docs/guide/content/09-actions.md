# 9. Actions

Every button in Stoat so far calls a function of its own and works out for itself whether it should be
disabled. This chapter moves every command onto an action. "Delete", "Duplicate", "Group", "Ungroup", and
"Nudge right 10" run the kit's own actions on the selection; "Undo" and "Redo" run the kit's history actions;
and "Add box", "Recolor", the zoom commands, and the two that move the group become actions Stoat declares
itself. With every command an action, the rows of labeled buttons go. A menu bar lists all of them, and one
toolbar draws the ones reached for most as glyphs. Each row and each button reads its label and whether it can
run from the action it names, and hovering a disabled button shows why it is disabled:

```weasel-embed
chapter: 9
width: 832
height: 560
```

The menu bar and the toolbar, in `Stoat.tsx`:

```tsx
--8<-- "stoat/src/steps/09-actions/Stoat.tsx:menu-bar"
```

`ActionButton` is a component of its own, shown under "Triggering" below. Chapter 8's `groups.ts` is gone: the
kit's `group` and `ungroup` actions replace it, as that chapter promised. The rest is Chapter 8's app.

## Intent, apart from input

A user who deletes a box might press Delete, press Backspace, click a toolbar button, pick a menu row, or type
"delete" into a command palette. Those are five inputs and one intent. If each one called its own function,
each would also need its own copy of the rules about when deleting is allowed, and the copies would drift.

weasel keeps three words apart for this:

| Word | What it names | Taught in |
|---|---|---|
| **Gesture** | The form input arrives in: a click, a drag, a keystroke, a wheel turn. | Chapter 12 |
| **Action** | What the user means to do: delete, group, nudge, zoom. | This chapter |
| **Interaction** | A gesture bound to an action, so that input runs it. | Chapter 13 |

An **action** is declared once, as data, and every way of reaching it runs the same code through the same
checks. This chapter reaches actions from buttons. The canvas reaches the same actions from keys: with the
canvas focused, Delete and Backspace delete the selection and Mod+G groups it, where "Mod" is Cmd on Apple
platforms and Ctrl elsewhere.

## A descriptor

An action is an `Action`: a plain object, not a hook and not a handler on an element. The fields Stoat meets are
these:

| Field | What it holds |
|---|---|
| `id` | The name everything else reaches the action by: `'delete'`, `'group'`, `'stoat.addBox'`. |
| `label` | What a button or menu row shows. |
| `requires` | The names of the live state the action reads, such as `'scene'` and `'operands'`, handed to it on each run as its **deps**. Chapter 10 covers deps. |
| `eligible` | A rule about where the action may run at all, such as "while the current mode lets the user edit the page". Omitted, it may run anywhere. |
| `enabled` | A function answering whether it can run right now: `true`, or the reason it cannot. |
| `invoker` | How it runs. |

The invoker comes in two timings. An **immediate** invoker, `{ timing: 'immediate', run(deps, params) }`, runs
once, to completion: every action in this chapter is immediate. An **ongoing** invoker starts a phase that lasts
as long as a drag, and Chapter 14 covers it.

An action has more presentation fields than Stoat uses (an icon, a description, a group to sit in on a toolbar,
tags a palette finds it by), and none of them is read when it runs. [Actions](reference/05-input/03-actions.md)
lists them all.

## Registering

An action runs once it is in an **actions registry**, which holds the actions a part of the app can reach, keyed
by id. `<ActionsProvider>` mounts one for the components under it, and `useActionsRegistry()` returns the one in
scope, or `null` when there is none.

`<SceneCanvas>` mounts its providers only when it finds none above it, so until now Stoat's canvas kept its
actions to itself, out of reach of the buttons beside it. Stoat now mounts `<WeaselProvider>` above everything,
which mounts the registry and the kit's other shared providers once for the whole app. The canvas finds that
registry and registers its actions in a scope of its own beneath it. The icon registry is one of those shared
providers, so `kitIcons` moves to the provider's `icons` and Chapter 5's `IconRegistryProvider` goes:

```tsx
--8<-- "stoat/src/steps/09-actions/Stoat.tsx:stoat"
```

An app's own action is written with `defineAction(action)`, which returns its argument with the members that read
params typed by the action's id. `useAction(action)` registers it for the lifetime of the component that calls
it. It registers again whenever the object changes identity, so the descriptor is memoized:

```tsx
--8<-- "stoat/src/steps/09-actions/Stoat.tsx:add-box-action"
```

"Add box" closes over the scene rather than asking for it in `requires`, since Stoat holds its scene directly.
Its `enabled` answers a sentence when the row is full: any string `enabled` returns is shown as is. Its `icon`
names a glyph, which is what the toolbar draws for it; Chapter 16 covers how a glyph is named.

Stoat's other commands are declared the same way, in `commands.ts`. They are registered together, by calling the
registry's `register(action)` for each, which is what `useAction` does for one:

```ts
--8<-- "stoat/src/steps/09-actions/commands.ts"
```

The zoom commands go through `zoomWithin` (`03-view/zoomWithin.ts`), which leaves a view alone when it already
stands at or past the limit in the direction asked: a canvas narrower than this one can fit the page below 25%,
and clamping from there would make Zoom out enlarge it. "Move group" is disabled, with a reason, before a move would
take the group past the pan limit, by Chapter 5's `canMoveDown`.

**Registrants stack per id.** Registering an id already held in the same scope covers the earlier action, and the
newest one is live; releasing it uncovers the one beneath. So a component can stand in for an action while it is
mounted, and the original comes back when it unmounts.

## Triggering

`registry.trigger(id, params)` runs an immediate action by id. It resolves the live action for the id, builds the
deps the action names, asks the `eligible` rule and then `enabled`, and runs the invoker only when both agree. A
key binding that reaches the action goes through the same gates, so a button, a menu row, a palette entry, and a
key all run an action one way. `trigger` returns `false` when nothing ran: an unknown id, a gate that refused, or
an invoker that threw, which it logs.

A button needs more than `trigger`: a label to show and whether to draw itself disabled. Both come from the
registry. `registry.list()` answers every action that can be reached from the registry, and
`registry.subscribe(listener)` reports each time that list changes, which is the pair React's
`useSyncExternalStore` takes. `actionScopeOf(registry)`, from `@weasel-js/routing/react`, answers the scope
`trigger` would run an action in, with its deps there (`depsOf`) and whether its `eligible` rule holds
(`eligibleNow`). `checkEnabled(action, deps, at, params)` asks `enabled` and answers `{ enabled, reason }`:

```tsx
--8<-- "stoat/src/steps/09-actions/ActionButton.tsx"
```

The button it draws is the kit's own `ActionButton`, which knows nothing of the registry: it takes a label, a
glyph, and a press. On a bar it draws the glyph and puts the label in a tooltip, and an action with no glyph is
drawn as its label. Given a `disabledReason`, a disabled one stays focusable and hoverable, so its tooltip can
say why, and it ignores presses; with none it is disabled outright, as it is for the moment before the canvas
registers its actions.

The menu bar is the kit's `MenuBar`, and it needs no component of Stoat's own. It draws a schema of rows, in
`menus.ts`, where a row names an action by its id, or every action in one of the kit's action groups:

```ts
--8<-- "stoat/src/steps/09-actions/menus.ts"
```

A row shows the action's label, its glyph, and the key bound to it, and is dimmed while `enabled` refuses, all
read from the registry as `ActionButton` reads them. Chapter 20 covers the schema these rows are written in, and
Chapter 28 menus.

The registry runs an action in its **active scope**. With one canvas and no scope activated, that is the
canvas's scope, so the buttons reach both the canvas's actions and "Add box", which Stoat registered at the root above it.
Chapter 15 covers scopes, and what changes when an app has two canvases.

An action's deps are read fresh on every call, and nothing tells a button when they change. `ActionButton` asks
`enabled` again on each render instead, and Stoat renders again after every change to the scene or the selection,
which are what these actions read. Chapter 30's UI kit has a hook, `useActionStates`, that watches an action's deps
for a button.

The button passes `dynamicActionId(id)` to `trigger` rather than `id`. `trigger` checks a known id's params
against its type, and an id that arrives as a prop is not known until the app runs, so `dynamicActionId` marks it
as one that takes any params, unchecked.

## Params

An action's **params** are its inputs for one run, the way a function has arguments. A key binding carries its
own: the kit's `nudge.right` is bound to the Right arrow with `{ magnitude: 'small' }`, which moves the selection
one world unit, and to Shift+Right with `{ magnitude: 'big' }`, which moves it ten. One action, two bindings,
two sets of params. "Nudge right 10" passes the big one through `trigger`:

```tsx
--8<-- "stoat/src/steps/09-actions/Stoat.tsx:action-button"
```

A run with no params gets the action's defaults, so a palette entry that passes none still does something
sensible. The types come from `ActionParamSchema`, an interface each package merges its actions' params into:
the kit declares `'nudge.right': { magnitude: 'small' | 'big' }`, so `trigger('nudge.right', ...)` is checked
against it.

An action can also describe its params as a form, which the kit draws so the user can adjust the last run after
the fact: "Duplicate" has one, with the copies' horizontal and vertical offsets. Chapter 21 draws it.

## Refusing

An action can refuse in two places, and each says why. `eligible` refuses where the action does not apply at all,
and Chapter 29's modes are where that matters. `enabled` refuses for now: it returns `true`, or a reason. The
kit's reasons are the values of `ActionDisabledReason`:

| Reason | When |
|---|---|
| `'selection-required'` | The action acts on a selection, and nothing is selected. |
| `'not-applicable'` | Something is selected, but the action has nothing to do with it: ungrouping a box, undoing with no history. |
| `'locked'` | A node it would move or remove is locked. |
| `'scene-empty'` | There is nothing in the scene to act on. |

Any other string is display text, as "Add box" uses it. Since `enabled` is asked on every render of every
button, and on every key that might reach the action, it has to be pure and fast, and it must not throw.

When a keystroke reaches an action that refuses, the keyboard reports a **refusal**, the action and its reason,
to whoever listens through `subscribeRefusals`; the UI kit's toasts listen, in Chapter 30. A refused key passes on
to whatever else it could reach first, and is reported only if nothing takes it.

A refusal happens before an action runs. Something can also go wrong while it runs, after `enabled` said yes. An
action that requires the `notices` dep reports that to the user as a **notice**, a warning with a title. An app
publishes the dep with `useNotices`, and Stoat does not yet.

## The kit's actions

A canvas registers the actions its presets name and no others. Stoat turns on four more presets, from
`@weasel-js/editing/presets`, beside Chapter 8's `outline`:

```tsx
--8<-- "stoat/src/steps/09-actions/Stoat.tsx:features"
```

`delete` is a reserved word in JavaScript, so its preset is imported under another name. What each brings:

| Preset | Action ids | Default keys |
|---|---|---|
| `delete` | `delete` | Delete, Backspace |
| `duplicate` | `duplicate`, `transformAgain` | Mod+Shift+D; Mod+D |
| `group` | `group`, `ungroup` | Mod+G; Mod+Shift+G |
| `nudge` | `nudge.up`, `nudge.down`, `nudge.left`, `nudge.right` | The arrows; with Shift, a big step |

[Actions](reference/05-input/03-actions.md#standard-actions) has the whole table of the kit's actions and the
presets that bring them. Chapter 17 covers presets, and Chapter 22 the rest of the editing ones.

**Undo and redo are actions too.** `undo` and `redo` are immediate actions that require the `history` dep and
answer `'not-applicable'` when there is no step to take. Every canvas registers them, whatever its presets, on
Mod+Z and Mod+Shift+Z. Stoat's "Undo" and "Redo" now trigger them, where Chapter 7's called `scene.undo()`.

The kit's editing actions act on their **operands**, which Chapter 8 introduced and which default to the
selection, and they leave the operands on what they made: "Duplicate" selects the copies, "Group" the new group,
"Ungroup" the freed children, and "Delete" empties the selection. Each commits its whole change as one undo
entry, so undo puts the selection back as Chapter 8 described.

The kit's `group` does more than Chapter 8's `groups.ts` did. It groups nodes under different parents, putting the
group in their lowest common ancestor, or at the top of the tree when they share none, so "Group" works on Start
and Work together. It refuses nodes on more than one scene layer, since a group lives on one, and anything locked.
Its box covers what its members draw, a turned member's corners and strokes included. The new group's data comes
from the canvas: the action asks the `group` entry of `<SceneCanvas insertNodeFactories>` for it, handing that the
members' ids and their box, and makes the group with empty data when there is no entry. Stoat's `GROUP_FACTORIES`
answers with the opening group's role and border, so a group made with "Group" is drawn as the opening one is.
Chapter 16 has the rest of `insertNodeFactories`. Stoat now knows a group by its `kind`, which any group has,
rather than by its data. [The tree](reference/03-the-scene/03-the-tree.md#group-and-ungroup)
has the grouping rules in full.

## The example

This step is Chapter 8's app with every command moved onto an action. `<WeaselProvider>` wraps the app so the
menu bar, the toolbar, and the canvas share one registry. The canvas turns on the `delete`, `duplicate`, `group`,
and `nudge` presets. `ActionButton` draws a button for an action by id: its glyph, disabled while `enabled`
refuses, with the reason in its tooltip. "Delete" replaces Chapter 6's "Delete box", which removed the newest
added box; it removes whatever is selected. "Add box" is Stoat's own action, refusing with "The row is full" once
the row holds four boxes, and `commands.ts` declares the rest of Stoat's own. "Recolor", "Move group", and "Turn
group" are rows in the menus and have no button. Only the color slider writes to the scene itself. `groups.ts`
is deleted, `GROUP_BORDER` moves to `drawBox.ts` beside `GROUP_FACTORIES`, which the canvas takes as
`insertNodeFactories`, and `SelectionList` lists a node as a group by its `kind`.

## Testing the step

```tsx
--8<-- "stoat/src/steps/09-actions/Stoat.browser.test.tsx"
```

The tests wait for the canvas to register its actions, which happens after its first render, by polling "Delete"
until it carries its reason. A button the kit disables for a reason is marked `aria-disabled` and described by the
reason, which is what the `reason` helper reads. Each button is disabled with the kit's reason until its action can
run. Deleting Start clears its pixels, and "Undo" brings it back selected; "Duplicate" adds a copy, selected,
painted 12 units to the right and down. "Group" makes one undo entry on Work and Done, and also accepts Start and
Work, which have different parents, leaving Work painted where it was. "Nudge right 10" moves Start ten units
right, and "Add box" refuses with its own reason once the row is full. The last two pin the panels inside
the frame and as tall as the canvas. They run in a real browser because jsdom has
no WebGL, and `expect.poll` waits for the frame that paints after each change.
