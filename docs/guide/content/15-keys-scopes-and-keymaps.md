# 15. Keys, scopes, and keymaps

Chapters 13 and 14 bound clicks and drags. Stoat has answered keys since Chapter 9, when Delete began to delete and
Cmd+Z to undo, and this chapter says how. A key is one more gesture, bound to an action like a click. What sets it
apart is that it lands nowhere: a click falls on a canvas, and a key has to be given to one.

So this step adds a second canvas. The overview, at the top of the sidebar, shows the same scene, and keys go to
whichever canvas was pressed last. Stoat's own Add box gets a key, B, and every action's button names its key in its
tooltip. The main canvas also gains an Arrange keymap: press A, and for the next key L, R, T, and B align the
selection's left, right, top, or bottom edges, with a hint in the corner of the canvas listing them while it is open.

```weasel-embed
chapter: 15
width: 832
height: 740
```

The keymap is `arrange.ts`, new in this step:

```ts
--8<-- "stoat/src/steps/15-keys/arrange.ts"
```

`ActionButton.tsx` reads each action's key, and `Stoat.tsx` adds the rest.

## Keys are bindings

weasel has no separate shortcut system. A key reaches an action through a binding, and the same dispatcher matches,
ranks, and walks it. Its spec is one of two kinds:

| Spec | Fires | For |
|---|---|---|
| `{ kind: 'key', key }` | On keydown, and again as the key repeats. | A command: delete, group, add a box. |
| `{ kind: 'keyHeld', key }` | When the key goes down, releasing when it comes up. | Something that lasts as long as the key is held, such as Space for the hand tool. |

A spec's `key` names one key or several, matched against `KeyboardEvent.key` without regard to case. Chapter 12's
rule for modifiers holds: a spec with no `mods` matches only an unmodified key, so Shift+B is not B. A spec may also
name the physical key in `code`, so a binding holds on that key whatever a keyboard layout makes it type.

Two helpers write a spec from a string: `key('Mod+Shift+K')` a `key` spec, with `Mod` for Cmd on a Mac and Ctrl
elsewhere, and `held('Space')` a `keyHeld` one.

Stoat's Add box takes B in its `defaultBinding`, as Chapter 13's select action took a click:

```tsx
--8<-- "stoat/src/steps/15-keys/Stoat.tsx:add-box-action"
```

The `phase` says when in a gesture the key is live. `BETWEEN_GESTURES` holds a binding off while any gesture is in
flight. The kit's keys that edit the document carry it, so a key pressed mid-drag cannot change what the drag is
moving: press Delete in the middle of a drag and nothing is deleted. Escape still cancels the drag, as Chapter 14
said, because the drag's own pointer session takes it first.

When a binding handles a key, the dispatcher prevents the browser's default, so Cmd+G groups rather than finding
the next match on the page. Some chords never reach a page at all, because the browser or the desktop takes them
first: Cmd+W closes the tab, and Cmd+1 picks one. A binding on such a chord never fires for some users.
`BROWSER_RESERVED_CHORDS`, from `@weasel-js/routing`, lists the ones a major browser or desktop keeps, and
`browserReservedChord(spec)` says whether a spec of yours lands on one. The kit's own defaults avoid them all.

## Who gets a key

Pointer input has an obvious owner: the canvas under the pointer. A key has none. Every dispatcher listens for keys
on `window`, so with two canvases on a page each would hear every key. weasel settles it per page: **the keys go
to the canvas last pressed or scrolled in**, and to no canvas before the first press. When that canvas unmounts, the
keys go back to the one used before it.

Starting with no canvas holding the keys protects a page that has a canvas in a side panel: that canvas should not
take Space, the arrows, and Backspace from the rest of the page until someone presses in it. Stoat is the other
case. Its canvas is the page, and a box selected in the list should be deletable with Delete before anyone has
clicked the canvas. `<SceneCanvas claimKeys>` says so: the canvas takes the keys on mount, as a press would. Stoat's
main canvas sets it and the overview does not.

Even the canvas holding the keys leaves some of them alone:

| Where focus is | What happens to a key |
|---|---|
| In a text field | It is typing. Only a binding with the option `inFields` hears it, and then only a chord with Ctrl or Cmd, or a function key: Cmd+S, never B. |
| On a control that owns the key | The control keeps it: a select's arrows, a radio group's. Stoat's Grid select keeps the arrows while it has focus. |
| Behind an open modal dialog | No canvas behind the dialog hears it. A canvas inside the dialog keeps its keys. |

One binding option turns the rule around. A key binding with `over: true` is live while the pointer is over its
canvas, whichever canvas holds the keys, and only then: a key that means "here", such as a magnifier's peek.
[Who gets a key](reference/05-input/09-keys.md#who-gets-a-key) has the full order.

## Input scopes

Giving a key to one canvas settles who hears it. What it runs there depends on what that canvas has registered, and
each canvas keeps that to itself, in an **input scope**: an actions registry, a dep registry, and an active tool of
its own. `<SceneCanvas>` mounts one around itself. Its presets' actions and what its `actions` prop adds live there,
so one canvas never answers for another. Scopes hang on a tree with two other kinds of tier above them:

| Tier | Made by | Holds |
|---|---|---|
| Root | `<WeaselProvider>`, or the `ActionsProvider` and dep and tool providers it mounts | What is app-wide: Stoat's Add box and Paint, which it registers with `useAction` above both canvases. |
| Yoke | `useYoke()`, joined with `<SceneCanvas yoke>` | What canvases share on purpose: the active tool, the gesture in flight, and actions registered for all of them. |
| Scope | Every `<SceneCanvas>` | What is the canvas's own: its view, its pointer, its presets' actions, and its keymaps. |

A lookup made from a scope answers from that scope, then its yoke, then the root, and never from another scope. A
lookup made from the root, such as Stoat's buttons asking for an action, answers from the **active scope**: the
one last pressed, scrolled, or given the keys. So Delete on the toolbar deletes through whichever canvas was
used last, and Chapter 13's dispatch log shows that canvas's records, which a `<WatchTrace />` inside each canvas
collects.

```mermaid
flowchart TB
  root["Root: WeaselProvider<br/>stoat.addBox, stoat.paint, the toolbar"]
  main["Main canvas's scope<br/>delete, align, keymap.arrange, ..."]
  overview["Overview's scope<br/>delete, align, ..."]
  root --> main
  root --> overview
  main -. "a lookup walks out" .-> root
  overview -. "a lookup walks out" .-> root
```

Both canvases resolve B through the root, so B adds a box from either. Only the main canvas has the Arrange keymap,
so A does nothing after a press in the overview.

The overview is a second `<SceneCanvas>`, handed the same scene, selection, presets, and bindings:

```tsx
--8<-- "stoat/src/steps/15-keys/Stoat.tsx:sidebar-panel"
```

That is all it takes to share the document. The two canvases show the same boxes, Cmd+Z steps the scene's one
history from either, and a box selected in one is selected in the other. None of that comes from the scopes: a scope
keeps input apart, and state is shared by handing both canvases the same thing.

A **yoke** is for input that should be shared. `const yoke = useYoke()` makes one, and each canvas joins with
`<SceneCanvas yoke={yoke}>`; anything else that should reach it, such as a toolbar, goes inside `<Yoke value={yoke}>`.
Joined canvases have one active tool between them, and changing it cancels every gesture any of them has in flight.
Stoat has no tools yet, so its canvases join no yoke; Chapter 16 brings tools. History stays the scene's: canvases
on a yoke share a history only when they show one scene. [Input scopes](reference/05-input/10-input-scopes.md)
lists every tier's providers and how each registry looks things up.

## Keymaps

Single keys run out. An editor with many commands either buries them under chords nobody remembers or spends the
plain letters, and a letter spent on one command is gone for every other. A **keymap** gets the letters back: it is
a set of bindings that are live only while it is open, and a **leader** is the key that opens it. While Arrange is
open, B aligns bottoms; while it is closed, B adds a box. A shortcut through a keymap is written with the keymap's
name first: `Arrange ▸ L`.

`createKeymapContribution(def)` builds a keymap from one definition: its `id`, its `label`, the `leader` spec, and
its `bindings`, each naming an action by id. It returns two **contributions**, entries for the canvas's `ambient`
prop (Chapter 17 covers them). One holds the keymap's bindings. The other registers the leader as an action of its
own, `keymap.arrange`, on the hotkey tier, so it outranks what a tool binds to the same key and opens even
mid-gesture. The main canvas takes both, and the kit's `align` preset, now in `FEATURES`, registers the actions they
name:

```tsx
--8<-- "stoat/src/steps/15-keys/Stoat.tsx:scene-canvas"
```

A leader can be **tapped** or **held**. Tap A and Arrange opens for the next input: L aligns left and the keymap
closes. Hold A and it stays open until A comes up, so L then T aligns left and then top. A leader opened from code,
`registry.trigger('keymap.arrange', { hold: true })`, holds it open until Escape. Escape always closes the innermost
keymap, so a keymap may not bind it.

A keymap may bind another keymap's leader. The open ones form a **stack**, one per canvas, and only the innermost
is live.

While a keymap is open, an input is tried against its bindings first. A bare modifier, a Ctrl or Cmd chord, or Tab
that it does not bind passes it by, so copy, paste, and focus keep working. Any other key it does not bind gets one
of two answers:

| Answer | The key |
|---|---|
| `'modal'`, the default | Is swallowed, and the keymap stays open. Press A then X in Stoat and Arrange is still open. |
| `'cascade'` | Closes the tapped keymaps and routes on as if none were open. |

A keymap's own `unbound` field picks one; without it, the kit setting `gestures.keymapUnbound` does.
[Routing while one is open](reference/05-input/11-keymaps.md#routing-while-one-is-open) has every kind of input.

The user needs to see what an open keymap offers. `useOpenKeymap()` returns the innermost one open on the canvas in
scope, described as rows of a key and what it does, Escape first, or `null` while none is open. The UI kit's
`KeymapHint` draws those rows. Stoat renders it as the main canvas's child, in the listing above, so it reads that
canvas's stack. It stays mounted while no keymap is open, as an empty live region, so a screen reader announces the
keys when they appear. [Keymaps](reference/05-input/11-keymaps.md) also covers describing a keymap for a menu and
capturing a key for a binding editor.

## Showing shortcuts

A shortcut written into a button's label by hand goes stale the first time a binding changes. weasel reads
shortcuts back from the bindings instead. `actionShortcuts(action, params, kind)` returns each key an action
answers to as a chip, the plain data a menu row draws. `formatShortcut(chip)`, from `@weasel-js/gestures`, writes
one as text for the platform: `⌘⇧D` on a Mac, `Ctrl+Shift+D` elsewhere. Stoat's `ActionButton` hands the first
key's text to the kit's button as its `shortcut`, and the tooltip reads the action's name and then the key:

```tsx
--8<-- "stoat/src/steps/15-keys/ActionButton.tsx:shortcut"
```

With `params`, only the bindings that pass those values count, so the "Nudge right 10" button names Shift+Right,
not Right. While the action refuses, the tooltip gives Chapter 9's reason in place of the key.

For a whole sheet of shortcuts, `describeShortcuts(actions, options)` groups every key in a registry by tool and by
action group, and `toolShortcutsOf` answers for tools alone; Chapter 28 draws it as a shortcut sheet, beside menus
and a command palette that show the same keys. [Showing shortcuts](reference/05-input/09-keys.md#showing-shortcuts)
lists every reader.

## Testing the step

```tsx
--8<-- "stoat/src/steps/15-keys/Stoat.browser.test.tsx"
```

The tests send key events to `window`, where every dispatcher listens. B adds a box before anything is pressed,
because the main canvas claims the keys, and the tooltips of Add box and Undo name keys read from their bindings.
With two boxes selected, tapping A opens Arrange, and L aligns them as one "Align" entry; an alignment asked for in the
middle of a move writes nothing. After a press in the overview, A and L do nothing and B still adds a box.
