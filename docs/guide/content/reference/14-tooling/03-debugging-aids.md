---
packages: [core]
---

# 14.3 Debugging aids

The debugging aids are what a developer turns on to see why a canvas behaves as it does, as against the tools that
inspect it from outside. Most of them live in other sections, and this page links them: the **debug overlay** draws
what the engine computed on top of the canvas, and **recorded input** captures a session's input so a bug can be
played back. What this page owns is the rest: the **staleness probe**, a repo script that tells a dev server
serving old code from a page running old code; the version a build reports; the development-only diagnostics;
the console trace's keys and namespaces; the **dev HUDs**, small readouts pinned to a canvas; and how an inspector
lays its own overlay flags over a canvas's.

| Names | Import from |
|---|---|
| `VERSION` | `@weasel-js/core` |
| `dlog`, `dwarn`, `isDebugEnabled` | `@weasel-js/routing`, or `@weasel-js/core` |
| `dlog`, `isDebugEnabled` | `@weasel-js/ui` |
| `isDev` | `@weasel-js/registry`, or `@weasel-js/react` |
| `CursorCoordsHud`, `CursorCoordsHudProps`, `PickHud`, `PickHudProps` | `@weasel-js/core` |
| `scripts/is-it-stale.mjs` | the weasel repository; not published |

`@weasel-js/core` needs React and a DOM ([§1.2](../01-orientation/02-packages.md)). The console trace is defined in
`@weasel-js/routing`, whose root uses no React, and core and `@weasel-js/ui` pass it on so every package reads one
cache. `isDev` is `@weasel-js/registry`'s and uses no React; `@weasel-js/react` passes it on. The HUDs are React
components that read the DOM. The staleness probe is a Node script, run from the repository's root.

The overlay itself, its flags, its sink, and the console trace's three functions are
[§4.13](../04-drawing/13-the-debug-overlay.md); recording and replaying input is
[§9.9](../09-data-in-and-out/09-recorded-input.md). The devtools panels, which switch the overlay from outside a
canvas, are [§14.1](01-devtools.md); the dispatch, coordinate, and history traces are [§14.2](02-traces.md); tests
and the test hook are [§14.4](04-testing.md). The guide teaches this material in
[Chapter 50](../../50-devtools-debugging-and-tests.md).

## Is it stale

```sh
node scripts/is-it-stale.mjs <module-path> <needle> [<origin>]
node scripts/is-it-stale.mjs packages/renderer/src/draw.ts u_tileOrigin
```

"My change isn't taking effect" is three different failures, and the probe checks each layer for `<needle>`, a
string the edit added:

| Layer | Passes when |
|---|---|
| `DISK` | The file at `<module-path>` exists and contains the needle. |
| `SERVER` | The dev server's transform of the module contains the needle. |
| `BUNDLE` | No pre-bundled copy of the module in a Vite cache directory lacks the needle. |

| Argument | Default | Meaning |
|---|---|---|
| `<module-path>` | required | The module, resolved against the working directory. |
| `<needle>` | required | A string the edited file now contains. |
| `<origin>` | `http://localhost:33451` | The dev server, with any configured `base` as its path. The default is the site's port in `scripts/dev-ports.json`. |
| `-h`, `--help` | | Print the usage and exit 0, doing nothing else. |

Any other flag, or too few or too many arguments, prints the error and the usage and exits 2.

**Run it from the repository's root.** The module path, `node_modules`, and the path a bundle names a module by
are all taken relative to the working directory.

- **`SERVER` fetches `/@fs/<absolute path>`**, the form that returns a module rather than the page an unknown path
  falls back to. It tries the origin's path first and then each shorter prefix of it, so a server with a `base`
  answers either way. An answer that is HTML, or not OK, does not count. When no candidate answers with a module,
  the layer is unmeasured, not stale: it prints `??` and lists the URLs it tried.
- **`BUNDLE` reads every `node_modules/.vite*/deps` directory**: `.vite` and each `.vite-<name>`, one per dev
  server, less `.vite-browser` and `.vite-browser-<n>`, which belong to the browser test project. In each `.js`
  file it finds the module's regions, under `//#region <path>` and `//#endregion` (Vite 8) or a `// <path>` line
  (esbuild), with any leading `../` dropped from the path. A region without the needle is a stale copy, and the
  page runs it whatever the server serves at `/@fs`.

Each layer prints one line, marked `ok`, `STALE`, or `??`, then one verdict:

| Reading | Verdict |
|---|---|
| `SERVER` unreachable | Staleness is unmeasured. Check the path is relative to the repository and the origin carries any `base`. |
| `DISK` yes, `SERVER` no | The server's transform cache is stale: `rm -rf node_modules/.vite` and restart the dev server. |
| `DISK` and `SERVER` yes, `BUNDLE` stale | A pre-bundled copy predates the edit and the page runs it: restart the dev server that owns the named cache directory. |
| All three pass | The server serves the edit. A page still misbehaving is stale on the client: hard-reload, and look for a module-level singleton (a renderer, a registry, a cache) that hot reloading imported again but never rebuilt. |

The exit code is 0 when every layer passes and 1 otherwise, an unmeasured `SERVER` included. A `DISK` miss gets no
verdict line: the edit is not in the file the path names.

`docs/traps/build-dev.md` records a page that went on importing an old chunk while every layer read fresh, and what
made it take the edit.

## The build a page is running

```ts
const VERSION: string;
```

The semver of `@weasel-js/core` the build was compiled from, for an app to report what it runs. It is substituted
at build time from `__WEASEL_CORE_VERSION__`: by core's `vite.config.ts` for the published package, and by
`weaselDefines` in `scripts/vite-build-info.ts` for anything in this repository that bundles core's source. A
bundler that was given neither define gets `'0.0.0-unknown'`, never a throw. The kit carries no build date: a
published package's date says nothing about when the app around it was built.

The repository's own apps pair it with `__WEASEL_BUILD_DATE__`, which `weaselDefines` also sets, in
`apps/shared/buildInfo.ts` (not published): `buildLabel()` answers `0.7.0 · Jul 30` from a production build and
`<version> · dev` from a dev server, where the date is when the server started.

## Development-only diagnostics

```ts
function isDev(): boolean;
```

Whether to emit development diagnostics: the kit's console warnings (a menu row naming no registered action, a
tween asked for too many steps) and the test hook all check it. It reads the bare member expression
`process.env.NODE_ENV`, the only form a bundler's define replaces, and answers `true` unless that is
`'production'`. A production build folds it to `false`. Where nothing defined it, published ESM loaded from a CDN
say, `process` is absent, the read throws, and the answer is `true`: development is the default when nothing says
otherwise.

## Console tracing

The keys and namespaces of `dlog` and `dwarn` ([§4.13](../04-drawing/13-the-debug-overlay.md#console-tracing)):

- **Two keys are read, in order:** `weasel.debug`, then `weaseldraw.debug`, the older name. A key that is absent,
  empty, or `0`, `false`, `off`, or `no` (any case, trimmed) is skipped and the next is read, so `weasel.debug` set
  to `off` does not silence a `weaseldraw.debug` that is on.
- **Every namespace is on** for a value of exactly `1`, `true`, or `*`, or a list holding `*`. Any other value is a
  list of namespaces, split on commas and whitespace.
- **The answer is read once per page** and cached; a change takes a reload. Where `localStorage` is absent or
  throws, everything is off.

The kit's namespaces:

| Namespace | Traces | Where |
|---|---|---|
| `tools` | Active-tool and hotkey transitions. | `useTools` (`@weasel-js/routing`) |
| `selection` | Selection writes. | `useSelection` (`@weasel-js/editing`) |
| `drag-rect`, `drag-radial` | The lifecycle of each drag primitive. | `@weasel-js/core` |
| `scene` | Gaps in replaying restored ops (a warning). | `@weasel-js/core` |
| `scene-canvas` | `<SceneCanvas>` mounting and unmounting. | `@weasel-js/core` |
| `history` | Ops pushed, no-op batches suppressed (a warning), saving and restoring. | `@weasel-js/core` |
| `clipboard` | OS clipboard write and read failures, malformed payloads (warnings). | `@weasel-js/core`, `@weasel-js/editing` |
| `ingest` | Dropped or pasted content no handler took, and an SVG file's parse warnings (all warnings). | `@weasel-js/core`, `@weasel-js/editing`, `@weasel-js/svg` |
| `layer-list`, `property-panel`, `curve-field`, `layered-curve-editor`, `function-layer` | The components of those names. | `@weasel-js/ui` |

## The dev HUDs { .react }

A dev HUD is a fixed-position readout pinned to a canvas's top-right corner. `<SceneCanvas>` mounts them from its
development props:

| `<SceneCanvas>` prop | Default | Shows |
|---|---|---|
| `cursorCoordsHud` | off | The frame rate, and the pointer's client point and world point. |
| `pickHud` | off | Every id under the pointer, the one a bare click would select in bold. |
| `modalityHud` | off | The mode id, the active tool, and the stack of hotkey-engaged tools. `true` leaves the mode line `—`; `{ modeId }` fills it. |

Mounted this way, a HUD converts a point as the canvas does, through the declared view the point lands in, and the
pick list asks about that view, so the readout agrees with the picks. Under `paintInto` each HUD pins to the
caller's input element and mounts once it arrives. The modality HUD is reachable only through the prop.

The cursor and pick HUDs are exported for a host that composes its own canvas:

| `CursorCoordsHudProps`, `PickHudProps` | Default | Meaning |
|---|---|---|
| `canvasRef` | required | The element input comes from. |
| `viewRef` | required | The camera to convert through. |
| `anchorRef` | the canvas's parent | The element whose corner the HUD pins to. A detached canvas passes its own input box. |
| `toWorld` | the canvas's rect and `viewRef` | `(clientX, clientY) => [x, y]`. Pass the conversion the canvas's routing uses (a CSS transform, a 3D host). |
| `offset` | `{ top: 8, right: 8 }`; `PickHud`: `{ top: 76, right: 8 }` | Inset from the corner in pixels, so the pick list sits below the cursor readout. |
| `pickEvery` | required, `PickHud` only | `(world) => ids`, back to front. Listed topmost first. |
| `pickBest` | none, `PickHud` only | `(world) => id or null`: the id shown in bold. |
| `version` | none, `PickHud` only | Read each frame; a new answer picks again under a still pointer. Pass the scene's `getVersion`. |

- **Both follow the pointer over the whole document**, not only the canvas: they listen for `pointermove` on
  `document`, and on any frame where the same client point converts somewhere else, as when the camera moves under
  a still pointer. The pointer counts as over the canvas inside its content box.
- **Client points show whole pixels and world points one decimal**, negatives with a true minus sign. A world point
  outside the canvas is marked `off-canvas`, and the pick list shows `off-canvas` in place of ids.
- **A pick that throws shows as no ids.** The frame rate counts the HUD's own animation frames each second, and
  frames not drawn while the tab was hidden do not count.
- **A HUD draws nothing until its anchor element exists.** It stacks at `--wzl-z-hud`, 900 by default.

## Laying flags over a canvas's own

An inspector switches a canvas's overlay through the `inspection` dep that `<SceneCanvas>` sources
([§5.4](../05-input/04-deps-dependencies.md)):

| `CanvasInspection` | Meaning |
|---|---|
| `debug()` | The overlay config in effect, or `null` while the overlay is off. |
| `setDebugOverride(flags)` | Lay `flags` over the canvas's own `debug` prop; `null` drops them. |

The canvas's own value resolves first, as `<Canvas debug>` reads it (absent reads `?debug=` from the URL), and the
override's flags are spread over it. An override that shows nothing, no feature on and no node highlighted, leaves
an overlay that was off, off. The sink is keyed on the resolved config less `highlight`, so changing which nodes are
highlighted, as an inspector does on every hover, keeps the sink and what it has recorded and only replaces the
overlay layer.

## Read from

`scripts/is-it-stale.mjs`, `scripts/lib/help.mjs`, `scripts/lib/bundle-regions.mjs`, `scripts/dev-ports.json`,
`scripts/vite-build-info.ts`, `apps/shared/buildInfo.ts`, `packages/core/src/version.ts`,
`packages/registry/src/signals/isDev.ts`, `packages/routing/src/dlog.ts`, `packages/ui/src/dlog.ts`,
`packages/core/src/debug/` (`flag.ts`, `override.ts`, `parseDebugFlags.ts`, `useDebugSink.ts`, `index.ts`),
`packages/core/src/canvas/` (`CursorCoordsHud.tsx`, `PickHud.tsx`, `ModalityHud.tsx`, `useHudPointer.ts`,
`hud.module.css`), `packages/core/src/canvas/SceneCanvas/SceneCanvas/DevHuds.tsx`,
`packages/core/src/canvas/SceneCanvas/SceneCanvas/devProps.ts`, `packages/core/src/canvas/deps/inspection.ts`, and
`packages/core/src/barrel/canvas.ts` (2026-12-13).
