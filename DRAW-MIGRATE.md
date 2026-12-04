# Draw migration: moving draw's generic code into the packages

This is a plan for the work, not a record of it. It lists every piece of `apps/draw/src` that belongs in the
engine or a subpackage, where each piece goes, and in what order. **Unbuilt as of 2026-12-03.** Retire each item
from this file as it merges, and delete the file once the last item lands (`CLAUDE.md` "Plans").

The survey behind it (2026-12-03) read every non-test file in `apps/draw/src` and searched `packages/` and
`apps/chart` for equivalents. Draw already runs on `@weasel-js/editor` for its shell, file commands, pages,
autosave, session store, and rulers, so nothing here is a port to editor wholesale. It is a list of pieces draw
grew on its own. Claims marked *(inferred)* were not checked in code; the rest were read.

## How the work runs

- **One worktree per phase** (`.worktrees/draw-migrate-<phase>`), merged to `main` through a batch
  (`CLAUDE.md` "Worktrees and the fleet"). Tests go to the fleet, never a local multi-file run.
- **A move is a move.** The package gets the code, its tests, and a story where it is a component; draw imports it,
  and draw's copy is deleted in the same change. Chart drops its duplicate in the same change too.
- **Fix what the move exposes.** Anything here that writes with `scene.add`, `scene.remove` or `scene.update`
  is rebuilt on ops as it moves, so it is undoable.
- **Each move is engine surface**, designed for any host (and for 3D where it applies, `CLAUDE.md` intro), not
  the minimum draw needs. Package lines follow "What gets its own package": runtime pieces never pull in authoring.
- **Changesets:** one per consumer-visible change, at its honest level (`docs/releasing.md` "Writing a changeset").
  A new export is `minor` with the `api` tag; a draw-only reshuffle gets none.

## Phase 1: code duplicated already

### 1a. Booleans and outlines adapters → editing and path-tools

- **Draw:** `booleansAdapter.ts` (72 lines), `outlinesAdapter.ts` (48), `adapterPublishers.tsx` (53).
- **Duplicate:** editing's default adapter, `packages/editing/src/deps/booleans.ts`
  (`useBooleansAdapterDepSource`). Draw overrides it only to add `getOutline`, so text can be a Pathfinder operand,
  and in doing so loses the kit's `storesEdits` and `pieceData` handling. A third outlines adapter is a path-tools
  test fixture, `packages/path-tools/src/shared/testing/outlineScene.ts`.
- **Do:** give editing's adapter `getOutline` through the scene's outline source, and give path-tools a default
  `createOutlinesAdapter` dep that the fixture then uses. Delete draw's three files.
- **Stays:** draw's `carriedData`, only if it really differs from `pieceData` *(inferred: check before keeping)*.
- **Done when:** draw publishes no booleans or outlines adapter of its own, and Pathfinder on a text node still
  works in draw.

### 1b. Page commands, page strip and paper sizes → editor

- **Draw:** `pages/pageCommands.ts` (48), `pages/DrawPageStrip.tsx` (30), `pages/drawPages.ts` (26),
  `paperSizes.ts` (25).
- **Duplicate:** `apps/chart/src/pages/pageCommands.ts` matches draw's apart from action-id prefixes and a Page
  menu (checked with `diff`). `apps/chart/src/pages/ChartPageStrip.tsx` is the same `PageTabs` and context-menu
  wiring. `apps/chart/src/pages/pageSizes.ts` is a superset of draw's paper list, with orientation. Editor
  hard-codes US Letter in `packages/editor/src/usePages.ts`.
- **Do:** editor gets `usePageCommands` (add, delete with an optional page param, next, previous, setup), a
  `PageStrip` component with a story, a paper catalog with orientation, and a Page menu runs helper. `usePages`
  takes its default paper from the catalog. `replacePages` and `onePage` go wherever Open can reach them, likely
  core's pages module *(inferred)*.
- **Stays:** each app's action-id namespace and which papers it offers.
- **Done when:** draw and chart both use editor's page commands and strip, and neither has its own.

### 1c. Dropping an empty text node when its edit ends → text-tools

- **Draw:** `useTextEditSession.ts` (65), its `discardIfEmpty`.
- **Duplicate:** chart's `dropEmptyEdgeLabel` in `apps/chart/src/ChartWorkspace.tsx`.
- **Do:** an option on text-tools' `useSceneTextEdit` that deletes, by op, a node left empty when its edit ends.
- **Stays:** the hookup to draw's mode machine.
- **Done when:** both apps use the option.

## Phase 2: fixes that ride on a move

### 2a. Opacity scrub → editing

- **Draw:** `opacityScrub/` (237): hold O and turn the wheel to scrub fill or stroke opacity.
- **Defect:** writes with `scene.update`, so a scrub is not undoable.
- **Do:** an editing action beside `setFillOpacity` and `setStrokeOpacity`, one undo step per scrub, its key a
  default binding. Tunables go on the last-operation panel as `Action.params`.
- **Stays:** nothing but the `draw.` id prefix, which goes.

### 2b. Release Compound Path → path-tools

- **Draw:** `releaseCompound.ts` (81): splits a compound path into one node per subpath, cutting per-anchor stroke
  widths and colors to match.
- **Defect:** uses `scene.add` and `scene.remove`.
- **Do:** a path-tools `path.releaseCompound` action on ops, in path-tools' tool and command sets.

## Phase 3: generic code with no package home

### 3a. Mode machine → `@weasel-js/modes`

- **Draw:** `modality/machine.ts` (202), `enterModeOn.ts` (24), `useModeId.ts` (10), `shortcuts.ts` (47),
  `pathEditHost.ts` (24), and their tests (about ten files).
- **What it is:** a mode registry plus per-mode undo journaling with commit, cancel and discard.
- **Partial version:** `@weasel-js/modes` has the registry and no machine; path-tools' `usePathEditMode` builds a
  bare registry of its own.
- **Do:** the machine goes to modes, which then depends on `@weasel-js/history`. History is base tier and needs only
  registry, so modes stays base. `shortcuts.ts` goes beside core's `createModeShortcutsContribution`.
  `usePathEditMode` moves onto the machine.
- **Stays:** `enteredGroup.ts` (its tint) and `useModality`'s prefs wiring.

### 3b. Input recording and replay → a new package

- **Draw:** `recorder.ts` (319), `replay.ts` (176), `recordingIO.ts` (142), `recording/session.ts` (111),
  `recording/contribution.tsx` (53), and about 1.1k lines of tests.
- **What it is:** records DOM pointer, wheel and key events with a scene snapshot, and replays them at recorded
  pace or as fast as possible. Not core's `scene/recorder.ts`, which records ops.
- **Do:** a new package (name it at the time; `@weasel-js/replay` is a placeholder). Its only weasel imports are
  `isEditableTarget` and `after`, so it stands alone, tier `other` or `plugin`. Authoring/dev side.
- **Stays:** `recording/useRecording.ts` (draw's snapshot revival and prefs) and the F9 key.

### 3c. Toolkit Builder inspector → devtools

- **Draw:** `dev/toolkit/*` (about 790), `dev/resolutionInput.ts` (157), `dev/ToolkitBuilder.tsx` (187).
- **What it is:** a canvas's routes, binding conflicts, how an input resolves, and the dispatch trace. It imports
  nothing from draw.
- **Partial version:** devtools has `RegistryBrowser`, `Bindings` and `DispatchView`, and no conflicts, routes or
  resolution view.
- **Do:** devtools views, each with a story. `ToolkitBuilder` itself may stay as draw's page over them.

### 3d. Loupe actions → `@weasel-js/loupe`; loupe glue → `@weasel-js/hud/react`

- **Draw:** `LoupeProvider.tsx` (190), `loupePrefs.ts` (14).
- **Actions to loupe:** the toggle (`draw.loupe.toggle`) and copy-hex (`draw.loupe.copy`) actions join
  `packages/loupe/src/actions.ts`, beside `loupe.peek`, `loupe.magnify`, `loupe.aim`, `loupe.leave` and `loupe.pick`,
  as `loupe.toggle` and `loupe.copy`. Loupe has no dependencies, so the clipboard write and the refusal report come
  in as inputs, as `createLoupePickAction`'s do.
- **Glue to hud/react:** the prefs schema and the theme-font hookup over hud's `useLoupe`, since the loupe's
  painter lives with the surface it draws on.
- **Stays:** `usePickColor` and the icons.

### 3e. Fill and stroke color context → editing

- **Draw:** `tools/colorContext/` (about 360) and `newShapePaint.ts`: focus fill or stroke, swap, toggle none,
  reset, over core's shared tool options.
- **Stays:** draw's blue initial fill.

### 3f. Opening the session → editor

- **Draw:** `openSession.ts` (107): opens the IndexedDB session, falls back to localStorage, and moves a newer
  localStorage copy across by save stamp.
- **Partial version:** editor's `sessionStore.ts` has `writeSession` and `savedAtOf` and no open-and-migrate step.
- **Stays:** draw's keys.

### 3g. Font probing → `@weasel-js/font` and editor

- **Draw:** `fonts.ts` (143), `useMachineFontOutlines.ts` (32): which families are installed, and toggling the
  machine's real font outlines.
- **Do:** the probe and outline helpers to font (runtime, base); the hook to editor.
- **Stays:** perhaps the candidate family list, unless it ships as a default *(inferred)*.

## Phase 4: small moves

| Draw | Goes to | Note |
|---|---|---|
| `pasteOmissions.ts` (24) | editor, beside `describeFileWarnings` | Same shape; chart then reports dropped pastes too *(inferred that it should)* |
| `paintChipColor` (`LayersPanel.tsx`) | `@weasel-js/paint` | |
| `DOCUMENT_UNITS` (`documentUnits.ts`) | reuse `ABSOLUTE_PX`, `packages/svg/src/absoluteUnits.ts` | Duplicate |
| `useHoldContentUnderChrome.ts` (36) | editor | |
| `exportPage.ts` (66) | an editor export helper | Parallels `apps/chart/src/exportCommands.ts`; merge the two |
| `useSymmetry.ts` (60) | maybe a hook in `@weasel-js/symmetry` | Borderline: the find-or-create-group-and-watch part is generic |

## Stays in draw

- `svgLegacy.ts`, `persistence.ts` (`migrateLegacyPaint`), `docPersistence.ts`, `sceneLoading.ts`: draw's own
  legacy formats, storage keys and data history.
- `surfaces/prefsMigration.ts`: migrations of draw's prefs keys; the runner is already `@weasel-js/prefs`'.
- `prefs.ts`, `surfaces/`: draw's settings schema and chrome layout.
- `constraintKeys.ts`: draw's choice of keys over the kit's `ActionTunings`.
- `useGrid`, `useViewBounds`, `useRulers`, `useRightSidebarWidth`: thin prefs adapters over editor and ui.
- `dev/registryProbe.tsx`, `registryData.ts`, `registryEntries.ts`, `dev/detail/`: catalogs of draw's own
  registries, already on devtools' `RegistryBrowser`.
