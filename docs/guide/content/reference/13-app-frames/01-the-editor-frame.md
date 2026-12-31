---
packages: [editor]
---

# 13.1 The editor frame

`@weasel-js/editor` is the frame and glue an editor app needs around its canvas. `EditorShell` mounts the kit's
providers, a dispatcher for the app's command keys, a menu bar, a topbar row, a preferences dialog, a keyboard
shortcut sheet, and the default context menus. The rest of the package is hooks and helpers the app calls itself:
saving the document as it changes and restoring it on reload, New, Open, and Save commands, a document of several
pages with their paper, grid, and tabs, and rulers.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/editor` | Everything on this page. It is the package's one entry point. | A required peer (`>=18`), and the package imports `@weasel-js/core`'s root, which needs it too. The shell, the hooks, and `PageStrip` call React; the [pure helpers](#what-needs-react-and-a-dom) do not. |

Its dependencies are `@weasel-js/devtools`, `@weasel-js/gestures`, `@weasel-js/registry`, `@weasel-js/routing`, and
`@weasel-js/storage`; its peers are `@weasel-js/core`, `@weasel-js/editing`, `@weasel-js/font`, `@weasel-js/guides`,
`@weasel-js/prefs`, `@weasel-js/prefs-kernel`, `@weasel-js/text-tools`, `@weasel-js/ui`, and `react`. Its tier is
`other`, and [§1.2](../01-orientation/02-packages.md)'s map gives it as React and a browser.

Neighbors: the clipboard actions are [§6.5](../06-editing/05-clipboard-duplicate-and-delete.md); pages in a scene,
[§3.10](../03-the-scene/10-pages.md); snapshots and the undo stack's pairing,
[§3.19](../03-the-scene/19-saving-and-loading.md); the session hooks in full,
[§9.1](../09-data-in-and-out/01-documents-in-storage.md); storage adapters and record caches,
[§2.6](../02-foundations/06-storage.md); key bindings, [§5.11](../05-input/11-keymaps.md); the context menus a canvas
opens, [§5.21](../05-input/21-menus-on-a-canvas.md); rulers, guides, and grids,
[§6.11](../06-editing/11-placement-aids.md); export, [§9.2](../09-data-in-and-out/02-export.md). The UI kit the shell
draws with is [§11.1](../11-app-chrome/01-the-ui-kit.md); the menu bar's model,
[§11.5](../11-app-chrome/05-menus.md); the preferences dialog and the other surfaces a schema draws on,
[§12.4](../12-settings/04-one-schema-every-surface.md). The frame a lab gets instead is
[§13.2](02-labs.md). The editor built on this package is `apps/draw`
(`apps/draw/src/Editor.tsx` mounts the shell); the apps in the repository are listed in
[§16.1](../16-apps/01-in-this-repository.md).

## What an app gets, and what it supplies

| Mounting `EditorShell` gives | The app still supplies |
|---|---|
| `WeaselProvider`'s providers (deps, actions, active tool, selection, pointer) where none is in scope | The scene (`useScene`, or `createScene` for a document with pages), the `<SceneCanvas>`, its tools, and the workspace layout |
| A dispatcher running registered command keys while no canvas holds the keys | Every command beyond `editor.preferences` and `shortcuts.show`: file, page, clipboard, view |
| The menu bar, drawn from `menus` | What each menu holds (`menus`) |
| The preferences store, `editor.preferences` (Mod+,), and the dialog | The preferences schema and its storage (`prefs`) |
| `shortcuts.show` (Shift+/) and the shortcut sheet | The tools the sheet lists (`usePublishEditorTools`) |
| The `editor.selection` and `editor.canvas` context menus, and the `ContextMenuHost` | Additions to them, by ambient contribution |
| Devtools for every canvas in a development build | |

The session hooks, the file commands, `useDocClipboard`, the page hooks, `PageStrip`, and `useEditorRulers` work
under the shell but are not mounted by it: the app calls each where its document lives.

## `EditorShell` { .react }

`<EditorShell<S extends PrefGroup>>` draws no element of its own: what it renders is laid out by the app's container.
`children` render below the topbar.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `prefs` | `EditorPrefs<S>` | none | A `PrefsStore`, or `{ schema, ...openPrefsSync options }` to open one. With it the shell registers `editor.preferences` and draws the dialog. Switching between options, a store, and none remounts the children. |
| `prefsDialog` | `EditorPrefsDialogProps` | none | The dialog's own props: `layout` (default `'rail'`), `renderers` for the app's kinds, `headerExtra`, `showHidden`, and the rest of `PrefsDialog`'s. |
| `preferences` | `EditorCommandOptions | null` | `{}` | How `editor.preferences` registers; `null` registers none. Ignored without `prefs`. |
| `shortcuts` | `EditorCommandOptions | null` | `{}` | How `shortcuts.show` registers; `null` registers none and draws no sheet. |
| `menus` | `MenuContributions` | none | What each menu holds, by title key. Without it there is no menu bar. A new value changes the menus. With `prefs`, the bar is drawn over the store: an alias row reads and writes the leaf it names there. |
| `menuTitles` | `readonly MenuTitle[]` | `EDITOR_MENU_TITLES` | The titles and their order. |
| `menuBar` | `'row' | 'inline'` | `'row'` | `'row'`: the bar on its own row above the topbar. `'inline'`: in the topbar. |
| `menuBarClassName` | `string` | none | Passed to `MenuBar`. |
| `topbar` | `ReactNode | ((menuBar: ReactNode) => ReactNode)` | none | The row under the menu bar. A function receives the bar when `menuBar` is `'inline'`, else `null`; with `'inline'`, a plain node is drawn after the bar. |
| `contextMenus` | `boolean` | `true` | Install `EDITOR_CONTEXT_MENUS` on every canvas in the shell. `false` installs none. |
| `devtools` | `boolean` | development builds only | Register the shell's canvases with the devtools hook. `false` withholds it, `true` keeps it in production. A `devtools` entry provided above the shell, `devtoolsOff` among them, decides when the prop is absent. |
| `children` | `ReactNode` | | The workspace. |

The tree it mounts, outermost first:

1. `WeaselProvider`, which mounts each kit provider only where none is in scope.
2. `ShellDevtools` from `@weasel-js/devtools/mount`, an ambient contribution provider carrying devtools.
3. `useEditorKeys()`, the shell's [command-key dispatcher](#command-keys-before-any-canvas-is-pressed).
4. The preferences store, opened from `prefs` when it is options, and its context, read by `useEditorPrefs` and
   `useOpenPrefs`.
5. `AmbientContributionsProvider` with `EDITOR_CONTEXT_MENUS_CONTRIBUTION`, or nothing when `contextMenus` is false.
6. The shortcut sheet's host, then inside it the menu bar row (unless inline), the topbar, and `children`.
7. Beside them: `editor.preferences`, `EditorPrefsDialog`, and `ContextMenuHost`.

### The shortcut sheet

The sheet is `ShortcutSheet` from `@weasel-js/ui`. It lists the tools a canvas publishes, grouped by tool sets, and
`KIT_TOOL_GROUPS` from `@weasel-js/editing` when none were given.

| Name | Meaning |
|---|---|
| `usePublishEditorTools(tools, toolSets?)` | Tells the shell above which tools its canvas holds (`ToolsApi | null`), grouped by `toolSets`. Does nothing outside a shell. The newest caller still mounted that has tools wins; unmounting withdraws only its own, so the sheet goes back to the one before. New `tools` or `toolSets` update the publication in place. |
| `PublishEditorTools` | The same as an element (`{ tools, toolSets? }`), for a host holding its `ToolsApi` above the shell. |

## Command keys before any canvas is pressed

`useEditorKeys()` mounts a dispatcher on the actions registry in scope that runs what is registered there, with no
canvas element. It listens first, so a canvas in a scope below does not run the same binding as well, and it hears
nothing while a canvas on this registry holds the keys; that canvas then runs them with its own views and deps. Nor
does it hear a key that a keymap open on the canvas holding the keys keeps: one the keymap binds, closes on, or
swallows goes to that canvas, so B inside a keymap that binds it is the keymap's even with a root command on B. It
throws `useEditorKeys: no <ActionsProvider> in scope` without a registry. The shell calls it; an app with its own
frame may call it under its own `ActionsProvider`. Gestures and the dispatcher are
[§5.1](../05-input/01-gestures.md) and [§5.6](../05-input/06-the-dispatcher.md).

| Name | Value |
|---|---|
| `EDITOR_ACTIONS` | `{ preferences: 'editor.preferences', shortcuts: 'shortcuts.show' }`: the ids the shell registers. |
| `EDITOR_PREFS_KEY` | Mod+, (`{ kind: 'key', key: ',', mods: { mod: true } }`), binding id `editor.preferences.key`. |
| `SNAPPING_KEY` | Mod+Shift+; (`key: [';', ':']`, `code: 'Semicolon'`): `code` holds it to the key US layouts put ; on. The shell registers nothing on it; it is the key an app's snapping toggle binds. |
| `EditorCommandOptions` | `label?`, `keys?` (`BoundGesture | readonly BoundGesture[] | null`, replacing the default; `null` binds none), and `CommandOptions`' `icon`, `group`, and `tags`. |

`editor.preferences` is labeled `Preferences…`; `shortcuts.show` is labeled `Keyboard shortcuts`, in group `help`,
on Shift+/ (`useShortcutSheetCommand` in `@weasel-js/ui`). Commands register through `useCommand`
([§5.3](../05-input/03-actions.md#usecommand)).

## Menus

The menu bar is a prefs group drawn as `'bar'`, holding a group drawn as `'menu'` per title; each menu holds
**runs**, groups of items set off from the next by a separator. `menuRun` makes a run of action leaves, `pref.action(id)`; a run is a `PrefGroup`, so one built by hand may hold a pref alias or a group of actions too.

| Name | Signature | Meaning |
|---|---|---|
| `editorMenuBar` | `(contributions, titles = EDITOR_MENU_TITLES) => PrefGroup` | A menu per title in `titles` order, from what `contributions` files under its key. A title with no entry is left off unless `always`; a contribution no title names is left out. Throws on a title key that is an array index (`'2026'`), which an object would list first. |
| `menu` | `(title, runs, access?) => PrefGroup` | One menu title over `runs`. |
| `menuRun` | `(ids: Record<string, string>) => PrefGroup` | A run from `{ key: actionId }`. A bare id lists every variant its action has. |
| `MenuRuns` | `Record<string, PrefGroup>` | A menu's runs. |
| `MenuContributions` | `Readonly<Record<string, MenuRuns | undefined>>` | What each title holds, by key. |
| `MenuTitle` | `{ key, title, access?, always? }` | One title: the key its contribution is filed under, the access letter, and whether it shows with nothing in it. |

| `EDITOR_MENU_TITLES` | Title | Access | Always shown |
|---|---|---|---|
| `file` | File | `f` | Yes |
| `edit` | Edit | `e` | Yes |
| `view` | View | `v` | No |
| `format` | Format | `o` | No |
| `arrange` | Arrange | `a` | No |
| `page` | Page | `p` | No |

`pageMenuFor` builds the Page menu's runs ([Page commands](#page-commands)). The context menus the shell installs,
`EDITOR_CONTEXT_MENUS` through `EDITOR_CONTEXT_MENUS_CONTRIBUTION`, and how an app adds to them are
[§5.21](../05-input/21-menus-on-a-canvas.md#the-editors-menus).

## Preferences

| Name | Meaning |
|---|---|
| `EditorPrefs<S>` | `PrefsStore<S> | ({ schema: S } & EditorPrefsOptions)`. A store opened from options is shared by every shell naming the same `storage`, `prefix`, and `schema` (`storage` and `schema` by identity), and closed once the last of them unmounts or names others. |
| `EditorPrefsOptions` | `openPrefsSync`'s second parameter. |
| `useEditorPrefs<S>()` | The shell's store, or `null` outside a shell or when it was given no `prefs`. `S` is the schema the caller knows the store holds; it is not checked. |
| `useOpenPrefs()` | A function opening the shell's dialog; it does nothing outside a shell or without `prefs`. |
| `EditorPrefsDialog` | `PrefsDialog` bound to a store (`{ store, open, onOpenChange, dialog? }`): each change is written at once, turning a leaf's Auto on resets it, and a scoped leaf splits into its members. |
| `EditorPrefsDialogProps` | `PrefsDialog`'s props less `open`, `onOpenChange`, and the store's binding, all optional. |

The package loads `@weasel-js/ui/kit-settings` as a type, which declares the kit settings ui's `Toast` reads
(`toast.ttlMs`); kit settings are [§12.3](../12-settings/03-kit-settings.md).

## Sessions

A session is the scene's snapshot and its undo stack, kept in `localStorage` or in a `RecordCache` the app opens.
[§9.1](../09-data-in-and-out/01-documents-in-storage.md) covers these in full.

| Name | React | Meaning |
|---|---|---|
| `useSessionPersistence(scene, opts)` | Yes | Restores the saved undo stack once per scene and history slot, onto the state it was saved beside when the scene has no undo or redo entries (`restorePairedHistory`; a stack restored with any status but `'restored'` is deleted). Then saves the scene and stack on mount and whenever the scene's content or its history changes, both through `encodeSceneDocument`, the scene stamped `savedAt`. Sets the scene's history adapter so restored selection changes replay. Returns an `AutosaveHandle`. |
| `SessionPersistenceOptions` | | `sceneKey`, `historyKey`, `records?`, `loadHistory?`, `debounceMs?` (300), `onSaved?`, `historyRecovery?` (`'strict'`), `onHistoryRestore?`. |
| `useAutosave(write, opts?)` | Yes | Runs `write` `debounceMs` after each change, and at once on unmount or when the page goes away or turns hidden. `write` returning `null` skips the save. One save runs at a time. Returns an `AutosaveHandle`. |
| `AutosaveHandle` | | `{ hold() }`: writes a pending save, then holds saves off until the release it returns is called. |
| `AutosaveOptions` | | `debounceMs?` (300; infinite saves only on unmount or leaving), `revision?` (given, a save is scheduled only when it changes), `target?` (names the document and store; a change writes the old one's pending save first), `onSaved?`, `records?`. |
| `SessionWrite` | | `{ primary: SessionEntry; dependents?: readonly SessionEntry[] }`. |
| `SessionEntry` | | `readonly [key, value]`, the value one JSON reads back as itself. |
| `readStored(key, read, fallback, records?)` | No | The entry through `read`, handed a copy; `fallback()` when there is none, it cannot be read, or `read` throws. |
| `writeSession(primary, dependents?, records?)` | No | Writes a document and its dependents, resolving whether the document was saved. A document value of `undefined` removes it and its dependents. |
| `isUnreadableKey(key)` | No | Whether `key` is where an unreadable entry is kept aside. |
| `openSessionRecords(options)` | No | Opens the session in `options.storage`, moving across a newer one from `fallback` (default `localStorage`); resolves `undefined` where the storage will not open or be written. |
| `OpenSessionOptions` | | `storage`, `prefix?` (`''`), `primaryKey`, `dependentKeys?`, `fallback?`, `setAsideKey?` (`<primaryKey>:set-aside`). |
| `savedAtOf(value)` | No | A scene entry's `savedAt` in ms since the epoch, or `undefined` for one saved without a stamp. |
| `sessionSaveReporter(notice)` | No, but raises a toast | An `onSaved`: the first failure of a run raises `notice` (`SessionSaveNotice`: `{ id, title, description }`) as a danger toast that stays up, and the next save that lands takes it down. |
| `nodeSpecsFromSnapshot(json, registry?, migrate?, opts?)` | No | A decoded snapshot as `useScene`'s `initial`; pages saved as a `core:pages` value come back as page nodes. |
| `docFromSnapshot(json)` | No | Its document values as `useScene`'s `doc`, less `core:pages`, each copied; `undefined` for a snapshot with none. |
| `adoptSnapshotPages(json, registry?, opts?)` | No | `json` with its pages as page nodes; any snapshot that does not rebuild its tree comes back as it is. |
| `snapshotRebuildsTree(json, opts?)` | No | Whether loading rebuilds the tree, so an undo stack saved beside it would replay wrongly. |
| `SnapshotLoadOptions` | | `specsFromSerialized`'s options, `descriptor?`, `pages?`, and `systemLayers?` (given, a snapshot the scene cannot hold throws in the reader, where its fallback catches it). |

**The order of a save.** Saves to one document run one at a time, in the order they were called. Each one:

1. answers false if the document's records cannot be written;
2. retries keeping aside any unreadable entry it would write over or remove, and answers false while one has not
   landed;
3. removes every dependent and flushes; if a removal fails, the dependents are put back and it answers false, so
   nothing is written over the document;
4. writes the document (or removes it, for `undefined`) and flushes; if that fails, the document and its
   dependents are put back as they were, and it answers false;
5. writes each dependent and flushes; if that fails, the dependents just written are removed, since an older
   undo stack would replay against the wrong document, and it still answers true.

So storage that writes each record on its own, as IndexedDB does, never holds an undo stack beside a scene it was not
saved with, even when the page goes away partway.

**Unreadable entries.** An entry `read` throws on is copied to `<key>:unreadable` (then `:2`, `:3`, and on while an
earlier one holds that name), with a `console.error`. Until the copy has landed, `writeSession` and `useAutosave`
neither write over nor remove `<key>`: each save retries the copy first, and answers false while it will not save.

## Files

| Name | Meaning |
|---|---|
| `useNewCommand(id, label, run, options?)` | `useCommand` for New, bound to Alt+N unless `options.keys` says otherwise. |
| `useOpenCommand(id, label, run, options?)` | The same for Open, on Mod+O. |
| `useSaveCommand(id, label, run, options?)` | The same for Save, on Mod+S. |
| `FILE_KEYS` | `{ new, open, save }`, the three key specs. New is off Mod+N because every browser keeps that, with Shift and with Alt, for a new window. |
| `FileCommandOptions` | `CommandOptions` with `keys?` that may be `null` (binds none). Left out, the `FILE_KEYS` entry binds under binding id `<id>.key`. |
| `FileRun` | `(params?: Readonly<Record<string, unknown>>) => void`: what the command runs, handed its invocation's params. |
| `downloadBlob(blob, filename)` | Downloads `blob`, re-exported from `@weasel-js/storage`. Each character a file system would refuse is replaced by `-`. |
| `pickFile(accept)` | Opens a hidden file input and resolves the chosen `File`, or `null` on cancel. Without a user gesture it resolves `null` at once, with a warning. From `@weasel-js/storage`. |
| `downloadExport(write, options?)` | Runs an export and downloads its `ExportedFile` (`{ blob, name }`). `write` is handed `warn` to collect what the file could not carry; the warnings are told in one toast once the file downloads. A `write` that throws or rejects downloads nothing and raises a danger toast with its message. Resolves whether the file downloaded. |
| `DownloadExportOptions` | `warningsId?` (`'export-warnings'`), `failure?` (`'The file was not exported'`, the failure toast's title). |
| `describeFileWarnings(did, warnings)` | `{ title, description }`: the count of distinct warnings (`Opened with 2 warnings`) and the first three, then `and N more`. |
| `reportFileWarnings(did, warnings, id)` | That as a warning toast under `id`, which the next report replaces. Nothing for no warnings. |
| `FileDeed` | `'Opened' | 'Imported' | 'Saved' | 'Exported' | 'Copied'`. |

The file commands take their id and label from the app; the package fixes only the keys. What an export writes is
[§9.2](../09-data-in-and-out/02-export.md).

## Clipboard

The clipboard actions, the `clipboard` dep, and the wire format are
[§6.5](../06-editing/05-clipboard-duplicate-and-delete.md). The editor adds Copy and Paste for an app whose own
document, not a scene, owns its nodes.

| Name | Meaning |
|---|---|
| `useDocClipboard(options)` | `useClipboard` over the app's `copy` and `paste`, with `clipboard.copy` and `clipboard.paste` registered on the `ActionsProvider` in scope, in group `clipboard`. Returns the `ClipboardDep`. `paste` writes to the document, so it undoes the way the document undoes; no scene ops are dispatched. |
| `DocClipboardOptions<TItem>` | `UseClipboardOptions<TItem>` and `commands?: { copy?, paste? }`, each a `DocClipboardCommandOptions` (`label?`, `keys?` with `null` binding none, `icon`, `group`, `tags`). |
| `DOC_CLIPBOARD_ACTIONS` | `{ copy: 'clipboard.copy', paste: 'clipboard.paste' }`: the kit's own ids, so a menu naming them finds these. |
| `DOC_CLIPBOARD_KEYS` | Mod+C and Mod+V, binding ids `clipboard.copy.key` and `clipboard.paste.key`. |
| `describePasteOmissions(omitted)` | `{ title, description }` for the shapes a paste left out (`PasteOmission[]`): `N shapes were not pasted` and each reason once. |
| `reportPasteOmissions(omitted)` | That as a warning toast under id `paste-omitted`, which the next one replaces; nothing for an empty list. |

Copy is enabled while the selection is not empty and `copy` returns at least one item; Paste while the clipboard
holds something, landing at its `world` param when given. A canvas under `useDocClipboard` leaves out the
`clipboard` feature, which registers the same ids.

## Pages

A document is **Continuous**, with no pages, or **Pages**, where core's page run holds a page node per page
([§3.10](../03-the-scene/10-pages.md)). **Paging** is a view setting, not part of the document: `'continuous'` lets
the view move freely across pages, and `'single'` settles it onto one page at a time.

### `usePages` { .react }

`usePages(scene, view, dims, setView, options?)` returns `DocPages`, read from the scene's page nodes and
re-rendering only when the placed pages change. Each edit is one of core's page edits, in one undo entry, moving
what is on a page with it. `setView` is a `ViewSink`: a setter, or a view dep whose `animate`, when present, animates
going to a page and the settle.

| `UsePagesOptions` | Default | Meaning |
|---|---|---|
| `paging` | `'continuous'` | Passed to `usePageSettle`. |
| `padding` | `24` | What fitting the view to a page leaves around it, in screen pixels. |
| `minScale` | `0.1` | The smallest scale that fit may zoom out to. Give `usePageFit` the same one. |
| `firstPage` | `DEFAULT_PAPER`, portrait | The size `add` gives the first page of a scene without any. |

| `DocPages` member | Meaning |
|---|---|
| `placed` | `readonly PlacedPage[]`. |
| `current` | The page the view shows most of, or `null` between pages or before the host is measured. |
| `shown` | `current`, else the last page that was while the view is between pages, else the first. |
| `goTo(id)` | Fits the view to the page. |
| `step(by)` | The page after (`1`) or before (`-1`) the one the view is on or was last on; the first page from a view never on one. |
| `add(options?)` | Adds a page after the one the view is or was last on, the same size, and goes to it; after the last page otherwise. A scene without pages gets its page run with the first. `options.make(place)` (`PagePlace`: `{ index, size? }`) adds a page of the app's own and answers its id. |
| `remove(id)` | Deletes the page, what is on it, what derives from that, and the sources an effect among them hid, as one undo entry labeled `Delete page`. Does nothing where `removable` says no. |
| `removable(id)` | `true`, `NotApplicable` for the last page or one the scene lacks, or `Locked` while the delete would take a locked node. |
| `move(id, index)`, `rename(id, name)`, `resize(id, size)` | Core's page edits. |

### Fitting and settling { .react }

| Name | Meaning |
|---|---|
| `usePageFit(workspace, fitKey, page, setView, { padding = 24, minScale = 0.1 }?)` | Fits `page` (at the world origin unless it has `x` and `y`) to the workspace on its first measured size and whenever `fitKey` changes, never on a later resize. With `page` `null`, the fit is `HOME_VIEW`. Returns the refit, of stable identity, for `viewport.recenter`. |
| `usePageSettle(pages, view, dims, setView, { paging, padding = 24, minScale = 0.1 })` | With `'single'`, `PAGE_SETTLE_MS` after the view last moved and never while a pointer is down, fits the view to the page it shows most of, or the nearest. A view zoomed in more than 1% past that page's fit is left to pan freely, unless it was fitted before the host resized. Does nothing with `'continuous'`. `usePages` calls it. |
| `PAGE_SETTLE_MS` | `150`. |
| `Paging` | `'continuous' | 'single'`. |
| `ViewSink` | `((view: View) => void) | { set(view): void; animate?(to: View): void }`. |

### Paper, grid, and tabs

| Name | Meaning |
|---|---|
| `usePaperLayer(pages, backgroundColor)` | A render layer (id `paper`, label `Paper`) filling each placed page with the background color, so the workspace stripes show outside them. Empty with no pages. The page nodes draw nothing themselves. |
| `PageSize` | `{ width, height }` in world units. |
| `usePageGrid(opts)` | `{ layer, source }`: a grid layer over the page while `visible`, and a grid snap source while `snap` is on, each `undefined` otherwise. Lines start at the page's corner, and with `pages` a shape snaps to the grid of the page it lands on; their colors contrast with `background` (`contrastLineColor` at 0.06, accents at 0.14, width 1). |
| `PageGridOptions` | `PageGridSettings` plus `page` (`PageSize & { x?, y? }`) and `background`. |
| `pageGridSchema` | The grid's settings as a prefs group titled `Grid`, to mount in the app's schema. `PageGridSettings` is its values. |

| `pageGridSchema` leaf | Kind | Default | Bounds and conditions |
|---|---|---|---|
| `visible` (Show grid) | boolean | `false` | |
| `spacing` (Grid density) | number, slider | `20` | 4 to 288, step 4, in CSS pixels; shown while `visible` or `snap`. |
| `accentEvery` (Accent every) | number | `5` | 1 to 20, step 1; shown while `visible`. |
| `snap` (Snap to grid) | boolean | `false` | |

The grid layer and snap source come from `@weasel-js/guides` ([§6.11](../06-editing/11-placement-aids.md)).

`<PageStrip>` draws the page tabs (`PageTabs` from `@weasel-js/ui`) under the workspace: press a tab to go to its
page, double-press to rename it, drag to reorder, and + to add one. It registers the page commands and the tab's
context menu, which runs them on that tab's page.

| `PageStripProps` | Default | Meaning |
|---|---|---|
| `pages` | | The `DocPages`. |
| `className` | none | |
| `aria-label` | `'Pages'` | |
| `onAdd` | `pages.add()` | What the + button does. |
| `onSetup` | none | Opens Page Setup on a page id. Given, Page Setup… is registered and leads each tab's context menu. |
| `ids`, `add`, `addLabel`, `beforeRemove` | | `PageCommandOptions`, below. |

### Page commands

`usePageCommands(pages, options?)` registers these on the nearest `ActionsProvider`; `usePageSetupCommand(pages,
open, ids?)` registers Page Setup. Delete Page and Page Setup act on `params.page`, else the shown page; routing's
`ActionParamSchema` declares `{ page?: string }` for `page.delete` and `page.setup`.

| `PageCommandIds` member | Default id | Label | Key | Enabled |
|---|---|---|---|---|
| `add` | `page.add` | `Add Page` (`addLabel`) | none | Always |
| `remove` | `page.delete` | `Delete Page` | none | `pages.removable` of the target |
| `setup` | `page.setup` | `Page Setup…` | none | The target page is in the document |
| `next` | `page.next` | `Next Page` | Page Down (`page.next.key`) | Always |
| `previous` | `page.previous` | `Previous Page` | Page Up (`page.previous.key`) | Always |
| `tabMenu` | `page.tab` | | | The tab's context menu id. |

| Name | Meaning |
|---|---|
| `PAGE_COMMANDS` | `pageCommandsFor('page')`. |
| `pageCommandsFor(prefix)` | The ids under `prefix`, so two editors' page commands can share a registry. |
| `PageCommandOptions` | `ids?`, `add?` (runs in place of adding a blank page, such as opening a dialog), `addLabel?`, `beforeRemove?(id)` (runs once the delete is sure, such as leaving an open mode so its work keeps an undo entry of its own). |
| `pageTabMenusFor(ids?, { setup? }?)` | The tab menu: Page Setup when `setup`, then Delete Page, its items handed `params.page`. |
| `pageMenuFor(ids?, { setup? }?)` | `MenuRuns` for the menu bar's `page` title: `setup` (when asked), `edit` (add, delete), and `go` (previous, next). |

### Paper sizes

Every size is portrait, in world units at 96 per inch. The keys are what saved documents and exported SVGs carry,
so they never change.

| `PAPERS` key | Label | Width | Height |
|---|---|---:|---:|
| `letter` | US Letter | 816 | 1056 |
| `legal` | Legal | 816 | 1344 |
| `tabloid` | Tabloid | 1056 | 1632 |
| `a4` | A4 | 794 | 1123 |
| `a3` | A3 | 1123 | 1587 |

| Name | Meaning |
|---|---|
| `DEFAULT_PAPER` | `'letter'`. |
| `Paper<K>`, `PaperKey` | `{ key, label, width, height }`; the union of `PAPERS`' keys. |
| `papersFor(keys)` | The papers of `keys`, in that order: the list an app offers. Every lookup below takes such a list, or none for `PAPERS`; a list of other keys has to be passed for its keys to type the answer. |
| `isPaperKey(value, papers?)` | Whether `value` is one of their keys. |
| `paperSize(key, orientation = 'portrait')` | The paper's size turned. |
| `Orientation`, `orientationOf(size)`, `withOrientation(size, orientation)` | `'portrait' | 'landscape'`; landscape when wider than tall; `size` with its long side turned that way. |
| `paperSetupOf(size, papers?)` | `PaperSetup` (`{ paper, orientation, width, height }`): one of the papers either way up, else `paper: 'custom'`. |
| `paperKeyOf(size, papers?)` | The paper whose portrait size `size` is, else `null`: for a document recording a key and not an orientation. |
| `paperOptions(papers?)` | `{ value, label }[]` for a select or a menu. |
| `CUSTOM_PAPER` | `{ value: 'custom', label: 'Custom' }`. |

## Rulers and snapping toggles

`useEditorRulers(options)` gives an editor's rulers and the guides dragged off them, built on
`@weasel-js/guides` ([§6.11](../06-editing/11-placement-aids.md#rulers)). The guides live as long as the component; a
document does not save them.

| `EditorRulersOptions` | Meaning |
|---|---|
| `settings`, `setSettings` | A `rulersSchema` group's values as the app's prefs hold them, and their setter. |
| `root`, `lengths`, `origin`, `size` | `RulersOptions`' members. `root` and `lengths` are kept by identity, so pass constants. |

| `EditorRulers` member | Meaning |
|---|---|
| `visible` | `settings.visible`. |
| `toggle()` | Writes `settings` with `visible` flipped. |
| `rulers` | The `Rulers` while shown, else `null`: install its `contribution` on the canvas and draw `<Rulers>` over it. |
| `layer` | The guides, drawn whether or not the rulers are shown. |
| `snapSource` | Snaps to the guides; hand it to the canvas's snapping. |

The package registers no snapping or rulers command. It gives the toggle functions, the snap sources
(`useEditorRulers`, `usePageGrid`), and the key, `SNAPPING_KEY`; the app registers the commands, as `apps/draw` does
with `view.snapping` in `apps/draw/src/appCommands/actions.tsx`. Snapping itself is
[§5.18](../05-input/18-snapping.md).

## Other pieces { .react }

| Name | Meaning |
|---|---|
| `TextEditDepPublisher` | `{ edit: UseSceneTextEditReturn }`: publishes the app's text-edit session as the `textEdit` dep (`startEdit`, `textAt`, `isTextNode`), for a host whose `useSceneTextEdit` container does not hold the canvas. Mount it as a child of `<SceneCanvas>`: the dep registry is last-write-wins, and a child's registration runs after the canvas's stub. |
| `useHoldContentUnderChrome(chromeRef, setView, rows)` | Keeps what the canvas shows still while a strip of chrome above the workspace grows or collapses, by panning the view by the strip's change in height, in the commit that changes `rows`. A height change with no change to `rows`, such as a row wrapping, is taken without a pan. |
| `useMachineFontOutlines({ enabled, onRefused? })` | Turns `@weasel-js/font`'s machine-font outlines on and off with `enabled`. The switch that turns it on is the user gesture the permission prompt needs. A refusal calls `onRefused` for the latest switch-on only; any other failure is a `console.warn`. |

## What needs React and a DOM

The hooks, `EditorShell`, `EditorPrefsDialog`, `PageStrip`, `PublishEditorTools`, and `TextEditDepPublisher` need
React. These call no React, though the package still takes it as a peer: `editorMenuBar`, `menu`, `menuRun`,
`EDITOR_MENU_TITLES`, `EDITOR_CONTEXT_MENUS`, the key constants, the paper helpers, `pageGridSchema`,
`pageCommandsFor`, `pageMenuFor`, `pageTabMenusFor`, the snapshot readers, `readStored`, `writeSession`,
`openSessionRecords`, `savedAtOf`, `describeFileWarnings`, and `describePasteOmissions`. `downloadBlob`, `pickFile`,
and `downloadExport` need a DOM; the `report…` functions, `downloadExport`, and `sessionSaveReporter` raise toasts
through `@weasel-js/ui`'s `Toast`.

## Read from

`packages/editor/package.json`, `README.md`, and `src/index.ts`; `src/EditorShell.tsx`, `shortcutSheet.tsx`,
`editorCommands.ts`, `menuBar.ts`, `contextMenus.ts`, `editorPrefs.tsx`, `ui-kit-settings.d.ts`,
`useSessionPersistence.ts`, `useAutosave.ts`, `sessionStore.ts`, `openSessionRecords.ts`, `snapshot.ts`,
`sessionSaveNotice.ts`, `fileCommands.ts`, `fileWarnings.ts`, `downloadExport.ts`, `useDocClipboard.ts`,
`pasteOmissions.ts`, `usePages.ts`, `usePageFit.ts`, `usePageSettle.ts`, `paper.ts`, `paperLayer.ts`,
`usePageGrid.ts`, `PageStrip.tsx`, `pageCommands.ts`, `useEditorRulers.ts`, `TextEditDepPublisher.tsx`,
`useHoldContentUnderChrome.ts`, and `useMachineFontOutlines.ts`. Also `packages/storage/src/fileIO.ts`,
`packages/core/src/WeaselProvider.tsx` (doc comment), `packages/devtools/src/mount.tsx` (`ShellDevtools`),
`packages/ui/src/components/ShortcutSheet/shortcutSheetCommand.ts`,
`packages/editing/src/clipboard/useClipboard.ts` (`UseClipboardOptions`), and
`apps/draw/src/appCommands/actions.tsx` (2026-12-13).
