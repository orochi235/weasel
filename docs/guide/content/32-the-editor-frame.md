# 32. The editor frame

Stoat has grown, a chapter at a time, most of what every editor has around its canvas: providers, a menu bar, a
menu host, a shortcut sheet, a preferences dialog, file commands, and page bookkeeping. `@weasel-js/editor` is
those parts built once. This chapter moves Stoat onto it, and Stoat gains what it never had: a document that is
still there after a reload, a New command, and a strip of page tabs. apps/draw, the drawing editor in the
repository, is built on the same package.

```weasel-embed
chapter: 32
width: 832
height: 756
```

Click a toolbar's name, which gives the embed the keyboard without pressing a canvas, then press Shift+/: the
frame's shortcut sheet opens. Close it, press Add box on the Edit toolbar, and reload the page. The box is still
there, and Undo still takes it away. Under the canvas, press the tab named Page 2, press + to add a page, and
right-click a tab to delete one. Page Down and Page Up step through the pages. File holds New, which puts the first
document back, and Preferences, which opens the frame's dialog.

## What the frame owns

The **editor frame** is the package, and `<EditorShell>` is the one component an app mounts from it. The shell
replaces Stoat's `WeaselProvider`, and with it the pieces Stoat mounted by hand in Chapters 21 and 28:

```tsx
--8<-- "stoat/src/steps/32-editor/Stoat.tsx:themed-stoat"
```

| Mounting `EditorShell` gives Stoat | Stoat still supplies |
|---|---|
| The kit's providers for deps, actions, the active tool, selection, and the pointer | The scene, both canvases, their presets and tools, and the layout |
| A dispatcher that runs the keys of the commands registered at the app's root | Every command but the frame's two: New, Open, Save, the palette, and the page commands |
| `editor.preferences` on Mod+, and the preferences dialog | The schema and its storage (`prefs`), and how the dialog is laid out (`prefsDialog`) |
| `shortcuts.show` on Shift+/ and the shortcut sheet | The tools the sheet lists (`usePublishEditorTools`) |
| The menu host that Chapter 28's context menus open in | The menus themselves |
| A menu bar on a row above the app, its preference rows bound to the store (`menus`) | What each menu holds, and the titles (`menuTitles`) |

The shell draws no element. What it renders is laid out by the element that holds it, and its dialogs open in the
nearest themed element above them, so Chapter 31's `ThemeProvider` stays outside the shell and stays the app's
element. The theme reads two preferences, so the store is opened there too and handed to the shell; a shell given
`{ schema, storage, prefix }` opens the store itself. The shell's provider takes no icon tables, so the registry
Chapter 31 filled through `WeaselProvider` is mounted by itself, with `IconRegistryProvider` from
`@weasel-js/icons/react`. In a development build the shell also registers its canvases with the devtools, which
Chapter 50 covers.

The session hook, the file commands, the page hooks, and the page strip work under the shell and are not mounted by
it: Stoat calls each where its document lives.
[What an app gets, and what it supplies](reference/13-app-frames/01-the-editor-frame.md#what-an-app-gets-and-what-it-supplies)
has the whole table, and the shell's props.

## Keys before a canvas is pressed

Chapter 15's rule is that keys go to the canvas last pressed, and to no canvas before the first press. That suits
Delete and the tool keys, which act on one canvas. It does not suit Save, which belongs to the app: no canvas
should have to be pressed for Mod+S to work.

The shell calls `useEditorKeys()`, which mounts a dispatcher with no canvas element on the actions registry at
the app's root. It runs the key bindings of the actions registered there, the palette's and Stoat's file
commands among them, and it listens ahead of every canvas, so a key it runs is not run a second time below. Stoat's main
canvas has claimed the keys on mount since Chapter 15, so its keys already worked on a fresh page, and that claim
still decides which canvas hears Delete, R, and A. What the frame adds is that the app's commands no longer
depend on it.

Running first has one exception. "Add box" is a root action on B, and inside the Arrange keymap B is Align
Bottom. While a keymap is open on the canvas holding the keys, the frame leaves that canvas every key the keymap
keeps: one it binds, the Escape that closes it, and, in a modal keymap, one it swallows. So B is Align Bottom while
Arrange is open and adds a box otherwise, and "Add box" stays at the root, where Chapter 31 registered it:

```tsx
--8<-- "stoat/src/steps/32-editor/Stoat.tsx:add-box-action"
```

[Command keys before any canvas is pressed](reference/13-app-frames/01-the-editor-frame.md#command-keys-before-any-canvas-is-pressed)
has the dispatcher's rules.

## Menus

Chapter 28 wrote Stoat's menu bar as one schema. The frame builds that schema from parts:
`editorMenuBar(contributions, titles)` returns a bar with a menu for each title, holding what the contributions
file under the title's key. What is filed is **runs**, each a group of rows that the menu sets off from the next
run with a separator. `menuRun({ key: actionId })` is a run of action rows, and any group of rows is a run, so a
row that is a preference's alias goes in beside them:

```ts
--8<-- "stoat/src/steps/32-editor/menus.ts:menu-titles"
```

The frame's titles, `EDITOR_MENU_TITLES`, are File, Edit, View, Format, Arrange, and Page, in that order. File
and Edit always show, and each of the others shows once something is filed under it. Stoat adds Help after them,
and Arrange now comes after View, where Chapter 28 had it before. `pageMenuFor()` is the Page menu's runs.
`menu(title, runs)` wraps runs as one titled menu, which is how `arrange.ts` still gives the context menus
Arrange as a submenu.

Stoat hands the contributions to the shell as `menus` and its titles as `menuTitles`, and the shell draws the bar
on a row of its own above the app. An action row finds its action in the registry around the bar. The View menu's
rows are aliases into Stoat's preferences, and the shell draws its bar over the preferences store (`prefs`): a
row reads the leaf its alias names from that store and writes it there, the value the preferences dialog edits.
Chapter 28's `StoatMenuBar`, which handed the kit's `MenuBar` the store's values by hand, is gone, and
`menuBarClassName` keeps the bar's old class.

The shell also installs two context menus of its own on every canvas inside it, one for a selection and one for
the empty canvas, and mounts the menu host they open in. Stoat has had three menus of its own since Chapter 28,
with Paint on a box, so it passes `contextMenus={false}` and keeps them. The host is the shell's either way, and
the one Stoat mounted is gone. [Menus](reference/13-app-frames/01-the-editor-frame.md#menus) lists the builders,
and [The editor's menus](reference/05-input/21-menus-on-a-canvas.md#the-editors-menus) what the shell's two hold.

## Preferences

Given `prefs`, the shell registers `editor.preferences`, labeled "Preferences…" on Mod+,, and draws the dialog
it opens. The frame has no settings of its own: the dialog shows the app's schema and nothing beside it.
`prefsDialog` passes the dialog's props through, which is how Stoat keeps the list layout, the filter, and the
graded reset button of Chapter 21. `preferences` says how the command registers: Stoat passes the kit's gear,
`{ icon: icon('ui:settings') }`, so the File bar's Preferences glyph is unchanged. Stoat's own command and dialog,
and the file that held them, are deleted, and the glyph and the File menu's row name the frame's command instead.

Inside the shell, `useEditorPrefs()` answers the store, typed by the schema the caller names:

```ts
--8<-- "stoat/src/steps/32-editor/prefs.ts:prefs-store"
```

`useOpenPrefs()` answers a function that opens the dialog, for a control that names no action. Chapter 21
mentioned `pageGridSchema`: a feature of the frame that has settings ships them as a group for the app's schema,
as the rulers do. [Preferences](reference/13-app-frames/01-the-editor-frame.md#preferences) has the rest.

## Sessions

Chapter 20 split what an app keeps in two: preferences belong to the person, and the document holds the rest. A
**session** is neither. It is the document as this browser last had it, kept between visits so a reload or a
closed tab costs nothing: the scene's snapshot under one key and its undo stack under another. The file is still
the document's durable form, and a session never goes into one. `useSessionPersistence(scene, options)` keeps
it, called once beside the scene with these options:

```tsx
--8<-- "stoat/src/steps/32-editor/Stoat.tsx:session-options"
```

The hook saves 300 milliseconds after a change, and at once when the component unmounts or the page is hidden or
left. The scene's entry is the `scene` half of Chapter 11's file with a `savedAt` stamp added, and the stack's
is the file's `history` half. A save removes the old stack, writes the scene, and then writes the new stack, so
storage never holds a stack beside a scene it was not saved with. `sessionSaveReporter` turns a failed save into
a toast in Chapter 30's region that stays up until one lands. Without a `records` option both entries go to
`localStorage` under the keys themselves, and an app with larger documents hands the hook a record cache over
other storage. Stoat's keys carry this chapter's number, so a later chapter's embed does not open on this one's
document.

The hook does not read the scene back. Reviving it is the app's job, before the scene is first used:

```ts
--8<-- "stoat/src/steps/32-editor/document.ts:create-stoat-scene"
```

`readStored(key, read, fallback)` hands `read` a copy of the entry, and answers `fallback()` when there is no
entry or `read` throws. An entry that throws is copied aside under `<key>:unreadable` before anything writes
over it, so a build that cannot read a session does not cost the person the document. Stoat's `read` is the load
Open does: `decodeSnapshot`, then `scene.loadState`, which replaces the document in place. Stoat has made its
scene with `createScene` since Chapter 23. An app on `useScene` reads the entry the same way and passes
`nodeSpecsFromSnapshot` and `docFromSnapshot` of it as the hook's `initial` and `doc`.

The hook restores the stack once per scene and history slot, onto the state it was saved beside when the scene has no undo or redo entries.
A stack that does not match the revived scene is deleted, and no save runs until the restore has.
`useAutosave(write, options)` is the saving half by itself, for an app whose session is not a scene.
[Documents in storage](reference/09-data-in-and-out/01-documents-in-storage.md) has every entry and the order
of a save.

## Files

`useNewCommand`, `useOpenCommand`, and `useSaveCommand` are `useCommand` with the usual key bound: Alt+N, Mod+O,
and Mod+S. New is off Mod+N because every browser keeps that chord for a new window. The id, the label, and what
the command does are the app's. Stoat calls them in `commands.ts`, beside its other commands, each now a
`useCommand` too, which reads its callback afresh on every run and so acts on the pages as they are then:

```tsx
--8<-- "stoat/src/steps/32-editor/commands.ts:use-commands"
```

Save and Open do what Chapter 11's did, to the same file. New is new, and it is a load:

```ts
--8<-- "stoat/src/steps/32-editor/document.ts:load-first-document"
```

A load clears the history, so New is not undone, as Open is not. The session needs no clearing of its own: the
next save stores the new document and its empty stack over the old one. `onDocument` tells Stoat the scene holds
another document, which the next section uses. Stoat keeps its status line for what an Open or a paste reports
(Chapters 11 and 27), and `reportFileWarnings` is the frame's way to say the same in a toast. The palette and
the shortcut sheet read the registry, so they list these commands with no further work, and Mod+K now finds
Preferences and the page commands too. The sheet itself is the shell's, and `usePublishEditorTools` hands it the
tools to list. [Files](reference/13-app-frames/01-the-editor-frame.md#files) has the options.

## Pages

Chapter 23 kept the page bookkeeping in a file of Stoat's own: which page the view is on, the next one, the fit.
`usePages(scene, view, dims, setView)` is that bookkeeping as a hook. It needs the view, so Stoat now holds its
main canvas's view as state and passes it to the canvas as `view` and `onViewChange`:

```tsx
--8<-- "stoat/src/steps/32-editor/Stoat.tsx:page-view"
```

The hook answers a `DocPages`: the pages as `placed`; the page the view shows most of as `current`; `goTo(id)`
and `step(by)`, which fit the view to a page; and the page edits `add`, `remove`, `move`, `rename`, and `resize`,
each one undo entry. The canvas's `viewBounds` follows the content: `{ content: { margin, include } }` lets the
view go a margin of screen pixels past what the scene draws and the pages, and never moves a view that already
shows more, so a box moved off every page can still be reached and a zoom a toolbar wrote stays put. `usePageFit`
fits a page on mount and again whenever its key changes, and Stoat changes the key when New or Open hands the scene
another document. `usePaperLayer(pages, color)` is the white paper under
the pages, which both canvases still place before the grid. A page node draws nothing, so Stoat hands it only the
pages whose node is shown. With the view held as state, Stoat's View commands
write that state instead of calling the canvas: `zoomAt` for the zooms, `HOME_VIEW` for 100%, and `pages.goTo`
for Fit page. Its Next page and Add page commands are gone, with their glyphs and rows, because the strip does
both:

```tsx
--8<-- "stoat/src/steps/32-editor/Stoat.tsx:page-strip"
```

`<PageStrip>` draws a tab for each page. A press goes to the page, a double press renames it, a drag reorders,
and + adds a page after the one in view, at its size, and goes to it. The strip also registers the page commands
at the app's root: `page.add`, `page.delete`, `page.next` on Page Down, and `page.previous` on Page Up. The
Page menu's rows name them, a tab's own context menu runs Delete Page on that tab's page, and Delete Page
refuses on the last page.

Three things differ from Chapter 23's step. Next Page stops at the last page shown, where Stoat's own wrapped to
the first; like Stoat's, it passes over a hidden page. A fit leaves 24 pixels around the page, where Stoat left 16. The captions drawn over the canvas are
gone: a tab names its page, and the "Boxes" list reads the same `pageName`, so a renamed tab renames the page
there too. [Pages](reference/13-app-frames/01-the-editor-frame.md#pages) has the hooks' options, and
single-page paging, which Stoat does not use.

## What the frame leaves to the app

The frame stops at what differs between editors. The layout is Stoat's: the dock and its toolbars, the sidebar
with its seam and its history, the stencils, and where the page strip sits. So are the canvases, their
presets, and the tool palette. So is the document: how the scene is made, the first document, the file's format,
and what Save and Open do with it. The shell mounts no command palette and no toast region, so Chapter 28's and
Chapter 30's stay.

The frame also has a page grid (`usePageGrid`), rulers (`useEditorRulers`), and a document clipboard
(`useDocClipboard`). Stoat keeps the grid and rulers of Chapter 19 and the clipboard of Chapter 27: its grid's
spacing belongs to the document (Chapter 20), where the frame's is a preference, and the other two already do
what it needs.

## The example

| File | Change |
|---|---|
| `Stoat.tsx` | `EditorShell` in place of `WeaselProvider`, under the theme. The session hook, the view as state, `usePages`, `usePageFit`, `usePaperLayer`, and the page strip. |
| `document.ts` | The session's keys, `createStoatScene` reviving the session, and `loadFirstDocument` for New. |
| `commands.ts` | The frame's three file hooks, with New, and every other command a `useCommand`. Next page and Add page are the strip's. |
| `CommandDialogs.tsx` | The palette alone. The shortcut sheet and its command are the shell's. |
| `menus.ts`, `arrange.ts` | The bar's contributions and titles, as runs the shell draws, with the Page menu and the frame's two commands. |
| `prefs.ts` | `useShellPrefs`, the shell's store typed as Stoat's. |
| `toolbars.tsx` | The View bar loses Next page and Add page. The File bar gains New, and its Preferences glyph names the frame's command. |
| `file.ts` | Open answers whether it loaded, or nothing when a later Open or New has taken its place. Save did not change. |
| `Stoat.css` | The page strip's row, and no page captions. |
| `Preferences.tsx`, `pages.ts`, `PageCaption.tsx`, `StoatMenuBar.tsx` | Deleted: the frame's dialog, page hooks, strip, and menu bar replace them. |

The step is no smaller. Outside its tests it is 2,914 lines against Chapter 31's 2,911: the four deleted
files, the sheet, the host, and the provider Stoat no longer mounts, and the two page commands the strip took
over, come to about what the session, New, the strip, and the view held as state add. What changed is
who maintains the parts every editor shares.

## Testing the step

```tsx
--8<-- "stoat/src/steps/32-editor/Stoat.browser.test.tsx"
```

The first test mounts Stoat, presses nothing, and sends Mod+K to the page's body: the palette opens, lists the
page commands and Preferences, and runs Next Page from its search. The second opens the frame's dialog on Mod+,
and its sheet on Shift+/, and finds Stoat's schema, footer, tools, and bound commands in them. The third reads
the bar's titles in order and runs one row under each. The fourth opens the Arrange keymap and presses B twice,
which aligns while the keymap is open and adds a box once it has closed. The fifth is the session: an edit, a
wait until `localStorage` holds it, an unmount, and a second Stoat that opens on the edit and undoes it. The
sixth runs New on Alt+N and finds the first document in the app, in storage, and in a second mount. The seventh
saves on Mod+S, runs New, and opens the file on Mod+O with its history. The eighth drives the strip: a tab
press, Page Down, and Page Up move the lit tab and what the canvas paints, + adds a page as one entry, and a
tab's menu deletes it as another. The last saves a file, pins its shape, and compares its scene with the
session's less the stamp, so a file from an earlier chapter still opens and one from this chapter carries
nothing of the frame.

Every test removes Stoat's preference records and every `stoat.session.` key from `localStorage` before it runs
and after, the second time once the unmounting app has made its last save. A wait on a save polls the stored
record and never sleeps through the delay. The tests run in a real browser because the claims are about one:
keys that reach a page with nothing focused, records in its storage across two mounts, and pixels the canvas
painted after a fit.
