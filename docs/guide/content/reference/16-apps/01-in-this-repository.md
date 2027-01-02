---
packages: [editor, labkit, forge, devtools]
---

# 16.1 In this repository

The weasel repository holds its apps under `apps/`, beside the packages they are built on. Each is a Vite app served
from source: none is a workspace and none has a `package.json` of its own (the root's `workspaces` names
`packages/*` and its families only), so an app takes no versions. It reaches a package through `weaselAliases` in
`scripts/vite-aliases.ts`, which maps every specifier a package's `exports` map publishes to the source file that
entry is built from. A subpath no `exports` map publishes gets no alias, and fails to resolve in an app the way it
would for a consumer. The packages each section lists are the ones that app's source imports.

Every app here is a React app. Two parts need no React: the devtools extension, all but its panel page, and Stoat's
figure renderer. The frames the apps are built on are this part's neighbors: the editor frame
(`@weasel-js/editor`) is [§13.1](../13-app-frames/01-the-editor-frame.md), labs (`@weasel-js/labkit`)
[§13.2](../13-app-frames/02-labs.md), the component workshop (`@weasel-js/forge`)
[§13.3](../13-app-frames/03-the-component-workshop.md), and devtools (`@weasel-js/devtools`)
[§14.1](../14-tooling/01-devtools.md); their pages say which of their entries need React. Apps outside the repository are
[§16.2](02-outside-it.md), and the shapes an app can take [§16.3](03-shapes-of-app.md).

## The apps

| Directory | What it is | Frame | Main entry |
|---|---|---|---|
| `apps/draw` | WeaselDraw, a general vector editor | `EditorShell` | `src/main.tsx` |
| `apps/chart` | WeaselChart, a diagram editor with charts, and an effect-pipeline editor beside it | `EditorShell` | `src/main.tsx` |
| `apps/site` | The site: a front page, the demo gallery, package pages, and the release history | its own shell | `main.tsx` |
| `apps/forge` | weaselforge, the component workshop over the repository's stories | `forge` | `forge.shell.tsx`, `forge.frame.tsx` |
| `apps/theme-editor` | The palette lab, the theme editor, and theme prefs | `Lab` | `src/main.tsx` |
| `apps/ui-lab` | Labs of `ui`'s components: the badge labs, and stories of others | `Lab` | `src/main.tsx` |
| `apps/devtools-extension` | The browser extension hosting the devtools panel | none | `src/panel/main.tsx` and the scripts beside it |
| `apps/guide-stoat` | Stoat, the guide's running example, and the guide's figure renderer | none | `src/main.tsx`, `src/figure/main.ts` |
| `apps/shared` | Not an app: modules the apps share, imported as `@shared/*` | | |

## Starting one

Each app but the devtools extension has a `dev:*` script in the root `package.json`, and a port of its own in
`scripts/dev-ports.json`, held with `strictPort`. The repository's workflow starts a dev server through emilia, `emilia up dev:<name>` from the checkout
holding the change, which reuses a running server and lists it in `emilia ls`; `emilia down` stops it.
`npm run dev:fleet` serves from a fleet node instead.

| App | Dev script | Port | Base path | Build script | Build output |
|---|---|---:|---|---|---|
| site | `dev:kit` | 33451 | `/weasel/` | `build:demo` | `dist-demo` |
| draw | `dev:draw` | 33452 | `/weasel/draw/` | `build:draw` | `dist-draw` |
| forge | `dev:forge` | 33453 | `/` served, `/weasel/docs/ui/forge/` built | `build:forge` | `dist-forge` |
| theme-editor | `dev:theme-editor` | 33454 | `/weasel/theme-editor/` | `build:theme-editor` | `dist-theme-editor` |
| chart | `dev:chart` | 33455 | `/weasel/chart/` | `build:chart` | `dist-chart` |
| ui-lab | `dev:ui-lab` | 33456 | `/weasel/ui-lab/` | `build:ui-lab` | `dist-ui-lab` |
| guide-stoat | `dev:stoat` | 33458 | `/weasel/stoat/` | part of `build:guide` | `docs/guide/site/stoat` |
| devtools-extension | none | | | `build:devtools-extension` | `apps/devtools-extension/dist/chrome`, `dist/firefox` |

`npm run dev` runs `dev:kit`, `dev:draw`, and `dev:forge` together. The site's server forwards `/weasel/draw` and
`/weasel/chart` to the draw and chart servers (`SITE_PROXY` in `scripts/vite-site-proxy.ts`), so those links work from
the site only while their own servers run; forge's dev base is `/`, so the site links to its port instead.

Rules every app's Vite config follows:

- **A cache of its own.** `cacheDir` is `node_modules/.vite-<app>`: an app has no `node_modules`, and two servers
  sharing the root's `.vite` overwrite each other's optimized-dependency metadata, after which every page answers
  504.
- **`assertOwnInstall`** (`scripts/lib/own-install.mjs`) runs in every config.
- **Icons** come from `weaselIcons.vite({ mode: 'app' })` as `virtual:weasel-icons`, handed to
  `IconRegistryProvider` in the entry; see [§11.4](../11-app-chrome/04-icons.md).
- **Fonts.** draw, chart, the site, and Stoat serve `assets/fonts` as their `publicDir`, and call
  `registerDefaultFont(app)` from `@shared/defaultFont`, which registers the bundled Inter as `sans-serif` in both
  tiers, the MSDF atlas and the TTF outlines, fetched on first use.
- **One React root.** Each app's entry keeps its root on the container element (`__reactRoot`) and reuses it, so a hot
  reload does not call `createRoot` twice on one node.
- **Stale chunks.** draw, the site, forge, the theme editor, the UI lab, and Stoat call `reloadOnStaleChunks()`
  (`@shared/chunkReload`), which reloads the page once when a dynamic import's chunk is gone after a deploy. It
  allows one reload per app and build, so a chunk still missing after it reaches the page's error screen.

## WeaselDraw (`apps/draw`) { .react }

A general vector editor on the editor frame. `src/main.tsx` imports `@weasel-js/theme`'s `tokens.css` and
`fonts.css`, registers the default font and every installed machine font (`registerAvailableFonts`), registers draw's
export formats (`registerDrawExports`), opens the session, and renders `IconRegistryProvider`, then
`ColorModeProvider` and `ThemeProvider` with `drawTheme`, then the app inside `Suspense`.

| Part | Where | How |
|---|---|---|
| Session | `src/openSession.ts` | `openSessionRecords` over `createIndexedDbAdapter({ database: 'weaseldraw' })`, opened once per page. The app waits on it with `use()` rather than drawing a starter scene first; where IndexedDB will not open, the session stays in `localStorage`. |
| Scene | `src/App.tsx` | `useScene` with `DRAW_LAYERS`, `DRAW_REGISTRY`, and the loaded scene and document; `useSelection({ mode: 'multiple' })`; `useModality(scene)` for modes. |
| Saving | `src/useSessionPersistence.ts` | `@weasel-js/editor`'s `useSessionPersistence`, under draw's keys, 300 ms after each change (the editor's default). |
| Frame | `src/Editor.tsx` | `<EditorShell>` with `prefs={drawPrefs()}`, draw's dialog, `DRAW_MENU_CONTRIBUTIONS` and `DRAW_MENU_TITLES`, `menuBar="inline"`, and a `topbar` function drawing the toolbar with the menu bar in it. Sidebars, the tool-options strip, the status bar, the command palette, and the loupe are draw's own, built from `@weasel-js/ui` components and `@weasel-js/loupe`. |
| Canvas | `src/Workspace.tsx` | One `<SceneCanvas features={[...DRAW_FEATURES, …]}>`. `DRAW_FEATURES` (`src/drawFeatures.ts`) is `presets.draw` from `@weasel-js/editing/presets`, `pathTools` from `@weasel-js/path-tools/presets`, and `text` from `@weasel-js/text-tools/presets`; the spacing hints join while their pref is on. |
| Tools | `src/Editor.tsx` | The palette shows `SELECT_TOOLS`, `PATH_EDIT_TOOLS`, `VIEW_TOOLS`, `SHAPE_TOOLS`, `DRAW_TOOLS`, `TEXT_TOOLS`, and `SLICE_TOOLS`, then path-tools' reshaping tools and its warps; `PublishEditorTools` gives the shortcut sheet those sets and `RESHAPE_TOOLS` and `PATH_TOOLS_TOOLS`. |

Three dev pages are hash routes beside the editor, each loaded only when opened and each framed by labkit's
`LabShell` (`src/dev/DevShell.tsx`): `#/dev/toolkits` (Toolkit Builder), `#/dev/registry` (Bundle Inspector), and
`#/dev/assets` (Assets). They have no `EditorShell`, so `main.tsx` gives them a `WeaselProvider` and `DEV_DEVTOOLS`.
Debug › `debug.open` opens one in a new tab. Setting `WEASEL_CALLBACK_SOURCE=1` before `npm run dev:draw` adds source
links to the dev inspector's callback rows; it rewrites every module on every transform, and turns off the workspace
prebundling so the packages' modules reach that transform too, so it is off by default.

`apps/draw/examples/` holds one SVG per feature, to open with File › Open: each lays out the cases the feature acts
on, labeled with what to try. `apps/draw/tests-e2e/` holds its Playwright specs.

Its source imports `@weasel-js/core`, `devtools`, `editing`, `editor`, `export`, `font`, `gestures`, `guides`,
`history`, `hud`, `icons`, `labkit`, `loupe`, `measure`, `modes`, `paint`, `path-tools`, `pdf`, `prefs`,
`prefs-editor`, `quantity`, `react`, `registry`, `replay`, `routing`, `storage`, `svg`, `symmetry`, `text`,
`text-tools`, `theme`, `ui`, `ui-canvas`, and `ui-input`.

The best example for: the editor frame ([§13.1](../13-app-frames/01-the-editor-frame.md)), presets
([§5.14](../05-input/14-presets.md)) and tool sets ([§5.12](../05-input/12-tools.md)), modes
([§5.19](../05-input/19-modes-and-capabilities.md)), path editing ([§6.8](../06-editing/08-paths.md)), the loupe
([§11.8](../11-app-chrome/08-the-loupe.md)), menus ([§11.5](../11-app-chrome/05-menus.md)), one preferences schema
on every surface ([§12.4](../12-settings/04-one-schema-every-surface.md)), and a document kept in storage
([§9.1](../09-data-in-and-out/01-documents-in-storage.md)).

## WeaselChart (`apps/chart`) { .react }

A diagram editor with charts in it, and the app the guide's running example becomes: Stoat's last step is
`apps/chart` ([the guide's outline](../../outline.md)). It has two modes, switched by the Mode menu's `mode.chart` and
`mode.pipeline` commands (`src/modes.ts`); each mode's document is held above the switch, so it outlives a visit to
the other.

`src/main.tsx` renders `IconRegistryProvider` and `ThemeProvider` with `selection={{ mode: 'auto' }}`. `src/App.tsx`
mounts `<EditorShell prefs={chartPrefs()} menus={menus} menuTitles={CHART_MENU_TITLES}>`, where `menus` is the
mode's menus plus `MODE_MENU`, and a `ToastRegion`.

| Mode | Document | Canvas and tools |
|---|---|---|
| Chart (`src/ChartWorkspace.tsx`) | A diagram scene: `ChartData` is `DiagramSceneData`, one `'shapes'` layer, `RectPose`, and `withDiagramRegistry()` so edges and labels find their geometry again when loaded (`src/chartDocument.ts`). A page is US Letter landscape, 1056 × 816. Saved with `useSessionPersistence`. | `<SceneCanvas>` with the `features` and `snap` from `useChartSnap`, the paper layer from `usePaperLayer`, `claimKeys`, and the diagram's tools from `useChartDiagram`; the shortcut sheet lists `KIT_TOOL_GROUPS`, `TEXT_TOOLS`, `SEQUENCE_TOOLS`, and the tool sets in `STENCIL_TOOLS`. Six publishers mounted as its children (`useChartDiagram.tsx`) handle stencil insertion, waypoint and body following, avoid routing, hops, and container drops. Plots are `@weasel-js/plot` marks, edited through `createPlotEditingContribution`. |
| Pipeline (`src/pipeline/`) | An effect pipeline, edited as data. | `EffectEditor` from `@weasel-js/diagram/effect`, drawn in the look the `pipeline.look` pref names. |

Its source imports `@weasel-js/audio`, `core`, `diagram`, `diagram-formats`, `editing`, `editor`, `export`, `font`,
`guides`, `history`, `icons`, `plot`, `prefs`, `react`, `registry`, `routing`, `storage`, `text`, `text-tools`,
`theme`, `ui`, and `ui-canvas`.

The best example for: diagrams ([§10.3](../10-other-spaces/03-diagrams.md)), charts in a scene
([§10.2](../10-other-spaces/02-scales-and-charts.md)), pages ([§3.10](../03-the-scene/10-pages.md)), and an
editor-frame app smaller than draw ([§13.1](../13-app-frames/01-the-editor-frame.md)).

## The site (`apps/site`) { .react }

The site is the root Vite config's app: `vite.config.ts` sets `root: 'apps/site'` and `base: '/weasel/'`.
`main.tsx` wraps the app in `AmbientContributionsProvider` with `DEV_DEVTOOLS`. `App.tsx` gives every canvas the
backend `?backend=` names through `CanvasBackendProvider` (`'webgl2'`, `'webgpu'`, or `'auto'`; default `'webgl2'`,
from `canvasBackend.ts`), shows `FrontPage` at an empty hash, and loads `Shell.tsx` for any other. The shell, loaded
only when a visitor leaves the front page, mounts `IconRegistryProvider`, `ActionsProvider`, and
`SelectionContextProvider` around `WeaselDemos`.

`routes.ts` maps a hash to a page: the front page, the built-in pages (`__get_started`, `__features`, `__whats_new`,
`__releases`, `__older_releases`), a demo by its id, or a package page (`pkg`, with the tabs `overview`, `guides`,
`reference`, and `demos`, from `@shared/packageRoutes`). A hash that names nothing shows the front page. The package
reference reads the JSON `npm run build:api` writes to `dist-demo/reference/`, which the dev server serves at
`/weasel/reference/*` and answers 404 before it is built.

### The demo registry

`registry.ts` lists every demo in `DEMO_META`, in sidebar order, and exports `DEMOS` (each entry with its lazy
`Component`, its source tabs, and its dates), `DEMOS_BY_ID`, `CATEGORIES`, and `placeOf(demo)`.

| Field | Type | Meaning |
|---|---|---|
| `id` | `string` | The demo's hash route. |
| `title` | `string` | The sidebar's and the page's title. |
| `description` | `string` | What the demo shows, naming the API it uses. |
| `hint` | `string`, optional | What to try, under the stage. HTML is allowed (`<kbd>`). |
| `path` | `string` | The demo file, from the repository root; keys its source tabs and its dates. |
| `load` | `() => Promise<ComponentType>` | Loads the component, so choosing one demo does not download the rest. |
| `links` | `{ label, href }[]`, optional | "See also" links under the description. |
| `category` or `package` | `string` | Where the sidebar files it: a feature section, or a package's heading under Packages. Exactly one. |

The rest of a `DemoEntry` is computed: `sources` from `virtual:demo-sources` (the demo's own TSX first, then a tab per
companion file it imports, each loaded on demand), and `created` and `lastModified` from `virtual:demo-timestamps`,
the dates of the first and the latest commit touching the file. The feature sections are Foundations, Tools,
Selection & actions, Viewport, Geometry, Rendering & paint, Animation, and Diagnostics.

**A demo is a reference implementation.** It shows the proper way to build something on weasel's API, so it uses the
scene graph, the gesture system, tools and actions, and layers wherever they apply. It bypasses one only when the
example is too small for the system to matter, or when the bypass is the point and its description says so (the
Gestures demo drives the drag primitives from a plain canvas's own handlers, and says that an app built on tools and
actions never writes them). A demo is terse and shows one feature; code it carries that is not about that feature
is a sign that the kit's defaults should absorb it.

Demos live under `apps/site/demos/`, and between them import most of the packages. Each is the best example for the
feature its description names; the reference pages cite them by path.

## weaselforge (`apps/forge`) { .react }

The repository's component workshop, on `@weasel-js/forge`; the workshop itself is
[§13.3](../13-app-frames/03-the-component-workshop.md). `vite.config.ts` puts the root at the repository root and
mounts the `forge()` plugin from `packages/forge/src/vite` with the story globs, the two configs, and `frame.css`.

| File | Holds |
|---|---|
| `viteShared.ts` | `stories`, the story globs: `ui`, `ui-canvas`, `prefs-editor`, `labkit`, `forge`, `diagram`, `devtools`, `hud`, `measure`, and `editor` under `packages/`, and `draw` and `ui-lab` under `apps/`. The `forge-stories` vitest project reads the same list. |
| `forge.shell.tsx` | `defineShellConfig`: the lab pages (`LABS`), the libraries, and the globals: theme, mode (default `FOLLOW_APP`, following the lab header's own switch), density, fonts, and, in a development build, devtools. |
| `forge.frame.tsx` | `defineFrameConfig`: decorators (labkit's `LabRoot` around `labkit/` stories only, loaded only for them; the devtools dock), the icon tables of `path-tools`, `rig`, and draw, and how globals apply to a story. |
| `libraries.ts` | `LIBRARIES`: stories grouped by the package their file lives in, not their title's first segment, which is authored per story and disagrees with itself. |

The theme store plugin serves the theme files under `packages/theme/themes` at `/__theme/list` and `/__theme/<name>`
(`GET`, and `PUT` to write). `a11y.suite.tsx` renders every story of `ui` and `labkit` as the workshop does and judges
it with axe in light and dark mode, sharded across the `a11y.<n>.browser.test.tsx` files.

Its source imports `@weasel-js/devtools`, `font`, `forge`, `icons`, `labkit`, `path-tools`, `react`, `registry`,
`rig`, and `theme`, and the stories it collects import their own packages.

## The theme editor (`apps/theme-editor`) { .react }

Three labs on `@weasel-js/labkit`, one per hash route (`useHashRoute` from `@shared/hashRoute`), each a `<Lab>` whose
title switches between every lab in the repository (`pages={LABS}`):

| Route | Component | Lab |
|---|---|---|
| `#/palette` (default) | `PaletteLab` | Palette lab |
| `#/theme` | `ThemeEditor` | Theme editor: reads and writes theme files through the theme store at `/__theme/*`, and keeps unsaved drafts in the browser |
| `#/prefs` | `ThemePrefs` | Theme prefs: a theme as a preferences form, a rail page per token group and a row per token |

`src/main.tsx` imports `@weasel-js/theme/tokens.css` and `@weasel-js/labkit/styles.css`. Its source imports
`@weasel-js/editor`, `geom`, `history`, `icons`, `labkit`, `prefs`, `react`, `registry`, `storage`, `svg`, `theme`,
`ui`, and `ui-input`. The best example for themes ([§11.3](../11-app-chrome/03-themes.md)) and labs with undo
([§13.2](../13-app-frames/02-labs.md)).

## The UI lab (`apps/ui-lab`) { .react }

`src/App.tsx` mounts one `<Lab>` per hash route, keyed by the route, with `storageKey` `ui-lab:<route>` and
`density="roomy"`: `#/badge-compose` (the Badge lab, default), `#/badge-shapes`, and `#/badge-octants` (Quatrefoil
octants), each with one instrument from `src/badge/`. Its other directories (`along`, `bar`, `button`,
`radio-group`, `segmented`, `slider`, `swatch-strip`, `tabs`, `toolbar-dock`) hold stories that weaselforge collects.

Its source imports `@weasel-js/core`, `editing`, `forge`, `geom`, `gestures`, `icons`, `labkit`, `paint`, `prefs`,
`quantity`, `react`, `registry`, `renderer`, `routing`, `storage`, `theme`, `ui`, and `ui-input`. The best example
for a lab whose pages switch from its title ([§13.2](../13-app-frames/02-labs.md)).

## The devtools extension (`apps/devtools-extension`)

A browser devtools panel for pages running weasel. It connects to the page's devtools hook and hosts `DevtoolsPanel`
from `@weasel-js/devtools`, the same panel weasel mounts in a page; the hook and the panel are
[§14.1](../14-tooling/01-devtools.md). It is private and never published. One Manifest V3 source (`manifest.ts`,
`manifestFor(target, kitVersion)`) builds for `'chrome'` (Chrome and Edge) and `'firefox'`; Safari takes the Chrome
build through an Xcode project that `npm run safari:devtools-extension` writes. The extension's version is the kit's
with any prerelease suffix dropped (`extensionVersion`).

| Piece | Source | React |
|---|---|---|
| Content script, every frame | `src/content/` | No |
| Background | `src/background/` | No |
| Devtools page, which adds the **weasel** panel once a frame has a hook | `src/devtools/` | No |
| Toolbar button and popup | `src/tabWeasel.ts`, `src/background/badge.ts`, `src/popup/` | No |
| Panel page: `PanelHost` renders `DevtoolsPanel` over a `PanelTransport` on its port (`createPortTransport`), or "No weasel on this page" | `src/panel/` | Yes |

Its source imports `@weasel-js/devtools`, `@weasel-js/devtools/protocol`, `gestures`, and `registry`. The README,
`apps/devtools-extension/README.md`, gives the build, zip, and load-unpacked steps for each browser.

## Stoat (`apps/guide-stoat`)

The guide's running example; it is taught in the guide's chapters ([outline](../../outline.md)), not here.
`src/steps/index.ts` lists `STEPS`, one per chapter in book order, each the whole app as that chapter leaves it
(`{ chapter, title, App }`). `src/main.tsx` shows a chapter picker; `?chapter=N` opens chapter N's step, and
`?embed` drops the picker, as the guide's chapters show a step in a frame. Its app imports only `@weasel-js/core`.

`figure.html` is the guide's figure renderer, driven by `scripts/guide-figures.mjs`: it waits on
`window.figureFontsReady`, then calls `window.renderFigure(source, scheme)` per figure and scheme.
`renderFigure` reads a Mermaid source with `@weasel-js/diagram-formats`, builds the scene on `@weasel-js/diagram`'s
registry, and writes its first page as SVG with `exportPageSvg`. `scheme` picks `'light'` or `'dark'` from
`FIGURE_THEMES`; unset, the document's own theme. It uses no React.

## Shared modules (`apps/shared`)

Not an app. Modules the apps import as `@shared/<file>`, a path in `tsconfig.base.json`.

| Module | Holds |
|---|---|
| `chunkReload` | `reloadOnStaleChunks`, `isChunkLoadError`, `reloadOnce`, `sessionStore` |
| `defaultFont` | `registerDefaultFont(app)` |
| `hashRoute` | `hashRoute(hash, routes, fallback)` and `useHashRoute(routes, fallback)`, for `#/route` hashes |
| `labs` | `LABS`, every lab page in the order each title menu lists them, and each `LabPage` (`FORGE_LAB`, `PALETTE_LAB`, `THEME_EDITOR_LAB`, `THEME_PREFS_LAB`, `BADGE_LAB`, `BADGE_SHAPES_LAB`, `BADGE_OCTANTS_LAB`); `devOrigin(port)` links a dev server on the machine serving the page |
| `buildInfo` | `BUILD_DATE`, `BUILD_VERSION`, `buildLabel()` |
| `prefsRoundTrip` | `prefsRoundTrip(schema, open)` and `otherPrefValue(leaf)`, for a test that every pref survives storage |
| `packageDocs`, `packageRoutes`, `reference`, `markdown` | The site's package pages: `PACKAGES_ID`, `PACKAGE_TABS`, `parsePackageRoute`, and the reference JSON's types |
| `releases`, `releaseMajor` | The site's release history: `UNRELEASED`, `TAGS`, `GROUPS`, `CURRENT_MAJOR`, `majorOf`, `isOlderRelease` |

## Read from

The root `package.json` (`scripts`, `workspaces`), `vite.config.ts`, `tsconfig.base.json`,
`scripts/dev-ports.json`, `scripts/vite-aliases.ts`, `scripts/vite-site-proxy.ts`, `scripts/theme-store.ts`, and
`scripts/vite-theme-store.ts`; the root `CLAUDE.md` ("Demo conventions", dev servers). `apps/draw`: `index.html`,
`vite.config.ts`, `examples/README.md`, `src/main.tsx`, `App.tsx`, `Editor.tsx`, `Workspace.tsx`,
`drawFeatures.ts`, `openSession.ts`, `useSessionPersistence.ts`, `dev/DevShell.tsx`, and `dev/devRoutes.ts`.
`apps/chart`: `vite.config.ts`, `src/main.tsx`, `App.tsx`, `ChartWorkspace.tsx`, `chartDocument.ts`, `modes.ts`, and
`pipeline/PipelineWorkspace.tsx`. `apps/site`: `main.tsx`, `App.tsx`, `Shell.tsx`, `routes.ts`, `canvasBackend.ts`,
and `registry.ts`. `apps/forge`: `vite.config.ts`, `viteShared.ts`, `forge.shell.tsx`, `forge.frame.tsx`,
`libraries.ts`, `devtools.tsx`, and `a11y.suite.tsx`. `apps/theme-editor`: `vite.config.ts`, `src/main.tsx`,
`App.tsx`, and the heads of `ThemeEditor.tsx`, `ThemePrefs.tsx`, and `PaletteLab.tsx`. `apps/ui-lab`:
`vite.config.ts`, `src/main.tsx`, and `App.tsx`. `apps/devtools-extension`: `README.md`, `manifest.ts`, and
`src/panel/PanelHost.tsx`. `apps/guide-stoat`: `vite.config.ts`, `index.html`, `figure.html`, `src/main.tsx`,
`steps/index.ts`, `steps/02-scene/Stoat.tsx`, `figure/main.ts`, and `figure/renderFigure.ts`. `apps/shared`: the
exports of each module. The import lists are every `@weasel-js/*` specifier in each app's non-test source
(2026-12-13).

Not yet covered here, and still to be read from the source: each app's preferences schema (`apps/draw/src/prefs.ts`,
`apps/chart/src/prefs.ts`), draw's modality and surface system (`src/modality/`, `src/surfaces/`), chart's pipeline
mode in full, and the site's front page, package pages, and release history.
