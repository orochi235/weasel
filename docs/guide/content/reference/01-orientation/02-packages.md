# 1.2 Packages

weasel is many packages under one scope. This page says how they divide: the tiers, what earns a package,
how a package's entry points are laid out, and which packages an app installs itself. It ends with the map of
every package.

What each package does is the subject of the section the map names for it. What weasel is as a whole is
[§1.1](01-what-weasel-is.md), and how a release moves the packages is [§1.5](05-versions-and-releases.md). The
guide teaches this in [Chapter 1](../../01-what-weasel-is.md) and splits an app along the package lines in
[Chapter 51](../../51-composer-and-player.md).

## One scope, one version

Every package is `@weasel-js/<name>`, and all of them are released together at one version: the changesets
`fixed` group in `.changeset/config.json` names every package, so a release moves them all to the same number
whether or not they changed. `npm run check:lockstep` fails on a publishable package missing from that group
or on a version that has drifted.

## Tiers

Each manifest declares a tier as `weasel.tier`.

| Tier | What it means | Held to |
|---|---|---|
| `core` | `@weasel-js/core` alone: the scene graph, the canvas, the view, and the action pipeline. | Only core may say it. |
| `base` | A package core depends on, directly or not. | The dependency graph decides it. The manifest repeats it so that core taking on a new dependency is a change someone sees. |
| `plugin` | High-level functionality a canvas takes in through its extension points: layers, tools, actions, and deps from core, and effects and draw commands from the renderer. | It must reach `core` or `renderer`. Reaching one does not make a package a plugin. |
| `other` | The rest: hosts, app frames, file formats, tooling, and libraries that stand beside the engine. | Nothing. One that reaches core not at all is standalone, which is a fact about the graph and is not declared. |

`npm run check:tiers` fails when a tier is missing or disagrees with the graph, and when a package in a family (a
directory in `packages/` that groups several, `prefs/` and `diagram/`) brings along a sibling it is not listed as needing. `npm run graph:packages` draws
the graph: core and everything under it, everything above it, and all of it at once.

A `base` package is built to feed core, and most do their job without it: `geom` is a geometry kernel, `history`
an undo engine with no React and no DOM, `renderer` a renderer of draw commands that knows nothing of a
scene.

## What earns a package

A package is one of two things:

- **Functionality that does not need the rest of weasel**: `geom`, `paint`, `stroke`, `renderer`.
- **An obviously well-defined functional area**: `minimap`, `parallax`, `diagram`.

Code that needs core and is neither stays in core. The aim is a smaller core, but not a cluttered package
list.

**A tool lives in the package that owns the action it binds.** A tool is a declarative shell over an action,
so it leaves core only with its whole action family, and only into a package that qualifies above. A package
that ships tools also ships `ToolSet`s naming them (editing's `SHAPE_TOOLS`, path-tools' `RESHAPE_TOOLS`) and
a hook that builds them all (`usePathToolsTools`).

## Composer and player

Package lines are drawn for two consumers at once. A *composer* is a full authoring app (an editor, a
timeline, a level builder) that takes in most of weasel. A *player* is a distributable for what the composer
makes, and it ships only the runtime pieces.

So the lines fall where a player would cut: playing, rendering, or loading a document never pulls in
authoring (editing, tools, chrome, prefs, devtools). A feature with a runtime half and an authoring half puts
them in separate packages or separate subpaths, never one barrel.

## Entry points

| Kind of entry | What it promises | Examples |
|---|---|---|
| The root entry | The package's main surface. In a package with a `/react` entry, the root has no React. | `@weasel-js/animator`, `@weasel-js/clock`, `@weasel-js/prefs` |
| `/react` | The hooks and providers over the root's model. | `animator/react`, `clock/react`, `icons/react`, `modes/react`, `prefs/react`, `simulation/react`, `theme/react` |
| `/presets` | A package's ready-made `FeaturePreset`s under their short names, read through a namespace import. | `core/presets`, `editing/presets`, `path-tools/presets`, `text-tools/presets` |
| A subpath with an optional peer | A part that needs a dependency the rest of the package does not. | `geom/booleans` (`polygon-clipping`), `geom/tessellate` and `geom/warp/pins` (`earcut`) |
| A subpath that is a smaller program | A part that runs where the whole package cannot. | `core/math` and `core/json` (no React, no DOM), `diagram/layout` (a server-side layout), `font/metrics`, `text/line-break`, `pdf/export` (the half that reads a scene) |
| `core/ops` | The op builders (`ops.insert`, `ops.setPose`, …). | |
| `core/engine` | The part of core's main entry a host of any dimension binds, re-exported from the modules that declare it. kernel3d imports from here. | |
| `/icons` | A package's glyph table, apart from its code. | `core/icons`, `editing/icons`, `path-tools/icons` |
| `/test-seams` | Test-only reset hooks. Not for app code. | `core/test-seams`, `font/test-seams` |
| A stylesheet | The CSS a package's components need. | `core/style.css`, `ui/style.css`, `labkit/styles.css`, `theme/tokens.css` |

The entries that promise no React are listed in `scripts/react-free-entries.mjs`, each with why it exists.
`npm run check:react-free` walks each one's built module closure, and `npm run check:needs` typechecks its
source with no React types, and with no `lib.dom` unless the entry is marked as needing a browser.

## Peers

**A package that draws takes core as a peer, and the app installs one copy.** Core keeps its content
handlers, paint kinds, node painters, and markers in module-global registries. With two copies of core on a
page, anything registered through one is invisible to the other, and the result is a blank canvas with no
error. The map's "Weasel peers" column says which packages each one expects the app to install: core for
most, and beside it whichever of `font`, `geom`, `animator`, `editing`, and `text-tools` the package builds on.

`react` is a peer wherever it is needed, and optional in a package whose root entry runs without it.

`@weasel-js/registry` is the exception in the other direction. A package that depends on no other weasel
package (`geom`, `paint`, `audio`) inlines the parts of registry it uses at build time, so its manifest keeps
no weasel dependency. That is safe because registry's code holds no state two copies would have to share. The
one exception is the `MIXED` symbol, which a second copy would mint afresh, so an inlining package never uses
it.

## Outside kernels

**blits** (`@msb235/blits`) is the innermost animation kernel: voices, clocks, easing, and mixing. It is not a
`@weasel-js` package and has its own version. `animator`, `core`, `paint`, and `react` take it as a peer, and
`clock`, `geom`, and `ui` as a dependency. A timing or curve capability is built in blits first and carried by
weasel, never reimplemented beside it. The animator is [§8.2](../08-motion/02-the-animator.md).

## The package map

Sorted by tier, then by name. "Needs at runtime" is measured from the code: a blank cell means the package
runs in Node or a worker. "Weasel peers" are the `@weasel-js` packages the app installs beside it.

This table is drawn by `npm run guide:package-map -- --write` from the manifests, the marks in the
repository README's package table, and the script's own list of sections. Don't edit it by hand.

<!-- package-map:start -->

| Package | Tier | Needs at runtime | Weasel peers | Covered in |
|---|---|---|---|---|
| `core` | `core` | React, a browser, WebGL2 | `font` | [Part 3](../../ontology.md#3-the-scene), [Part 4](../../ontology.md#4-drawing), [Part 5](../../ontology.md#5-input) |
| `animator` | `base` | React under `/react` |  | [§8.2–§8.4](../../ontology.md#82-the-animator-animator) |
| `clock` | `base` | React under `/react` |  | [§8.1](../08-motion/01-clocks.md) |
| `cursor` | `base` |  |  | [§5.17](../05-input/17-cursors.md) |
| `font` | `base` | a browser |  | [§7.3](../07-text/03-fonts.md) |
| `geom` | `base` |  |  | [§2.1](../02-foundations/01-geometry.md) |
| `gestures` | `base` | a browser |  | [§5.1–§5.2](../../ontology.md#51-gestures) |
| `history` | `base` |  |  | [§2.4](../02-foundations/04-history.md) |
| `icons` | `base` | React under `/react` |  | [§11.4](../11-app-chrome/04-icons.md) |
| `menu` | `base` |  |  | [§11.5](../11-app-chrome/05-menus.md) |
| `modes` | `base` | React under `/react` |  | [§5.19](../05-input/19-modes-and-capabilities.md) |
| `paint` | `base` |  |  | [§2.2](../02-foundations/02-paint-and-stroke.md) |
| `paint-kinds` | `base` | React, a browser |  | [§2.2](../02-foundations/02-paint-and-stroke.md) |
| `prefs-kernel` | `base` |  |  | [§12.1](../12-settings/01-schemas.md) |
| `prefs-schema` | `base` |  |  | [§12.1](../12-settings/01-schemas.md) |
| `quantity` | `base` |  |  | [§2.5](../02-foundations/05-numbers-with-units.md) |
| `react` | `base` | React, a browser |  | [§2.7](../02-foundations/07-shared-react-pieces.md), [§12.3](../12-settings/03-kit-settings.md) |
| `registry` | `base` |  |  | [§2.3](../02-foundations/03-registries.md) |
| `renderer` | `base` | a browser, WebGL2 | `font` | [§4.2](../04-drawing/02-the-renderer.md) |
| `routing` | `base` | React, a browser |  | [§5.3–§5.13](../../ontology.md#53-actions) |
| `select` | `base` |  |  | [§2.8](../02-foundations/08-selection-as-a-value.md) |
| `stroke` | `base` |  |  | [§2.2](../02-foundations/02-paint-and-stroke.md) |
| `text` | `base` | a browser | `font` | [§7.1–§7.2](../../ontology.md#71-runs-and-styles-text) |
| `tiles` | `base` |  |  | [§4.12](../04-drawing/12-large-scenes.md) |
| `ui-input` | `base` |  |  | [§11.2](../11-app-chrome/02-headless-behavior.md) |
| `devtools` | `plugin` | React, a browser | `core` | [§14.1](../14-tooling/01-devtools.md) |
| `diagram` | `plugin` | React, a browser | `animator`, `audio` (optional), `core`, `font`, `geom`, `react`, `simulation`, `text-tools` | [§10.3](../10-other-spaces/03-diagrams.md) |
| `dither` | `plugin` | a browser, WebGL2 |  | [§9.6](../09-data-in-and-out/06-print-and-one-bit-output.md) |
| `editing` | `plugin` | React, a browser | `core`, `geom` | [§6.1–§6.7](../../ontology.md#61-selecting-editing) |
| `export` | `plugin` | React, a browser | `core` | [§9.2](../09-data-in-and-out/02-export.md) |
| `guides` | `plugin` | React, a browser | `core`, `geom` | [§6.11](../06-editing/11-placement-aids.md) |
| `hud` | `plugin` | React, a browser, WebGL2 | `core`, `font` | [§11.6](../11-app-chrome/06-widgets-on-the-canvas.md) |
| `measure` | `plugin` | React, a browser | `core`, `geom` | [§6.12](../06-editing/12-measuring.md) |
| `minimap` | `plugin` | React, a browser | `animator`, `core` | [§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md) |
| `parallax` | `plugin` | React | `core` | [§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md) |
| `path-tools` | `plugin` | React, a browser | `core`, `geom` | [§6.8–§6.9](../../ontology.md#68-paths-path-tools) |
| `plot` | `plugin` | React, a browser | `core`, `text-tools` | [§10.2](../10-other-spaces/02-scales-and-charts.md) |
| `replay` | `plugin` | React, a browser | `core` (optional) | [§9.9](../09-data-in-and-out/09-recorded-input.md) |
| `rig` | `plugin` | React | `core`, `geom` | [§6.14](../06-editing/14-rigging.md) |
| `symmetry` | `plugin` | React, a browser | `core`, `geom` | [§6.13](../06-editing/13-symmetry.md) |
| `text-tools` | `plugin` | React, a browser | `core`, `geom` | [§6.10](../06-editing/10-text-on-a-canvas.md) |
| `ui-canvas` | `plugin` | React, a browser | `core`, `editing`, `guides` | [§11.7](../11-app-chrome/07-components-bound-to-a-scene.md) |
| `audio` | `other` | a browser, Web Audio |  | [§8.10](../08-motion/10-sound.md) |
| `bidi` | `other` |  |  | [§7.4](../07-text/04-shaping-and-direction.md) |
| `brush` | `other` | React |  | [§6.15](../06-editing/15-brushes-and-tool-options.md) |
| `d3` | `other` | React | `animator`, `core` | [§8.9](../08-motion/09-data-joins.md) |
| `diagram-elk` | `other` |  | `core`, `diagram`, `geom` | [§10.3](../10-other-spaces/03-diagrams.md) |
| `diagram-formats` | `other` | React, a browser | `core`, `diagram`, `export`, `plot`, `svg` | [§9.8](../09-data-in-and-out/08-diagram-files.md) |
| `editor` | `other` | React, a browser | `core`, `editing`, `font`, `guides`, `prefs`, `prefs-kernel`, `text-tools`, `ui` | [§13.1](../13-app-frames/01-the-editor-frame.md) |
| `forge` | `other` | React | `core`, `labkit` | [§13.3](../13-app-frames/03-the-component-workshop.md) |
| `headless` | `other` | WebGL2 |  | [§4.10](../04-drawing/10-rendering-off-screen.md) |
| `icons-plugin` | `other` |  |  | [§11.4](../11-app-chrome/04-icons.md) |
| `kernel3d` | `other` | React, a browser | `core`, `editing` | [§10.1](../10-other-spaces/01-3d.md) |
| `labkit` | `other` | React, a browser, WebGL2 | `core`, `text-tools`, `theme` | [§13.2](../13-app-frames/02-labs.md) |
| `lottie` | `other` | React, a browser | `animator`, `svg` | [§9.7](../09-data-in-and-out/07-lottie.md) |
| `loupe` | `other` | React, a browser |  | [§11.8](../11-app-chrome/08-the-loupe.md) |
| `p-touch` | `other` | React, a browser | `core` | [§9.6](../09-data-in-and-out/06-print-and-one-bit-output.md) |
| `pdf` | `other` | a browser | `core` (optional), `export` (optional) | [§9.4](../09-data-in-and-out/04-pdf.md) |
| `prefs` | `other` | React under `/react`, a browser |  | [§12.2](../12-settings/02-stores.md) |
| `prefs-editor` | `other` | React, a browser | `core` | [§12.5](../12-settings/05-editing-a-schema.md) |
| `scale` | `other` |  |  | [§10.2](../10-other-spaces/02-scales-and-charts.md) |
| `simulation` | `other` | React under `/react` |  | [§8.8](../08-motion/08-simulation.md) |
| `storage` | `other` | a browser |  | [§2.6](../02-foundations/06-storage.md) |
| `svg` | `other` | React, a browser | `animator`, `core`, `export`, `text-tools` | [§9.3](../09-data-in-and-out/03-svg.md) |
| `text-dom` | `other` | React, a browser |  | [§7.5](../07-text/05-editing-text-in-the-dom.md) |
| `text-shaping` | `other` |  |  | [§7.4](../07-text/04-shaping-and-direction.md) |
| `theme` | `other` | React under `/react`, a browser |  | [§11.3](../11-app-chrome/03-themes.md) |
| `ui` | `other` | React, a browser | `animator` | [§11.1](../11-app-chrome/01-the-ui-kit.md) |
| `ui-logic` | `other` |  |  | [§11.2](../11-app-chrome/02-headless-behavior.md) |

<!-- package-map:end -->

## Read from

Every `packages/*/package.json` (`weasel.tier`, `exports`, `peerDependencies`), `scripts/lib/package-tiers.mjs`,
`scripts/package-graph.mjs`, `scripts/react-free-entries.mjs`, `scripts/gen-engine-entry.mjs`,
`scripts/check-lockstep.mjs`, `.changeset/config.json`, the repository `README.md`'s package table,
`packages/labkit/README.md` (why core is a peer), `docs/conventions.md` ("Bundling registry", "Preset names"),
and the repository's `CLAUDE.md` ("What gets its own package") (2026-12-12).
