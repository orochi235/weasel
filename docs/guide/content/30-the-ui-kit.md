# 30. The UI kit

Stoat's buttons, bars, lists, sliders, dialogs, and menus have been components of `@weasel-js/ui` since Chapter 3,
each brought in where a chapter first needed one. This chapter covers the kit as one thing: the systems every
component shares, the families it comes in, the pieces an app's layout is made of, and the headless functions
underneath, which the widgets drawn on a canvas run too. The step moves Stoat's shell onto the layout pieces: its
toolbars go into a dock and its panels into tabs, with the history kept in view under them. One control, the
stencil palette, is rebuilt by hand on the headless functions.

```weasel-embed
chapter: 30
width: 832
height: 720
```

Drag a toolbar by the name at its start to the foot of the app, or off its row to float it. Focus the name and
press Alt+Down for the same move from the keyboard. Choose a tab. Tab to the stencils, press the Right arrow,
type "r", and press Enter. Press B five times: the lane holds four boxes, and the fifth press raises a toast that
says so. Reload, and each thing is where you left it.

## What the kit is for

The kit is the chrome around a canvas: React components with no dependency on `@weasel-js/core`, so a page with no
canvas can use them. What makes them a canvas's chrome is what they share with it. They take every color, length, and
face from the theme's `--wzl-*` tokens, which an app also hands to what it paints on a canvas (Chapter 31). And their
input runs on the canvas's model: a control decides what a key means with the functions a canvas widget calls, and a
control with a drag of its own runs it as an action on a dispatcher.

`@weasel-js/ui` exports everything, and `@weasel-js/ui/components/<Name>`, the form Stoat uses, exports one
component's directory. A component that draws a glyph looks it up by name in the icon registry, which is why Stoat
has mounted `kitIcons` since Chapter 5. Each component has stories in the forge workshop, which Chapter 35 covers.

## Systems every component shares

| System | What it settles | Where Stoat has met it |
|---|---|---|
| Appearance props | `stance`, `grade`, `emphasis`, and `tint` are hints for how a component looks. The hue is `tint ?? grade ?? stance`, and `variant` says only how a component is drawn, never what it means. | Stoat sets none yet; Chapter 31 grades one button. A delete button that should read as dangerous takes `grade="danger"`. |
| Sizing | A control stands at its own `size`, else the size of the nearest container that sets one (`<Bar size="sm">`), else its default. The theme's density moves the pixels behind every size. | Every control is at its default. |
| Holds | `disabled` and `readOnly`, each with an optional reason. Given a reason, a control stays focusable, ignores presses, and says why in its tooltip and description. A hold on a container holds everything in it. | Chapter 9's buttons, held with their action's reason. |
| Fields | `Field` lays a label, a description, and an error around a control, which takes its accessible name from them. | Chapter 7's slider, named "Start's color". |
| The edit protocol | A control that edits continuously reports `onInput` while an edit runs, `onChange` once when it ends, and `onCancel` when it is abandoned, so one drag is one undo step. | The slider and the seam beside the sidebar. |
| Focus | A group of buttons is one tab stop, and the arrow keys rove inside it (`useRovingTabIndex`, a bar's `roving`). Lists move by row. | The tool palette, the lists, and this step's stencils. |
| Portals | A menu, a dialog, a tooltip, or a toast is drawn in a portal, by default in the nearest ancestor that carries a theme, so it resolves the tokens of the control it belongs to. `OverlayPortalProvider` names another container. | Chapter 28's menus, which the tests look for in the whole page. |

## Reasons that come from actions

Chapter 9 promised a button that watches its deps for itself. The kit's `ActionButton` component is not that: it is
one action's face, drawn in the form of where it sits, and it is told whether it is held. What watches is the hook
`useActionStates`, which every action button the kit draws from a schema is built on, an `ActionBar`'s among them.
It asks each action whether it would run, where `trigger` would run it, and asks again whenever a canvas says its
scene, selection, or history changed. Stoat's `ActionButton.tsx` stays, since it finds an action by id, reads its
label and key, and runs it. The part that asked `enabled` on every render is now the hook:

```tsx
--8<-- "stoat/src/steps/30-kit/ActionButton.tsx:action-state"
```

`reasonLabel` gives the kit's words for a reason from the closed set, so a button held for want of a selection
reads "Selection required", and passes any other text through, as it does "The lane is full". Chapter 9 also
left the refusal a key reports when it reaches only actions that refuse. The kit's `ToastRegion`, mounted once
near the root, listens through `subscribeRefusals` and raises a toast titled with the action's label and holding
its reason, in the same words. A second refused key replaces the first toast. A click on a held button raises
none: the button already says why.

## The families

| Family | Holds | First in Stoat |
|---|---|---|
| Buttons and toggles | `Button`, `ActionButton`, `CycleButton`, `Checkbox`, `Switch`, `RadioGroup`, `SegmentedBar`, `ToggleChips`, `Disclosure` | Chapter 3, `Button` |
| Text and number inputs, sliders | `Input`, `TextArea`, `NumberField`, `UnitField`, `Select`, `ComboBox`, `TokenField`, `Slider`, `ZoomControl` | Chapter 7, `Slider` |
| Lists, trees, and grids | `ItemList`, `Tree`, `LayerList`, `DataGrid`, `DetailList`, `HistoryList`, `ListEditor` | Chapter 5, `LayerList` |
| Bars and panes | `Bar`, `ToolbarDock`, `Sidebar`, `SidebarPanel`, `Tabs`, `PageTabs`, `FloatingPanel`, `ResizeHandle` | Chapter 3, `Bar` |
| Tool palettes and option bars | `ToolPalette`, `ToolRail`, `ToolGroup`, `ToolOptionsBar`, `ActiveToolOptionsBar` | Chapter 16, `ToolPalette` |
| Settings surfaces | `PrefsForm`, `PrefsDialog`, `PrefsBar`, `PropertyPanel`, `ActionBar`, `CommandPalette` | Chapter 21, `PrefsDialog` |
| Overlays | `Dialog`, `Popover`, `Tooltip`, `Callout`, `ToastRegion` | Chapter 9, a held button's tooltip |
| Menus and keys | `ContextMenuHost`, `MenuBar`, `MenuButton`, `ShortcutSheet`, `KeymapHint`, `KeyCap` | Chapter 15, `KeymapHint` |
| Color and paint editors | `ColorField`, `PaintField`, `PaintInput`, `GradientEditor`, `SwatchGrid` | Chapter 10, `ColorField` |
| Curves, data, and time | `CurveEditor`, `Timeline`, `Transport`, `Plot2D`, `Legend` | Not yet |
| Text display | `Code`, `CodeBlock`, `Badge`, `Icon`, `Spinner`, `QuantityText` | Not yet |

[The UI kit](reference/11-app-chrome/01-the-ui-kit.md) has every component by family, and each shared system's
props and rules.

## Layout

An app's shell is made of bars, docks, sidebars, tabs, floating panels, and the seams between panes. None of them
keeps anything across a reload: each reports what the person did, and the app decides where that lives. In Stoat
it is a preference, like the sidebar's width, since how a person arranges the app is no part of the document:

```ts
--8<-- "stoat/src/steps/30-kit/shell.ts:toolbar-layout"
```

The schema has no kind for a layout, so the toolbars' is a leaf of a kind of Stoat's own, written as a literal: the
store keeps such a value whole and types it by its default. `hidden` keeps both leaves here out of the
preferences dialog, and "Reset preferences" puts them back with the rest.

**A dock** holds toolbars on the edges of a workspace. The app declares the docks, and each bar lists the ones it
may sit in, so a person can only put a bar somewhere the app offers:

```tsx
--8<-- "stoat/src/steps/30-kit/toolbars.tsx:toolbar"
```

`<ToolbarDock docks bars layout onLayoutChange movable>` wraps the workspace, which for Stoat is everything
under the menu bar. With `movable`, the lead of each `Bar` becomes a handle: its name, where the bar shows one. A
drag moves the bar between rows and docks, or off them to float; Alt and an arrow key move it a slot, a row, or a
dock at a time, and Alt+Enter floats or docks it. A stored layout is a hint, reconciled with the docks and bars
on offer now; with none, every bar lands in one row of its home dock, which is where Stoat's default puts them too.
Stoat's docks take `wrap`, so a row too long for the frame carries on onto another line, each bar at its full
length. A docked bar is as long as its content, so `overflow="menu"` replaces Chapter 3's `wrap`: squeezed onto a
line of its own, a bar keeps the controls that fit and opens the rest from a button at its end. The dock redraws a bar only when it is handed a new
bar object, so Stoat builds its bars on every render:

```tsx
--8<-- "stoat/src/steps/30-kit/Stoat.tsx:toolbars"
```

The menu bar stays out of the dock. The dock moves a bar by the lead a `Bar` draws, and a `MenuBar` draws none; it
is also the one bar people look for along the top.

**Tabs** share one pane among panels. `Tabs` holds a `TabList` of `Tab`s and a `TabPanel` for each, and only the
chosen panel is mounted, so a panel keeps no state of its own between visits. Stoat's panels never did: the
selection and the tree are the scene's. The overview stays above the tabs, so its canvas stays mounted.

```tsx
--8<-- "stoat/src/steps/30-kit/Panels.tsx:sidebar-panel"
```

The history stays out of the tabs, as the sidebar's last panel. The inspector, the list, and the tree are each a
view of what is selected or what the document holds, and a person reads one at a time. The history changes on
every edit and reads the same whatever is selected, so it is the one worth keeping in view while the tabs change.
A panel can also float over the workspace in a `FloatingPanel`, which a drag moves;
[the UI kit](reference/11-app-chrome/01-the-ui-kit.md#bars-docks-sidebars-tabs-floating-panels-and-resize-handles)
has it.

**Every seam is resizable.** The `ResizeHandle` between the canvas and the sidebar has been there since
Chapter 5, clamped to a least and a greatest width, and its width has been a preference since Chapter 20. The
least is the overview's width, and `useSideFit`, in `sideFit.ts`, holds the greatest to what the frame leaves
beside the canvas. In a frame too narrow for both, the panels go under the canvas and the seam goes away.

## Lists and trees

A list holds no selection. `ItemList` is told which rows are selected and reports a press on a row with the
modifiers held, and Stoat hands that to Chapter 8's click policy, so the list, the canvas, and undo share one
selection. `LayerList` is a tree of rows that open and close, with each feature on when its handler is given:
`onVisibilityChange` and `onLockChange` since Chapter 5, and `onReorder` for a drag that moves a row, or Alt+Up
and Alt+Down from the keyboard. Stoat builds its rows by hand; `useSceneLayerList` builds them from a scene.

## Drags inside a control

A control that needs its own way of dragging does not add a pointer handler. Chapter 13's rule holds inside the
kit: `SegmentedBar` mounts a dispatcher on its row, and a drag across its segments is an action bound to a drag
there, as moving a cut between an `ItemList`'s rows is. A slider's thumb is not one of these. It follows one
pointer from press to release and reports through the edit protocol.

## Headless logic

What a control does is kept apart from how it is drawn, in a pair of packages with no React and no DOM in them.
`@weasel-js/ui-input` is what a key or a pointer means to a control, as pure functions: each returns what the key
asks for and changes nothing, and the caller moves the highlight or writes the value. `@weasel-js/ui-logic` is
what a DOM component and a canvas widget share past input: a contract that splits a control into `measure`,
shared code that answers a box from a state and a theme, and `draw`, written per target; and `FocusScope`,
keyboard focus as one interface, which `createDomFocusScope` answers for elements and a HUD for its widgets.

The stencil palette is the one control this step builds by hand, and it calls the functions the way the kit's
lists do. Its roles come from `listMode`, which says what a list is to assistive tech from what its rows can do.
`rowKey` reads one key on one row and answers a move, an activation, or a letter to search for, given `KEYS`, the
keys these rows answer: the arrows along the strip, Enter and Space, and typed text. `dir` is the strip's own
direction, so in a right-to-left layout the Left arrow is the one that moves forward. `typeaheadStep` turns the
letter, with the letters typed before it, into the row they find:

```tsx
--8<-- "stoat/src/steps/30-kit/StencilPalette.tsx:on-key-down"
```

The component's part is what is left: the elements and their roles, which row holds the tab stop, and moving
focus where the functions say. [Headless behavior](reference/11-app-chrome/02-headless-behavior.md) lists the
functions.

## Widgets on the canvas

A **HUD**, from `@weasel-js/hud`, is an ordered list of widgets in screen space over a canvas: rectangles, text,
images, buttons, lists, and windows, each drawn by the canvas's WebGL2 renderer and each answering a hit test. Its
entry on the canvas takes the input that lands on a widget before the active tool sees it. `useHud(canvasRef)`
returns one and attaches it, and `hud.button(...)` or `hud.window(...)` adds a widget on top. The widgets measure
with the contract above, and the HUD is a focus scope, so Tab walks them. For it the DOM holds only hidden elements:
a live region naming the focused widget, a mirror of that widget's accessible tree, and an input for an input
method's text.

A widget on the canvas moves on the same frame as the scene under it and exists where no DOM is drawn over the
canvas, which is what Chapter 28's menu on the canvas is for. A DOM control gets text entry, layout, and a screen
reader's attention from the browser. Stoat's chrome is DOM throughout, so this step mounts no HUD.
[Widgets on the canvas](reference/11-app-chrome/06-widgets-on-the-canvas.md) has the widgets.

## Components bound to a scene

`@weasel-js/ui-canvas` holds the kit components that read a canvas or a scene. `Rulers` is Chapter 19's strips
along the canvas's top and left: chrome that draws what the rulers' model lays out and writes nothing, while the
model's entry on the canvas takes the drags. `SelectionPanel` is Chapter 21's inspector, which draws each selected
node's property schema and writes an edit as one entry of the history, and `LastOperationPanel` is the form that
reruns the last command at new values. The package also has `useSceneLayerList`, gradient handles, and `kitIcons`.
[Components bound to a scene](reference/11-app-chrome/07-components-bound-to-a-scene.md) has each one's props.

## The loupe

A **loupe** is a magnifier: a lens that shows what is around an aim point, enlarged, either drawn again sharp or
as the pixels the surface presented, and that reports the color under its aim. `@weasel-js/loupe` holds the model
with no surface attached: the aim and what it follows (the pointer, a pinned point of the content, or the lens's
own center), the factor, and the pick. A painter draws the lens: the HUD's is `useLoupe`, a round window widget
over a canvas, and labs have their own (Chapter 34). The package's eyedropper model picks a color and draws
nothing. This step mounts neither. [The loupe](reference/11-app-chrome/08-the-loupe.md) has the model.

## The example

| File | Change |
|---|---|
| `shell.ts` | New. The docks, the toolbars' and tabs' names, and the hidden preferences, which `prefs.ts` mounts. |
| `toolbars.tsx` | New. Chapter 28's toolbar split into the View, Edit, History, and File bars, each a component taking what it reads, and `toolbar`, which makes one a dock's bar. |
| `Panels.tsx` | New. The seam, the sidebar, the overview above the tabs, the tabs, and the history under them. |
| `BoxColorSlider.tsx` | New. Start's color slider: a drag previews the fill, and the release records it. |
| `sideFit.ts` | New. Fits the sidebar into the frame, under the canvas where there is no room beside it. |
| `useRtl.ts` | New. Whether the row runs right to left, which decides the way the seam's drag widens the sidebar. |
| `StencilPalette.tsx` | Rebuilt on `rowKey`, `typeaheadStep`, and `listMode`. The carry and the click are Chapter 27's. |
| `ActionButton.tsx` | Asks `useActionStates`, and words a reason with `reasonLabel`. |
| `Stoat.tsx` | Mounts `ToastRegion` and the dock, and passes the bars and panels what they read. |
| `Stoat.css` | Sizes the dock and the tabs' panels, and draws the stencils' rows, all from tokens. |

Stoat runs from weasel's source, where each component imports its own stylesheet, so its page imports
`@weasel-js/theme/tokens.css` and no sheet for the components. A published app imports the tokens and then the
built sheets: `@weasel-js/ui/style.css` and, for the components bound to a scene, `@weasel-js/ui-canvas/style.css`.
`file.ts` did not change: the shell's arrangement goes to `localStorage` through the preferences' store, and the
file this step saves is the file Chapter 28's saved.

## Testing the step

```tsx
--8<-- "stoat/src/steps/30-kit/Stoat.browser.test.tsx"
```

The first test moves the File toolbar to the foot with Alt+Down on its handle, reads the dock's announcement, and
mounts Stoat again to find the bar where it was left. The second checks that one panel is mounted at a time, that a
row selected under one tab is what the inspector shows under another, and that the open tab is a preference. The
third walks the stencils with the arrow keys, Home, and a typed letter, then lands one with Enter, one with a
click, and one with a carry. The fourth fills the lane with B, reads the reason on the held button, taps B once more, and finds the toast holding the same
reason. The last saves, rearranges the shell, saves again, and compares the two files.

Each test removes the shell's records from `localStorage`, which every test shares, and dismisses the toast it
raised, since the queue outlives the app. Pointer moves and releases go to the document, where a drag in progress
listens. The tests run in a real browser because a dock places its bars by measured layout.
