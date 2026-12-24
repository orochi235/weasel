# 51. Composer and player

Stoat is a **composer**: an app that makes a document, and takes in most of weasel to do it. Chapter 1 named the
other half of the pair, the **player**: a small distributable that shows what the composer made and installs only
what loading and drawing it takes. This chapter draws the line between the two, says where the package lines fall
along it, and builds a player for Stoat's documents. The example is a side example, off the line of Stoat: a
read-only viewer that opens a saved Stoat file and draws it with the runtime half of Chapter 48's feature, importing
nothing from the editor's shell, tools, or panels. Stoat itself stays as Chapter 47 left it.

```weasel-embed
chapter: 51
height: 410
```

Drag anywhere on the canvas, a box included: the whole document moves with the pointer, because the drag pans the
view, and no box leaves its place. Turn the wheel to pan, and hold Cmd (Ctrl off a Mac) as you turn it to zoom. Click
a box: nothing is selected and no handles appear. The palette at the top lists every tool the canvas mounts, and the
only one is Hand. Reload, and the document is as the file holds it.

## Two consumers

A composer and a player read the same document and want different things from the engine. The composer edits: it
needs tools, history, the frame, preferences, and panels. The player loads a document, draws it, and may play it, and
every package it installs past that is weight its users download for nothing. So weasel plans for both at once, and
for each job a player does there is a way to do it that reaches no authoring code:

| A player needs to | It reaches for | Chapter |
|---|---|---|
| Load a saved document | `decodeSceneDocument` and `loadScene` from core's root; `parseSnapshot` and `decodeSnapshot` from `@weasel-js/core/json`, which has no React and no DOM, for a bare snapshot | 11 |
| Draw it, with panning and zooming | `<SceneCanvas>` with `presets.view` from `@weasel-js/core/presets` | 17, 38 |
| Draw it, taking no input | `<SceneViewCanvas>` | 37 |
| Draw its own kinds of node | The runtime half of the feature that defines them | 48 |
| Play it | The animator over the scene's overrides | 41, 42 |
| Turn it into pixels with no screen | `renderSceneToPixels` | 40 |

What it leaves out is everything that changes a document: editing's presets and tools, the editor frame, the stores
and panels for preferences, the history panel, and devtools.
[Shapes of app](reference/16-apps/03-shapes-of-app.md#where-a-player-stops) has the full list of where a player stops.

## Where the package lines fall

Chapter 1 sorted the packages into tiers: `core`, the `base` packages core depends on, `plugin` packages that a
canvas takes in through core's extension points, and `other`. Each manifest declares its tier as `weasel.tier`, and
`npm run check:tiers` fails when the declaration disagrees with the dependency graph. The tiers say how close to core
a package sits. They do not say which side of the composer and player line it is on: `editing` and `text-tools` are
both plugins, and only one of them is meant for authoring.

That second line is drawn by the rule packages are cut on: **playing, rendering, or loading a document never pulls in
authoring.** A feature with a runtime half and an authoring half ships them in separate packages, or in separate
subpaths of one package, never in one barrel. Inside a package, entries carry the split:

| Entry | What it holds | Example |
|---|---|---|
| The root | The package's main surface | `@weasel-js/core` |
| `/presets` | Ready-made presets, read through a namespace import | `@weasel-js/core/presets`, `@weasel-js/editing/presets` |
| A smaller program | A part that runs where the whole package cannot | `@weasel-js/core/json`, `@weasel-js/core/math`: no React, no DOM |
| `/icons` | A package's glyph table, apart from its code | `@weasel-js/core/icons` |

`presets.view` is core's. `@weasel-js/editing/presets` carries it too, as the same object, which is how Stoat has
imported it since Chapter 17. A viewer takes it from `@weasel-js/core/presets`, so it never names editing.

A subpath stops an import, not an install: a package's manifest lists its dependencies whichever entry an app reads.
That is why the rule asks for separate packages where the halves need different dependencies. Stoat's feature in
Chapter 48 is one app's two modules standing in for two subpaths. [Packages](reference/01-orientation/02-packages.md)
has every package's tier and its entries, and [Composer and
player](reference/01-orientation/02-packages.md#composer-and-player) states the rule.

## A viewer

The viewer's canvas runs two presets: core's view, and Stoat's runtime half.

```tsx
--8<-- "stoat/src/steps/51-viewer/Viewer.tsx:canvas-height"
```

`stoatRuntime` is Chapter 48's runtime half, unchanged: Stoat's painters for a box and a lane, and the kit's text
painter for a box's label. The viewer never imports `stoatFeature`, the authoring half, which brings the box tool, the
routing and properties entries, the resize behavior, `BoxInsert`, and Stoat's preferences.

The app is a palette, a note, and the canvas:

```tsx
--8<-- "stoat/src/steps/51-viewer/Viewer.tsx:viewer-app"
```

**No preset builds a selection, so the canvas keeps a viewer selection.** Chapter 8 met `viewerSelection`: the
selection a canvas keeps when no preset builds one, which reads the scene's store and ignores every write the canvas
makes. Nothing here passes it; the canvas picks it by itself, because the preset that builds a selection is editing's
`presets.selection`, which `presets.select` and many of editing's other presets include.
`selectable={false}`, also from Chapter 8, is for a canvas whose presets would write the selection; this one has
none that do.

**The hand is the starting tool.** Chapter 16 said a canvas starts on `select` when one is mounted, and on no tool
otherwise. A viewer has no `select`, and `presets.view` mounts the hand through `presets.viewTools`, so
`defaultActiveTool="hand"` makes a plain drag pan. Without it, a drag would do nothing, and panning would take the
wheel, a middle-button drag, or Space held down. The palette has no `include`, so it lists every tool the canvas
mounts, and it is the evidence that nothing else is mounted.

**The session refuses to write.** The canvas is handed a read-only session over the scene, Chapter 38's
`useEditingSession` with `readOnly: true`, so no preset added later can make the viewer change its document, and the
undo and redo every `<SceneCanvas>` registers have nothing to step. Chapter 37's `<SceneViewCanvas>` registers neither,
and is the choice for a view that takes no input at all.

The document is a file, held as data in the example. It is a scene-document envelope, the form Stoat's Save has
written since Chapter 11, saved here without its history. Its opening lines hold the envelope, the layers, and Start
with its label:

```json
--8<-- "stoat/src/steps/51-viewer/stoat.json:1:25"
```

The viewer opens it the way Chapter 11 opens a file, then builds a new scene from it rather than loading into one:

```ts
--8<-- "stoat/src/steps/51-viewer/document.ts"
```

`loadScene` is Chapter 11's call for code that has no scene yet, and a viewer has none. It starts the scene with an
empty history. A file saved with its history carries it beside the scene, and the viewer leaves it unread: a player
has no use for a list of edits. The labels are text nodes, so their painter matters; a document whose nodes no
installed painter claims would draw with the kit's fallbacks, as Chapter 48 described.

## Measuring the bundle

What the viewer ships is what its imports reach. Read from its modules and the manifests, not measured:

| Import | Package | Tier | Installs authoring? |
|---|---|---|---|
| `SceneCanvas`, `WeaselProvider`, `HOME_VIEW`, `decodeSceneDocument`, `loadScene`, `asNodeId` | `@weasel-js/core` | `core` | No |
| `presets.view` | `@weasel-js/core/presets` | `core` | No |
| Stoat's painters and font, through `stoatRuntime` | `@weasel-js/core`, `@weasel-js/core/renderer` | `core` | No |
| `TEXT_PAINTER`, through `stoatRuntime` | `@weasel-js/text-tools` | `plugin` | Yes: it depends on `@weasel-js/editing` |
| `ThemeProvider`, `defineTheme` | `@weasel-js/theme` | `other` | No |
| `Bar`, `ToolPalette` | `@weasel-js/ui` | `other` | No |
| `kitIcons`, through step 47's `ICONS` | `@weasel-js/ui-canvas/kit-icons` | `plugin` | Yes: `editing` is a peer, and its glyph table is in the list |

Two rows cross the line. The first is the gap Chapter 48 found: the text painter imports nothing from editing, but the
only package that ships it depends on editing, so a player that draws labels installs the authoring side. It is filed
in the repository's to-do list, under "Text & fonts", and closes when the painter comes from a package with no
editing dependency. The second is the example's own: it mounts the icon registry as step 47 does, with the kit's
tables whole, so that every glyph a control could name is there. A viewer shipped on its own would mount only the
tables its controls draw from, `@weasel-js/core/icons` for the hand and `@weasel-js/ui/icons` for the kit's
components.

A third crossing waits in Stoat's full documents, which is why the example's file holds no connector. A connector's
route is a function, saved by its key in the scene's registry (Chapter 11), and a load needs the function back. That
registry, `withDiagramRegistry`, ships from `@weasel-js/diagram`'s root, and the diagram package depends on editing.

Everything else is core and what core depends on, the UI kit, and the theme. `@weasel-js/core` depends on none of the
authoring packages.

No script in the repository measures a viewer's bundle as a whole, and there is no size budget for one. What the
repository measures is narrower. `npm run check:treeshake` bundles one-line consumers against the built packages and
fails when a leaf import from core grows past 512 bytes, or when a `<SceneCanvas>` handed editing's `select` preset
alone carries another preset's modules, which keeps a preset an app does not import out of its bundle.
`npm run check:react-free` walks the built module graph of each entry that promises no React, such as
`@weasel-js/core/json`, and fails if React appears in it. To measure a viewer, take the method `check:treeshake`
uses: bundle the viewer's entry against the built packages with React external, and read the chunk graph and the
module list from the bundler's output. Whether editing's code lands in the bundle, rather than only in
`node_modules`, is what that reading answers.
[Measuring what a bundle holds](reference/16-apps/03-shapes-of-app.md#measuring-what-a-bundle-holds) has each script
and what it fails on.

## Going further

A player can go further than leaving out authoring. One whose documents never change after they are made can run
the engine's geometry at build time and ship only the results, so its runtime installs none of weasel; Chapter 57
reads tracey, which does that. Between the two sit a `<SceneViewCanvas>` painted by a worker, and
`renderSceneToPixels` for a player that wants a picture rather than a canvas (Chapter 40).

## The example

| File | Holds |
|---|---|
| `Viewer.tsx` | The theme and the kit's providers, the palette, the note, and the canvas. |
| `document.ts` | Opening the saved file as a new scene, and the ids of its boxes. |
| `stoat.json` | The saved document: three labeled boxes in a scene-document envelope. |
| `Viewer.css` | The layout, in the theme's tokens, in both modes. |

From step 48 it imports, unchanged, `stoatRuntime` from `runtime.ts`. From step 47 it imports, unchanged, the glyphs
from `icons.ts` and the theme from `theme.ts`, and through `runtime.ts`, `STOAT_PAINTERS` from `drawBox.ts`, whose
import of `fonts.ts` registers Stoat's font. `document.ts` imports two types from step 47, `StoatData` and
`StoatLayer`; a type import is erased when the code is built, so `Stoat.tsx`, the editor's own module, is never
loaded. The viewer reads no session and keeps nothing between visits.

## Testing the step

```tsx
--8<-- "stoat/src/steps/51-viewer/Viewer.browser.test.tsx"
```

The first test finds each box's fill a quarter of the way down it, where neither its stroke nor its label reaches,
so the runtime half's painters drew the saved document. The second finds one tool in the palette, the hand, already
on. The third drags from inside Start by half a box across and a box down, and finds both Start's fill and Work's
where the pan put them; Work was never pressed, so the view moved and no box did. It then pins that Start's pose is
the file's and that the history has nothing to undo. The fourth mounts the viewer as a Mac, a Windows, and a Linux
browser would and finds the note naming Cmd or Ctrl. Every point comes from the document's poses and the view. The
tests run in a browser because the canvas paints with WebGL and the dispatcher measures real pointer events against
the canvas's rect.
