# 52. WeaselDraw: a general vector editor

The rest of the book reads apps built on weasel, for the decisions that shaped each. The player in Chapter 51 left
almost everything out; the first app here takes almost everything in. WeaselDraw (`apps/draw`) is the repository's
general vector editor: shapes, paths, and text on pages, saved as SVG files and kept between visits in the browser. It
runs one `<SceneCanvas>` inside the editor frame.

One decision runs through it: where the kit has a mechanism, the app uses it, and what the app writes is the values to
put in it. This chapter follows that decision through the canvas, the documents, the commands, and the preferences,
and ends with the code that was left over. Every passage quoted is the app's own source.

Its parts, and the chapters that taught what each is built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| The document | `drawDocument.ts`, `App.tsx` | `useScene` with two layers, a registry of derive functions, and `useSelection` | [5](05-the-scene-tree.md), [8](08-selection-and-groups.md), [25](25-nodes-that-follow-other-nodes.md) |
| The canvas | `Workspace.tsx`, `drawFeatures.ts` | One `<SceneCanvas>` with three presets | [17](17-presets-and-contributions.md) |
| The tool palette | `Editor.tsx` | The packages' tool sets | [16](16-tools.md) |
| Commands and keys | `appCommands/`, `fileCommands.ts`, `constraintKeys.ts` | Actions, deps, and `tune` | [9](09-actions.md), [10](10-deps-and-the-adapter.md), [13](13-bindings-and-the-dispatcher.md) |
| Copy and paste | `Toolbar.tsx`, `Workspace.tsx` | The `clipboard` dep and `ingestion` | [27](27-clipboard-drop-and-paste.md) |
| Menus | `menuBar.ts`, `menus.ts` | `editorMenuBar` runs and the shell's context menus | [28](28-menus-and-commands.md), [32](32-the-editor-frame.md) |
| Modes | `modality/` | `useModeMachine` with `DEFAULT_MODES`, scoping, and the entered group | [29](29-modes-and-capabilities.md) |
| Preferences | `prefs.ts`, `drawPrefsDialog.tsx` | One prefs store, with the packages' schemas inside it | [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md) |
| Toolbars and panels | `surfaces/` | Prefs schemas drawn as bars, panels, or menus | [21](21-one-schema-every-surface.md), [30](30-the-ui-kit.md) |
| The frame and the session | `Editor.tsx`, `openSession.ts`, `useSessionPersistence.ts` | `<EditorShell>` and session records in IndexedDB | [32](32-the-editor-frame.md) |
| Files and export | `saveSvg.ts`, `openSvg.ts`, `exportPage.ts` | SVG in and out, and the export registry | [27](27-clipboard-drop-and-paste.md), [40](40-export-and-rendering-off-screen.md) |
| Recording | `recording/` | `@weasel-js/replay` | [50](50-devtools-debugging-and-tests.md) |

[In this repository](reference/16-apps/01-in-this-repository.md#weaseldraw-appsdraw) lists the app's entry and every
package it imports.

## What it takes whole

**The presets.** Every behavior on the canvas comes from a preset ([Chapter 17](17-presets-and-contributions.md)). The
app names them once, in a module of their own:

```ts
--8<-- "draw/src/drawFeatures.ts"
```

`presets.draw` turns on the kit's editing. Path-tools' preset brings every family that package ships, from the pen and
path edit to its warps and constraints, and text-tools' brings text. A fourth joins while the "Spacing hints"
preference is on: `useSpacingHints` answers `createSpacingHintsPreset` from `@weasel-js/guides`, or nothing. A preset
turned off is a preset left out of the list, so a preference can switch a whole feature without the app knowing what
the feature binds.

**The tools.** WeaselDraw defines no tool of its own; `defineTool` is called nowhere in its source. It asks for the
kit's tools by set, takes the tools that path-tools and text-tools build with hooks, and adds three more from
packages: measure's `useMeasureTool`, and editing's `useEyedropperTool` and `useOpacityScrubTool`. The canvas's props
show all of it, along with the overrides the next section reads:

```tsx
--8<-- "draw/src/Workspace.tsx:scene-canvas"
```

`defaultTools` asks for built-ins by set, and `tools` adds the tools built by hooks ([Chapter 16](16-tools.md)).
The palette is grouped by the packages' tool sets, so a tool a package adds to a set turns up in it. It is handed the
mode registry with `ineligible="hide"`, so a tool the open mode does not allow leaves the palette
([Chapter 29](29-modes-and-capabilities.md)).

**The modes.** `useModality` makes one machine on the scene with `useModeMachine` and `DEFAULT_MODES`: the app runs
every mode the modes package ships, and defines none. Of the machine's options it sets only `journalSoftModes`, and
that one it leaves to the user: the "Undo inside a mode" preference decides whether a mode's edits land on the
history as one step or each as its own.

**The frame.** `Editor.tsx` mounts `<EditorShell>` ([Chapter 32](32-the-editor-frame.md)) with the app's store,
menus, and dialog. The page strip and the page and session hooks come from the frame too.

What it leaves out is what a drawing does not need. It imports none of `animator`, `audio`, `diagram`, `kernel3d`,
`minimap`, `plot`, or `simulation`, and it creates no editing sessions
([Chapter 38](38-documents-and-editing-sessions.md)): its document is one scene with one history.

## Where it overrides

Taking behavior whole works only if the app can still change it. The rule from
[Chapter 10](10-deps-and-the-adapter.md) is that an app changes what a kit action does by sourcing what the action
reads, never by replacing the action. WeaselDraw does that for the clipboard and for path edit's aids, and makes
its other changes through props the canvas offers for them.

**The clipboard.** The kit's copy, cut, and paste actions call the `clipboard` dep, and the kit sources none
([Chapter 27](27-clipboard-drop-and-paste.md)). The app builds one from `useClipboardOps` in its toolbar and
publishes it:

```tsx
--8<-- "draw/src/Toolbar.tsx:clipboard-dep"
```

The options it gives `useClipboardOps` are where the app differs. `produceFlavors` adds the copy as SVG, under
`image/svg+xml` and as `text/plain`, so it pastes into other drawing programs. `pasteInto` reads the `insertInto`
dep, so the Paste button lands a copy in the entered group. What comes in from outside follows the same idea: through
the canvas's `ingestion` prop, a dropped or pasted SVG file is unpacked into nodes by `unpackSvgFiles` rather than
kept as one image.

**Which aids path edit shows.** Path edit draws aids over an open path: direction marks, a curvature comb, poise lines,
and fillet widgets. Each is a piece of chrome whose rule the `chromeRules` dep holds, and the kit's `pathEdit.show.*`
toggles write it. WeaselDraw wants those toggles remembered, so it makes them preferences, by sourcing the dep from a
contribution:

```ts
--8<-- "draw/src/usePathOverlays.ts:prefs-chrome-rules"
```

An id that is one of path edit's aids reads and writes the View preferences' Path editing group; any other id goes
to `below()`, the canvas's own source. The View menu's rows for the aids are the same `pathEdit.show.*` actions, so
the menu, the preferences dialog, and the canvas agree without the app writing a toggle.

**The rest are props and values.** Path-tools' constraint actions ship with no keys, so `tune={DRAW_TUNE}` gives them
Alt+Shift keys ([Chapter 13](13-bindings-and-the-dispatcher.md)). `routing={DRAW_NODE_ROUTING}` gives each path effect
a routing kind of its own, by which the Properties panel titles it ([Chapter 21](21-one-schema-every-surface.md)).
`geometry={{ picking: 'shape' }}` picks on a shape's drawn outline, so a click on the notch of a star reaches what is
behind it ([Chapter 18](18-picking-affordances-and-cursors.md)). And a new shape is filled with `INITIAL_FILL`, a
blue, because the kit's white default would not show on a white page.

## Documents, commands, and prefs

### Documents

A drawing is one scene with two layers, one for content and an annotation layer that holds measurements. It is made
over `DRAW_REGISTRY`, the derive functions for group bounds, symmetry copies, and the kit's path effects, so a
document holding any of them saves and opens again ([Chapter 25](25-nodes-that-follow-other-nodes.md)). It is kept in
two places, for two different purposes.

**The session** is for coming back tomorrow. Between visits the drawing lives in IndexedDB, opened by the frame's
`openSessionRecords`, which moves a newer session across from `localStorage` and leaves it there when IndexedDB will
not open. The scene is built from those records, and they can be read synchronously only once they are open. So the
entry waits on them before the app renders at all, rather than painting a starter drawing and replacing it:

```tsx
--8<-- "draw/src/main.tsx:session-opened"
```

From then on the frame's `useSessionPersistence` keeps the session up to date, under the app's keys. A session that is
missing or that cannot be read opens as one page with a rectangle labeled Welcome.

**The file** is for keeping, and for other programs. Save writes every page as one SVG through `exportDocumentSvg`, and
Open reads one back through `parseSvg` and `svgNodesToKitDrafts`, so the document's durable form is a format any
browser can show. Files written before the kit's SVG package had its own vocabulary for scenes still open:
`svgLegacy.ts` rewrites draw's old `wd:` attributes into the kit's.

New replaces the drawing, but it does not throw it away. It is an undoable command, with a variant for each paper size:

```ts
--8<-- "draw/src/fileCommands.ts:new-command"
```

Replacing the pages and the background runs in one batch named "New document", so Undo brings the old drawing back.
The filename lives outside the history, and is not restored.

**Export** is for everything else. `registerDrawExports` adds SVG and PDF to `@weasel-js/export`'s PNG, and the File
menu's Export row lists every format registered, read live ([Chapter 40](40-export-and-rendering-off-screen.md)).

### Commands

Every command in WeaselDraw is an action, whether the kit defined it or the app did, so a button, a menu row, the
command palette, and a key all run the same thing, and a button shows the shortcut that fires it. The kit's
actions come from the presets. The app's own are the toggles for the grid, snapping, rulers, the bounded view,
symmetry, and each toolbar and panel, and Commands, which opens the palette on Mod+K. They need the app's state, and
an action reads what it needs through deps, so each reads one dep the app defines, `appCommands`
([Chapter 10](10-deps-and-the-adapter.md)). One contribution carries the actions, the dep's source, and the app's
context menus:

```ts
--8<-- "draw/src/appCommands/index.ts:app-commands-contribution"
```

`watch` tells the canvas when the state `read` returns has changed, so a toggle's button redraws. The file commands
are registered from the toolbar through the frame's `useNewCommand`, `useOpenCommand`, and `useSaveCommand`, which
bind Alt+N, Mod+O, and Mod+S unless told otherwise.

**Menus.** The menu bar is the frame's `editorMenuBar` over runs of action rows the app files under File, Edit,
Arrange, and View (`menuBar.ts`, [Chapter 32](32-the-editor-frame.md)). The shell draws it, and `menuBar="inline"`
hands it to the app's `topbar` function, which puts it first in the toolbar's row. The context menus on the canvas are
the shell's two, with one addition, and the rows of the Layers panel have menus of their own:

```ts
--8<-- "draw/src/menus.ts:selection-menu"
```

A menu filed under the id of the shell's selection menu adds its sections after the shell's rather than replacing
them. Here it adds the `enterPathEdit` and `enterTextEdit` actions while the press is on a selected body. A node's row in
the Layers panel opens the same menu, with those rows ([Chapter 28](28-menus-and-commands.md)).

### Preferences

Most of what the sections above left to the user is a preference, and one store holds them all, over `localStorage`,
one record per leaf ([Chapter 20](20-schemas-and-stores.md)). Its schema is mostly other packages' schemas set in the
app's groups. The View group holds `pageGridSchema` from the editor frame, `rulersSchema` from guides,
`symmetrySchema`, and path-tools' `pathEditAidsSchema`, and the Loupe group is `loupePrefsSchema` from
`@weasel-js/hud`. The Tools group is `toolOptionsPrefs` over every tool that has options, and `drawToolOptionValues`
hands the canvas `prefsToolOptionValues` over that group, so a tool's options are preferences and survive a reload
([Chapter 21](21-one-schema-every-surface.md)).

The schema adds two leaf kinds of its own. A `registry-enum` leaf picks from a registry at run time, as the last-used
tool picks from the canvas's tools, and a `data` leaf holds a value other code owns, such as the toolbar layout. Each
has a validator in the store, and a renderer in the preferences dialog through `<EditorShell prefsDialog>`. A schema
that has lived this long has also changed shape, so the store opens with the app's `MIGRATIONS`, each taking stored
records one version forward.

**The chrome is drawn from schemas**, too. That is [Chapter 21](21-one-schema-every-surface.md)'s rule carried to the
app's own toolbars and panels. A person may want the alignment buttons as a toolbar, a panel, or a menu, and writing
each control three times would let the three drift apart. So every toolbar and panel but the tool palette and the
status bar is a **surface asset**: a prefs schema with the surfaces it may be drawn on.

```ts
--8<-- "draw/src/surfaces/types.ts:surface-asset"
```

The Arrange asset, for one, is a group of `pref.actions` runs, by registry group. Drawn as a bar it goes through the
kit's `PrefsBar`, as a panel through `PrefsForm` inside a `SidebarPanel`, and as a menu through `BarMenu`, each with a
switch to the other surfaces. Which surface each asset is on, and whether its panel is hidden or collapsed, is the
`ui.surfaces` preference, so the layout a person chooses is kept like any other setting.

## What stayed in the app

An app this close to the kit raises the question of what is left. The repository keeps a list, `docs/retained.md`, of
code the app holds that a package might have taken, each item looked at and kept on purpose. Every one is a value, or a
history only this app has, set on a mechanism a package already owns:

| What | Why it is the app's |
|---|---|
| `svgLegacy.ts`, `persistence.ts` (`migrateLegacyPaint`), `docPersistence.ts`, `sceneLoading.ts`, `surfaces/prefsMigration.ts` | Draw's own old formats, storage keys, and preference versions. What runs them is the packages': `readStored`, the session hook, and the prefs store's `migrations`. |
| `prefs.ts`, `surfaces/`, `constraintKeys.ts` | The app's schema, its chrome layout, and its choice of keys, written in the kit's types (`PrefGroup`, `ActionTunings`). |
| `useGrid`, `useRulers`, `useViewBounds`, `useSymmetry`, `useRightSidebarWidth` | Thin adapters from a preference to a hook or prop: the editor frame's `usePageGrid` and `useEditorRulers`, the canvas's `viewBounds`, `useSymmetrySession`, and the sidebar's resize handle. |
| `dev/registryProbe.tsx`, `dev/registryData.ts`, `dev/registryEntries.ts`, `dev/detail/` | Catalogs of draw's own registries, drawn by devtools' `RegistryBrowser` on a dev page. |
| `opacityScrub/OpacityHud.tsx` | A chip showing the percent `useOpacityScrubTool` returns. |
| `exportPage.ts` | File names and the PNG scale, over the frame's `downloadExport`, which WeaselChart shares. |
| `usePickColor`, the loupe's icons, the entered group's tint, `useModality`'s preference, the recorder's F9 key, the blue initial fill, the session keys | Choices of value: what a picked color does, a glyph, a color, which history Undo walks inside a mode, a key, a paint, and a name. |

`useGrid` shows the shape of an adapter: a preference group in, the frame's grid hook in the middle, and out the
layer, the snap source, and the toggles the app's commands call:

```ts
--8<-- "draw/src/useGrid.ts:use-grid"
```

Drawing the grid and snapping to it are `usePageGrid`'s, and the settings' schema is the frame's `pageGridSchema`;
the app owns where the setting is stored and which commands toggle it.
