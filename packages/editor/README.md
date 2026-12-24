# @weasel-js/editor

The frame and glue a weasel editor app needs around its canvas: a shell with
the kit's providers, command keys that work before any canvas is pressed, a
menu bar, a topbar, and a preferences dialog; saving the document as it changes
and restoring it on reload, opening and saving files, a document of several
pages, fitting the view to a page, and the page's paper and grid.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/editor).

## Install

```sh
npm install @weasel-js/editor
```

It takes `@weasel-js/core`, `editing`, `font`, `guides`, `prefs`, `prefs-schema`,
`text-tools`, and `ui`, and React, as peers.

## What is in it

| Area | Exports |
|---|---|
| Shell | `EditorShell`, `PublishEditorTools`, `usePublishEditorTools`, `useHoldContentUnderChrome`, `EDITOR_ACTIONS`, `EDITOR_PREFS_KEY`, `SNAPPING_KEY`, `useEditorKeys`, `EDITOR_CONTEXT_MENUS`, `EDITOR_CONTEXT_MENUS_CONTRIBUTION` |
| Preferences | `useEditorPrefs`, `useOpenPrefs`, `EditorPrefsDialog` |
| Menu bar | `editorMenuBar`, `menu`, `menuRun`, `EDITOR_MENU_TITLES` |
| Session | `useSessionPersistence`, `useAutosave`, `readStored`, `writeSession`, `isUnreadableKey`, `sessionSaveReporter`, `openSessionRecords`, `savedAtOf` |
| Snapshots | `docFromSnapshot`, `nodeSpecsFromSnapshot`, `adoptSnapshotPages`, `snapshotRebuildsTree` |
| Clipboard | `useDocClipboard`, `describePasteOmissions`, `reportPasteOmissions`, `DOC_CLIPBOARD_ACTIONS`, `DOC_CLIPBOARD_KEYS` |
| Files | `downloadBlob`, `downloadExport`, `pickFile`, `describeFileWarnings`, `reportFileWarnings` |
| File commands | `useNewCommand`, `useOpenCommand`, `useSaveCommand`, `FILE_KEYS` |
| Pages | `usePages`, `usePageSettle`, `PAGE_SETTLE_MS`, `usePageFit`, `usePaperLayer`, `usePageGrid`, `pageGridSchema`, `useEditorRulers` |
| Page commands | `PageStrip`, `usePageCommands`, `usePageSetupCommand`, `PAGE_COMMANDS`, `pageCommandsFor`, `pageMenuFor`, `pageTabMenusFor` |
| Paper | `PAPERS`, `DEFAULT_PAPER`, `papersFor`, `paperSize`, `paperSetupOf`, `paperKeyOf`, `isPaperKey`, `paperOptions`, `CUSTOM_PAPER`, `orientationOf`, `withOrientation` |
| Text editing | `TextEditDepPublisher`, `useMachineFontOutlines` |

```tsx
<EditorShell
  prefs={{ schema: PREFS, storage: localStorageAdapter, prefix: 'myapp.prefs/' }}
  menus={{ file: { save: menuRun({ save: 'file.save' }) }, edit: { history: menuRun({ undo: 'undo', redo: 'redo' }) } }}
  topbar={<MyToolbar />}
>
  <MyWorkspace />
</EditorShell>
```

`EditorShell` mounts the kit's providers where none is in scope, and a
dispatcher that runs the keys of the commands registered on its registry while
no canvas holds the keys; once a canvas on that registry does, the canvas runs
them, and a key a keymap open on the canvas holding the keys binds goes to that
keymap first. Given `prefs`, it registers `editor.preferences` (Mod+,) to open the
preferences dialog; it registers `shortcuts.show` (Shift+/) to open the keyboard
shortcut sheet unless `shortcuts={null}`; and it draws the menu bar from `menus` on its own row, or, with `menuBar="inline"`,
hands it to a `topbar` function to place. Given `prefs` too, the bar is drawn over
the preferences store, so a row aliasing a preference reads and writes it there.

Every `<SceneCanvas>` in the shell gets the editor's context menus:
`editor.selection` on a right-click on the selection (Cut, Copy, Paste,
Duplicate, Delete; Group, Ungroup; Bring Forward, Bring to Front, Send Backward,
Send to Back) and `editor.canvas` on empty canvas (Paste, Select All; Undo,
Redo). An item whose action the canvas does not register drops out. To add to
one, contribute a `MenuDef` with the same id on a canvas `ambient` entry; its
sections follow the editor's, after a separator. To replace them, pass
`contextMenus={false}` and contribute your own.

In a development build every canvas in the shell also registers with the
devtools hook, for the devtools panel and the browser extension
(`ShellDevtools`, from `@weasel-js/devtools/mount`; production bundles never
load the hook). `devtools={false}` turns that off, and `true` keeps it in
production; an app that provides `devtoolsOff` above the shell turns it off
there and in every other shell under it.

```ts
const enter = pref.group('', { path: pref.action('enterPathEdit') });
const ambient = [{
  id: 'myapp.menus', eligibility: { always: true },
  menus: [{ id: 'editor.selection', when: { bodyTarget: 'selected-body' }, menu: pref.group('', { enter }) }],
}];
```

## Saving the session

The session hooks keep the document in `localStorage` unless they are given a
`RecordCache` from `@weasel-js/storage` to keep it in instead.
`useSessionPersistence` saves the scene and its undo stack 300 ms after each
change, and at once when the page goes away or turns hidden; on mount it
restores the undo stack. The scene itself is read before the scene is made,
and handed to `useScene`:

```tsx
function loadSaved() {
  return readStored('myapp:scene', (value) => {
    const json = decodeSnapshot(value);
    if (!isSerializedScene<Data, Layer, RectPose>(json)) throw new Error('not a saved document');
    return { initial: nodeSpecsFromSnapshot(json), doc: docFromSnapshot(json) };
  }, () => ({ initial: [], doc: undefined }));
}

function useDocument() {
  const [saved] = useState(loadSaved);
  const scene = useScene<Data, Layer, RectPose>({ systemLayers, initial: saved.initial, ...(saved.doc && { doc: saved.doc }) });
  useSessionPersistence(scene, { sceneKey: 'myapp:scene', historyKey: 'myapp:history' });
  return scene;
}
```

An entry is a value JSON reads back as itself, so every adapter keeps it
exactly: `readStored` hands its reader the value, not text. The scene and its
undo stack are written through core's `encodeSceneDocument`, the stack paired
with the scene, and the snapshot readers here take a snapshot core's
`decodeSnapshot` has decoded (`docs/scene-serialization.md`). On mount the stack
is restored only onto the scene it was saved beside (`restorePairedHistory`):
one beside a scene that loaded otherwise, rebuilt, migrated, unreadable or
replaced, is dropped.

To keep the session in IndexedDB, which holds far more than `localStorage`'s
few megabytes (a document with a few embedded photos passes that), open the
records before the scene is made, and pass them to every call. Their reads are
synchronous once open, and the keys are the records' names. `openSessionRecords`
opens them, moving across a session `localStorage` holds when its scene was
saved later (by the `savedAt` stamp `useSessionPersistence` writes), and resolves
`undefined` where IndexedDB will not open, so the app goes on in `localStorage`:

```tsx
const records = await openSessionRecords({
  storage: indexedDbAdapter, prefix: 'myapp:', primaryKey: 'scene', dependentKeys: ['history'],
});

function loadSaved() {
  return readStored('scene', readScene, () => ({ initial: [], doc: undefined }), records);
}
// …
useSessionPersistence(scene, { sceneKey: 'scene', historyKey: 'history', records });
```

`useAutosave` and `writeSession` take `records` too. A save removes the undo
stack before it writes the scene and writes the stack once the scene has
landed, so storage that writes each record on its own never holds a stack
beside a scene it was not saved with, even when the page goes away partway.
When the scene's write fails, the scene and stack are put back as they were.
`onSaved` hears each save once its entries have landed or failed.

An entry `readStored` cannot read is kept aside under `<key>:unreadable`, in
the same records, rather than lost to the next save. Until that copy has
landed, `writeSession` and `useAutosave` neither write over nor remove `<key>`:
each save tries the copy again first and answers false while it will not save,
so `onSaved` hears the failure. Once it lands, saves go through as usual.
`writeSession` removes a document given `undefined` for its value, under the
same rule.

## Pages

A document is in one of two modes, read from its scene: **Continuous**, with no
pages, or **Pages**, where core's page run is a root holding one page node per
page, and what is on a page is that node's child, clipped to it. `usePages`
reads the page nodes and edits them through core's page edits; its `add()` on a
Continuous scene creates the page run, so the first page added makes the
document paged. `usePaperLayer` draws each page's paper, and `usePageFit` fits
the view to a page, or to the world origin when there is none.

`usePageGrid` gives the grid over a page: a layer while it is shown and a snap
source while snapping to it is on. Its settings are `pageGridSchema`, a prefs
group to mount in the app's schema, and its options are that group's values
plus the page and its fill:

```tsx
const SCHEMA = pref.group('Preferences', { view: pref.group('View', { grid: pageGridSchema }) });

const [grid] = usePrefGroup(store, 'view.grid');
const { layer, source } = usePageGrid({ ...grid, page, pages: pages.placed, background });
```

Whether content may sit off every page, on a **pasteboard**, is the page run's
`pasteboard` flag in core (`createPageRun(scene, pages, { pasteboard: true })`).
It is off by default, and then nothing is left outside a page.

`<PageStrip pages={pages} />` draws the page tabs under the workspace and registers the page commands: Add Page,
Delete Page (on a tab's context menu too), and Next and Previous Page on Page Down and Page Up. Their ids are
`page.*` unless `ids={pageCommandsFor('myapp.page')}` names a prefix of the app's own; `onSetup` adds Page Setup…,
and `pageMenuFor(ids)` is the menu bar's Page menu. Paper sizes come from `PAPERS`, under keys a saved document can
carry; an app offering fewer passes `papersFor(['letter', 'a4'])` to the lookups.

**Paging** is a view setting, not part of the document. `usePages(..., { paging })`
takes `'continuous'` (the default), where the view moves freely across pages,
or `'single'`, where `usePageSettle` brings the view to rest fitted to one page
150 ms after it last moved, never while a pointer is down; a view zoomed in past
the page's fit pans freely and is left alone. Pass a view dep with `animate` as
the view setter and going to a page, and the settle, animate.

A snapshot saved while a scene's pages were its `core:pages` document value
loads with them as page nodes: `nodeSpecsFromSnapshot` converts it through
core's `adoptLegacyPages` (pass the scene's `descriptor` and, off the rigid
composition, its `composition`), `docFromSnapshot` leaves the value out, and the undo stack saved beside it
no longer pairs with the scene, so `useSessionPersistence` drops it.
