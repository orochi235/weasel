# 53. WeaselChart: where Stoat ends up

WeaselDraw edits shapes that mean nothing beyond how they look. WeaselChart (`apps/chart`), the repository's diagram
editor, edits shapes that stand for something: flowcharts and the other diagram types, sequence diagrams, and charts
drawn from data. They sit on pages, kept in the browser between visits and saved as `.weaselchart.json` files, and
behind the Mode menu is a second editor, for effect pipelines, with a document of its own.

Most of the app's own decisions come from one question: which parts of a document are nodes the user edits directly,
and which are drawn from data that has to be edited instead. The chapter first reads the app for which chapters built
each part, then for what it has that no step of Stoat reached, and last for where a chart's own data stops and the
scene takes over. The app calls its whole document a chart, and this chapter does too; a chart drawn from data,
[Chapter 46](46-scales-charts-and-simulations.md)'s, is a **plot** here. Every passage quoted is the app's own source.

Stoat's last step, Chapter 47's, is an app of its own in `apps/guide-stoat`, and the two share no code: they take
the same engine pieces for the same jobs and part where each made its own call. Stoat keeps a second canvas on its
scene, rulers, a history panel, and a last-operation panel, none of which WeaselChart has. WeaselChart has the
sequence diagrams, themes, file formats, and pipeline mode that no step reached. So this chapter reads WeaselChart
as the place the book's ideas meet in one finished editor, and points back to the chapter, and so to the Stoat
step, that taught each.

## Reading it

`main.tsx` registers the bundled font and mounts the icon registry and the theme around `App`
([Chapter 31](31-themes-icons-and-cursors.md)). `App.tsx` mounts `<EditorShell>`
([Chapter 32](32-the-editor-frame.md)) with the app's prefs store and menus, and a toast region inside it. Below
them, most of the app is parts a chapter has taught, and the last column says where the app goes further:

| File | What it does | Taught in | Where the app goes further |
|---|---|---|---|
| `App.tsx`, `modes.ts`, `menuBar.ts` | The shell, the two modes, the menu titles | [28](28-menus-and-commands.md), [32](32-the-editor-frame.md) | Each mode brings its own menus; a Mode menu shows in both. |
| `chartDocument.ts` | The scene's types, its one layer, its registry, the page size | [5](05-the-scene-tree.md), [25](25-nodes-that-follow-other-nodes.md), [47](47-diagrams.md) | The document is the diagram package's `DiagramSceneData`, with no node kind of the app's own. |
| `chartPersistence.ts`, `useReplacedCount.ts` | The session, Open, Save, and replacing the whole chart | [7](07-history-and-undo.md), [11](11-saving-and-loading.md), [32](32-the-editor-frame.md) | New, Open, and Import each replace everything as one undo entry. |
| `ChartWorkspace.tsx` | The canvas, its sidebars, and its commands | [13](13-bindings-and-the-dispatcher.md), [15](15-keys-scopes-and-keymaps.md), [17](17-presets-and-contributions.md), [26](26-text.md) | Delete and text editing know about sequences and plots. |
| `useChartSnap.ts` | The page grid, snapping, and the presets | [17](17-presets-and-contributions.md), [19](19-snapping-guides-and-measuring.md) | The spacing hints line up bodies only, never connectors or labels. |
| `useChartDiagram.tsx` | Ports, edge ends, waypoints, labels, containers, off-page tags, tools, and the publishers | [18](18-picking-affordances-and-cursors.md), [25](25-nodes-that-follow-other-nodes.md), [47](47-diagrams.md) | Every shipped stencil group, and a router and a layout chosen by the chart's diagram type. |
| `stencilDrop.ts`, `StencilPanel.tsx` | The Shapes panels and a stencil carried onto the page | [19](19-snapping-guides-and-measuring.md), [27](27-clipboard-drop-and-paste.md), [47](47-diagrams.md) | A dropped stencil lands where a move would snap it, in one step. |
| `autoLayout.ts` | Arrange, then Auto layout | [47](47-diagrams.md) | The layout is the diagram type's, and the command is off for a type with none. |
| `chartCommands.ts`, `prefs.ts`, `toolbar/` | Menus, the View toggles, the prefs schema, the toolbar | [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md), [28](28-menus-and-commands.md) | Each toolbar group is a prefs schema drawn by `PrefsBar`. |
| `pages/` | The page strip, Page Setup, Add Page, and the fitted view | [3](03-where-things-are.md), [23](23-containers-layout-and-pages.md), [32](32-the-editor-frame.md) | A page is added from a template: a diagram, a sequence, or a plot. |
| `exportCommands.ts` | A page as SVG or PNG, every page as one PDF | [40](40-export-and-rendering-off-screen.md) | The diagram package's page exports, painted on the theme's page color. |
| `PlotDataSection.tsx` | The Data panel for the plot the selection is in | [46](46-scales-charts-and-simulations.md) | Every change in the panel is one undo entry on the plot's spec. |

The parts no step reached, sequences, themes, file formats, and pipeline mode, have the next section to themselves.
[In this repository](reference/16-apps/01-in-this-repository.md#weaselchart-appschart) lists every package the app
imports.

**Two modes are two workspaces.** [Chapter 29](29-modes-and-capabilities.md)'s modes say which tools may run on one
canvas. WeaselChart's two modes edit different documents with different editors, so no mode machine is involved: the
switch is React state, and each document is made above it:

```tsx
--8<-- "chart/src/App.tsx:modes"
```

A visit to pipeline mode therefore unmounts the chart's canvas and keeps its scene, with its undo stack and
selection. The Mode menu's rows are commands ([Chapter 28](28-menus-and-commands.md)), each held while its mode is on.
Each mode contributes its own rows under one set of menu titles, and a title nothing is contributed to is left out, so
Run shows in pipeline mode only.

**The document is a diagram scene.** The app defines no node kind and no painter:

```ts
--8<-- "chart/src/chartDocument.ts:chart-data"
```

Its shapes are the diagram package's stencil bodies, its connectors and labels are the package's derived nodes, and
`withDiagramRegistry` is what lets a saved chart find their geometry again
([Chapter 25](25-nodes-that-follow-other-nodes.md)). A page is US Letter, landscape, at 96 units to the inch.

The session is `useSessionPersistence` under two `localStorage` keys, one for the scene and one for its undo stack
([Chapter 32](32-the-editor-frame.md)), and Save downloads the scene's own JSON
([Chapter 11](11-saving-and-loading.md)). New, Open, and Import replace the nodes, pages, and document values in
one batch, so Undo brings the old chart back whole. That makes an undo able to swap the entire document under an
open panel. `useReplacedCount` observes the history for those entries ([Chapter 7](07-history-and-undo.md)) and
counts each one applied, undone, or redone, and the Sequence panel and the page strip are keyed on the count, so
they read the new chart afresh.

**The canvas is presets and contributions.** `useChartSnap` turns on `presets.draw` and the text tools' preset
([Chapter 17](17-presets-and-contributions.md)), with guides' spacing hints while either "Snap to other shapes" or
"Snap to equal gaps" is on, filtered to bodies so a shape never lines up with a connector or a label
([Chapter 19](19-snapping-guides-and-measuring.md)). The grid is the editor frame's `usePageGrid`.

`useChartDiagram` builds the diagram package's contributions, and the order it lists them in is a decision, because
the last registered is hit first ([Chapter 18](18-picking-affordances-and-cursors.md)). An edge's end sits on a port
and beside a waypoint, so edge ends come after both, or a press on one would start a new connector. A sequence's parts
come last of all, and the plot's handles before everything. The ports are where WeaselChart and Stoat part:

```tsx
--8<-- "chart/src/useChartDiagram.tsx:ports"
```

`sizePx: 0` paints no port mark; the port is still hit within 8 pixels. With `bodies: true`, a release anywhere over
a shape lands on whichever of its ports faces the other end. Stoat paints its ports and shows them on boxes that
are not selected. A new connector takes the router the page's diagram type names, `avoid` when it names none.

Components mounted as the canvas's children publish three deps ([Chapter 10](10-deps-and-the-adapter.md)):
`insert`, which builds stencil bodies; `canDropInto`, which drops shapes only into containers and lanes, and lanes
only into pools; and `transformFollowers`, which carries a connector's waypoints along with a move and lays a
resized shape's rows out again. A child registers after the canvas, and the newest source is the one asked first.
Two more children mount the package's edit passes, `useAvoidRouting` and `useHops`, which route connectors around
shapes and draw line jumps ([Chapter 47](47-diagrams.md)).

## What it has beyond the book's steps

Each of these keeps something other than ordinary nodes as its source: a sequence's data, a theme, a file format's
interchange document, or a pipeline.

### Sequence diagrams

A sequence diagram is one root node holding `SequenceData`, with its lifelines, messages, and fragments drawn as
nodes under it ([Chapter 47](47-diagrams.md)). The Sequence panel in the left sidebar holds the sequence tools
apart from the main palette and, under them, pickers for what each tool adds. A picker also changes what is
selected of its kind: choosing an arrow retypes every selected message, as one undo entry through `commitSequence`.
The panel opens folded on a chart with no sequence and open on one that has one.
[Sequence diagrams](reference/10-other-spaces/03-diagrams.md#sequence-diagrams) lists the editors it calls.

### Themes

A chart's colors are a `DiagramTheme` kept as the `diagram:theme` document value
([Chapter 11](11-saving-and-loading.md)), not tokens of the app's chrome:
[Chapter 31](31-themes-icons-and-cursors.md)'s theme colors the editor, and this one colors the document, so it
saves, undoes, and travels with the file. Format, then Theme lists the shipped themes, from paper to mono, each
applied as one undo entry. A theme moves between charts as a `.weasel-theme.json` file through Import Theme and
Export Theme.

Edit Theme opens a Theme panel in the Format sidebar. Dragging one of its colors recolors the whole chart, and
writing that on every move would rewrite every node each time. So `useThemeEdit` writes nothing while a value
moves: it works the new theme out against the document and shows the result through the scene's overrides
([Chapter 14](14-drags-and-previews.md)), at most once a frame through `useVisibleRaf`. Letting go applies the
theme as one entry, and a canceled drag only drops the preview. An edit or an undo made meanwhile acts on the real
document, and the preview is worked out again over it.
[Diagram types and themes](reference/10-other-spaces/03-diagrams.md#diagram-types-and-themes) has the theme's
fields.

### Files and templates

File, then Import reads any format `@weasel-js/diagram-formats` can read and replaces the chart with what it holds, as
one entry; File, then Export lists a command for every format that writes, beside the page exports. Every format
reads and writes the package's interchange document, so the app writes no format of its own
([Chapter 47](47-diagrams.md)). What a file held that a chart cannot, or what a format could not carry, arrives as a
toast listing each item. A file takes time to read, so an import whose chart was replaced meanwhile, or that a later
pick overtook, is dropped when it finishes.

File, then New, and Page, then Add Page, list the package's page templates in three groups: each diagram type, the
sequence diagram, and each plot kind. [Diagram files](reference/09-data-in-and-out/08-diagram-files.md) has every
format.

### Pipeline mode

Pipeline mode edits an effect pipeline: stages joined by wires, drawn by `EffectEditor` from
`@weasel-js/diagram/effect` in one of three looks, Node graph, Rack, or Lanes. Its document is an `EffectDoc`, plain
data with no scene, so none of the scene's machinery applies: no ops, no scene history, and no session hook. The
engine's pieces still do, each on its own. `usePipelineDoc` gives the document a history from `@weasel-js/history`,
each step one swap of the whole document ([Chapter 7](07-history-and-undo.md)):

```ts
--8<-- "chart/src/pipeline/usePipelineDoc.ts:change"
```

A preview shows a document while an edit runs with no step, and the edit that ends it is one step from where the
preview began. `useAutosave` keeps the committed document, never the preview, which is what
[Chapter 32](32-the-editor-frame.md) offers an app whose session is not a scene. The mode's Edit menu points at its
own Undo and Redo, which bind Mod+Z and Shift+Mod+Z between gestures ([Chapter 15](15-keys-scopes-and-keymaps.md)),
and its Run menu runs, steps, and plays the pipeline over a source image or a source audio file.

**Sound.** A pipeline may hold image stages and audio stages in one document. `splitDomains` cuts it into the two
halves; the image half runs through `useEffectRunner` over a test card until an image is chosen, and the audio half
plays live through `createLiveAudioRunner` on an engine from `@weasel-js/audio` ([Chapter 44](44-sound.md)). The
engine is made on the first Play or Choose Source Audio, never on mount:

```ts
--8<-- "chart/src/pipeline/pipelineAudio.ts:awake"
```

So the context is made in answer to a command a person ran, the user activation [Chapter 44](44-sound.md) says a
context waits for. `mergeRuns` puts both halves' results in one run for the editor to draw. Splitting and merging are
the app's code because holding both kinds in one document is the app's choice: the effect package has one runner for
image stages and another for audio stages.

## Where a chart's model ends and the scene begins

Most of a chart is nodes edited as nodes. Two kinds of part are not. A sequence and a plot are each a root node
holding data, with nodes compiled from it, so an edit to one of their nodes is lost at the next compile unless it
reaches the data. A user sees no difference between a shape and a bar of a plot, and presses Delete or double-clicks
either. So the canvas has to send each edit to whichever side owns the part:

```tsx
--8<-- "chart/src/ChartWorkspace.tsx:delete-and-text"
```

The delete action is replaced through the canvas's `actions` prop ([Chapter 13](13-bindings-and-the-dispatcher.md))
with `createSequenceDeleteAction`, the diagram package's delete built on `createDeleteAction`
([Chapter 22](22-the-editing-presets.md)): a selected part of a sequence comes out of its sequence's data, a plot's
mark out of its spec through the plot package's `commitPlotDelete`, and anything else out of the scene.

A double-click opens text only where the data holds it, so an off-page tag's text, which a pass writes, and a
compiled mark's that the spec does not hold stay closed. When an edit closes, `endTextEdit` folds it into whichever
data owns it, the sequence's through `commitSequence` and the plot's through `replacePlotData`. The diagram and
plot packages each ship their own fold; one canvas holding both kinds of root is this app's, so the composition is
too.

The Format sidebar's Data panel is `PlotDataPanel` from `@weasel-js/ui-canvas`, bound to the one plot the selection
is in, each change one `replacePlotData`.

A theme crosses the same line. `applyDiagramTheme` recolors the diagram's nodes and saves the theme as the document
value. A plot's root keeps the theme its marks were compiled in, and its next compile would use that one, so the
app compiles each plot again in the new theme, through `plotThemeOf`, in the same batch:

```ts
--8<-- "chart/src/theme/applyChartTheme.ts:apply-chart-theme"
```

The way out of the scene runs the other way. `documentFromScene` reads each page back as data: a page whose root is
a plot is a plot page holding its spec, a page whose root is a sequence is a sequence page, and any other is a graph
page of nodes and edges. A format declares the page kinds it can hold, so an export command is on only while the
chart's pages fit it:

```tsx
--8<-- "chart/src/importExport.tsx:format-export"
```

A one-page format, such as Mermaid's, is asked about the page in view; a whole-document one about every page. So a
plot leaves as the spec it is kept as, never as its marks, and a format that cannot carry its page is off before
anything is written. Pipeline mode never crosses the line at all: its document is data from end to end, and
`EffectEditor` builds whatever it draws.
[A chart is a node](reference/10-other-spaces/02-scales-and-charts.md#a-chart-is-a-node) and
[Edits as data](reference/10-other-spaces/02-scales-and-charts.md#edits-as-data) have the plot package's half.
