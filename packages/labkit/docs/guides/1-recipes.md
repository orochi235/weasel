# Recipes

Composition patterns for common lab shapes.

## Shell and primitives

### A minimal lab shell with a tiled grid

```tsx
import { LabShell, Workspace } from "@weasel-js/labkit";
import "@weasel-js/labkit/styles.css";

export function MyLab() {
  return (
    <LabShell title="My Lab">
      <Workspace ids={["a", "b", "c"]} resizable>
        <MyPane id="a" />
        <MyPane id="b" />
        <MyPane id="c" />
      </Workspace>
    </LabShell>
  );
}
```

`ids` are matched positionally and are what `resizable` and `reorderable` key
off; without them a tile is identified by its position, so closing one from the
middle shifts every id after it. `<Trial>` is not usable here — it reads the lab
store and only mounts inside a `<Lab>`.

### Expanding a tile to fill the window

Every `<Workspace>` tile is wrapped in a `<Lightbox>`, with a small
expand button in its top-right corner. The tile's element is lifted into the
browser's top layer, not remounted, so size the content from a
`ResizeObserver` and it follows.

A double-click opens it only where you ask, since most content has its own use
for one. For an image tile:

```tsx
<Workspace ids={["output", "mechanism"]} expandOnDoubleClick={(id) => id === "output"}>
  <OutputTile />
  <MechanismTile />
</Workspace>
```

Even there, a double-click on a control, inside `[data-lk-lightbox-ignore]`, or
one your own handler calls `preventDefault()` on does not open it.

A tile with a title bar of its own can carry the control there instead; the
corner button steps aside while `useLightboxControl` is mounted:

```tsx
import { useLightboxControl } from "@weasel-js/labkit";

function TileHeader({ title }: { title: string }) {
  const lightbox = useLightboxControl();
  return (
    <header>
      {title}
      {lightbox ? (
        <button type="button" onClick={lightbox.toggle}>
          {lightbox.expanded ? "Close" : "Expand"}
        </button>
      ) : null}
    </header>
  );
}
```

Anything drawn for a tile from outside it — a shared buffer it paints into —
has to come along when it expands. Wrap the tiles in `<LightboxLayers below={…}
above={…}>` naming those elements: an open lightbox lifts them around itself,
covering the window. `<Lab>` does this for its own surface, and scopes the
surface to the expanded trial so no other tile paints over it.

### A toolbar with undo/redo and a save button

```tsx
import { ActionButton } from "@weasel-js/ui/components/ActionButton";
import { Bar } from "@weasel-js/ui/components/Bar";

<Bar label="My Trial" lead="label" roving size="sm" framed="band">
  <ActionButton label="Undo" onPress={onUndo} disabled={!canUndo} />
  <ActionButton label="Redo" onPress={onRedo} disabled={!canRedo} />
  <Bar.Spacer />
  <ActionButton label="Save" onPress={onSave} />
</Bar>;
```

### A status bar with several readouts

```tsx
import { Bar } from "@weasel-js/ui/components/Bar";
import { FpsMeter } from "@weasel-js/ui/components/FpsMeter";

<Bar framed="status" divided>
  <Bar.Readout>Items: {items.length}</Bar.Readout>
  <Bar.Readout>Zoom: {Math.round(zoom * 100)}%</Bar.Readout>
  <Bar.Spacer />
  <Bar.Readout>
    <FpsMeter />
  </Bar.Readout>
</Bar>;
```

### A legend in a panel the user can move

`<Legend>` (from `@weasel-js/ui/components/Legend`) is a color key: one row per entry, each swatch drawn the way its ink
is drawn on the canvas — `line` (the default), `dash`, `dot` or `band`. It is
presentational, with no handlers and no state.

`<PersistedFloatingPanel>` is ui's `<FloatingPanel>` remembering where it was
left: it floats over its offset parent and snaps to the corners it is allowed. Drag it from anywhere that is not a
control; `input`, `button`, `a`, `select`, `textarea` and any `[data-no-drag]`
element pass their pointer through instead. It remembers its place only inside a
`<Lab>` or a `<Persistence>`, as every `usePersistedState` value does.

**Parent it to the canvas stack's overlay.** It positions against its offset
parent, so nested inside another absolutely-positioned overlay child it would
measure that child's box rather than the canvas.

```tsx
import { PersistedFloatingPanel } from "@weasel-js/labkit";
import { Legend } from "@weasel-js/ui/components/Legend";

<div className="lk-canvas-stack__overlay">
  <PersistedFloatingPanel anchor="bottom-right" persist="legend">
    <Legend
      entries={[
        { key: "contour", label: "contour", color: "#7d7f86" },
        { key: "floor", label: "bend floor", color: "#9a9ca3", mark: "dash" },
        { key: "authored", label: "authored", color: "#2aa87a", mark: "dot" },
      ]}
    />
  </PersistedFloatingPanel>
</div>;
```

| `PersistedFloatingPanel` prop | Default |                                          |
| -------------------- | --------------- | ------------------------------------------------ |
| `anchor`             | `'bottom-left'` | corner it rests in until dragged                 |
| `snapCorners`        | all four        | corners allowed to capture it                    |
| `inset`              | `12`            | pixels in from a corner when snapped             |
| `persist`            | —               | name to remember its place under; omit to forget |

| `Legend` entry field |          |                                     |
| -------------------- | -------- | ----------------------------------- |
| `key`                | required | React key                           |
| `label`              | required | the text                            |
| `color`              | required | swatch ink                          |
| `mark`               | `'line'` | `line` \| `dash` \| `dot` \| `band` |

## Styling labkit from your own stylesheet

Two prefixes, and they are not interchangeable:

- **`lk-*`** — DOM class names.
- **`--wzl-*`** — design tokens: color, spacing, type, motion.

So `var(--lk-border, #333)` is the trap. No `--lk-*` custom property is ever
declared, so every rule written that way takes its fallback and nothing warns.
The usual symptom is a panel that looks right in the mode you built in and
wrong in the other one.

Style against tokens rather than your own constants, so your surfaces follow
the theme the lab is in:

```css
.my-panel {
  background: var(--wzl-surface);
  border: var(--wzl-border-w) solid var(--wzl-line-subtle);
  color: var(--wzl-fg);
}
```

**Tokens are scoped to `.lk-root`**, which `<LabShell>` applies — `<Lab>`
renders one for you. A labkit component mounted outside that root (a bare
`<ControlPanel>` in your own pane, say) resolves no tokens at all, and the same
silent fallback applies. Wrap it in `<LabRoot>`, which is that element on its
own: the tokens, the font stack, the box-sizing reset, the element defaults a
lab's bare markup is styled by, and a theme when your app has not applied one.

```tsx
import { LabRoot, ControlPanel } from '@weasel-js/labkit';
import '@weasel-js/labkit/styles.css';

<LabRoot>
  <ControlPanel {...props} />
</LabRoot>;
```

**Component class names are not public API.** Every component takes a
`className`; add your own class through it and style that. Selectors written
against `lk-*` names work until they don't, with no deprecation.

## Capabilities

### Build a drag-and-drop layout lab

A lab where users drag items from a palette onto a canvas, with layer toggles and undo. (See `examples/drag-lab/` for the full version.)

```tsx
import { type ConfigOf, defineInstrument, f, Lab } from "@weasel-js/labkit";
import "@weasel-js/labkit/styles.css";

interface Plant {
  id: string;
  kind: "tree" | "flower";
  x: number;
  y: number;
}
interface State {
  plants: Plant[];
}

const gardenConfig = f.schema({ showGrid: f.boolean(true) });

const Garden = defineInstrument<State, ConfigOf<typeof gardenConfig>>({
  name: "Garden",
  config: gardenConfig,
  initialState: () => ({ plants: [] }),
  render: () => null,
  canvas: {
    layers: [
      {
        id: "grid",
        draw: (ctx, { config }) => {
          /* draw grid if config.showGrid */
        },
      },
      {
        id: "plants",
        draw: (ctx, { state }) => {
          /* draw state.plants */
        },
      },
    ],
  },
  layers: { ids: ["grid", "plants"] },
  dragDrop: {
    palette: [
      { id: "tree", label: "🌳 Tree" },
      { id: "flower", label: "🌸 Flower" },
    ],
    onDrop: (worldPos, item, state) => ({
      plants: [
        ...state.plants,
        {
          id: `${item.id}-${Date.now()}`,
          kind: item.id as Plant["kind"],
          ...worldPos,
        },
      ],
    }),
  },
  undo: { snapshotOn: ["canvas.itemAdded"], maxDepth: 50 },
});

export function GardenLab() {
  return (
    <Lab
      instruments={[Garden]}
      storageKey="garden"
    />
  );
}
```

The Trial automatically:

- Renders the `<Palette>` in the sidebar above any layer list
- Places `<LayerList>` in the sidebar (because `instrument.layers` is set)
- Wires Undo/Redo toolbar buttons (every trial has them unless `undo: false`)
- Snapshots state on `canvas.itemAdded` (emitted by the drop pipeline)

### Build a layered visualization lab (canvas + layer toggles)

For data viz where users want to toggle traces, reference grids, or annotation layers:

```tsx
const vizConfig = f.schema({
  binCount: f.number(20).range(5, 100).step(1).label("Bins"),
});

const Viz = defineInstrument<{ data: number[] }, ConfigOf<typeof vizConfig>>({
  name: "Histogram",
  config: vizConfig,
  initialState: () => ({ data: generateSamples() }),
  render: () => null,
  canvas: {
    layers: [
      { id: "axes", draw: drawAxes },
      { id: "bars", draw: drawBars },
      { id: "mean", draw: drawMeanLine },
      { id: "callouts", draw: drawCallouts },
    ],
  },
  layers: { ids: ["axes", "bars", "mean", "callouts"] },
});
```

Users can hide individual layers via the sidebar's `<LayerList>` and reorder them by dragging the handle. The canvas redraws only the dirty layers on each frame.

To pin a layer (always visible, not reorderable), give `layers.ids` a `LayerDescriptor` in place of the bare id: `{ id: "axes", label: "Axes", alwaysOn: true }`.

### A slider that catches on the values that mean something

`.stops()` gives a number's slider detents, declared in the stored unit like `.range()`:

```tsx
const config = f.schema({
  level: f.number(0).range(-0.12, 0.12).step(0.001).suffix("em").stops([0]),
  depth: f.number(0.5).range(0, 1).step(0.01).unit({ suffix: "%", scale: 0.01, places: 0 }).stops([0.5]),
});
```

Each stop is drawn on the track. A drag passing within the `targets.sliderStopSnapPx` kit setting of one lands on it, and holding alt passes it by. The readout's arrow keys stop on one they cross. Given `draftConfig`, the panel sends the drag there and calls `setConfig` once, on release, so the drag is one undo step.

### Add a custom undoable action via `ctx.emit(...)`

By default, the trial snapshots state on `'state.change'`. To make a non-state operation undoable, emit a custom event from the instrument and list it in `undo.snapshotOn`:

```tsx
const Editor = defineInstrument<{ items: Item[] }, {}>({
  name: "Editor",
  initialState: () => ({ items: [] }),
  render: (ctx) => (
    <button
      onClick={() => {
        ctx.setState((s) => ({ items: shuffle(s.items) }));
        ctx.emit("items.shuffled");
      }}
    >
      Shuffle
    </button>
  ),
  undo: {
    snapshotOn: ["state.change", "items.shuffled"],
    maxDepth: 50,
  },
});
```

The snapshot is taken **before** the state change, so undoing returns to the pre-shuffle state. `snapshotOn` is a set: each event in the list triggers at most one snapshot per call, even if multiple events match the same change.

Each `ctx.setState` is a step of its own. For an edit that moves through many states, such as a drag, write the passing ones with `ctx.draftState` and the last with `ctx.setState`; together they are one step:

```tsx
onPointerMove={(e) => ctx.draftState((s) => ({ ...s, at: pointAt(e) }))}
onPointerUp={(e) => ctx.setState((s) => ({ ...s, at: pointAt(e) }))}
onPointerCancel={() => ctx.setState(stateAtPress)}
```

A drag settled on the state it began with leaves no step.

System events worth knowing:

- `'state.change'` — fired after `ctx.setState` (built-in)
- `'config.change'` — fired after `ctx.setConfig` (built-in)
- `'config.change:<key>'` — also fired with the specific key suffix
- `'canvas.itemAdded'` — fired by the drag-drop pipeline after a successful drop
- `'layers.toggle'` / `'layers.reorder'` — fired by `<LayerList>` interactions

## Annotations

### Let users draw on an instrument's picture

An instrument names the regions that accept marks. Everything else — the tool
palette, the overlay, the store, undo, persistence, export — is labkit's.

`targets()` is called with the trial's state and config, not from inside a
component, so the refs it hands back have to be reachable from outside React:

```tsx
import { createRef } from "react";
import { type CaptureSource, defineInstrument, f } from "@weasel-js/labkit";

const paneRef = createRef<HTMLDivElement>();
const CONTENT = { width: 260, height: 180 };

export const Inspector = defineInstrument({
  name: "Inspector",
  config: f.schema({
    angle: f.number(0).range(-45, 45).step(1),
    label: f.string("bracket-7"),
  }),
  initialState: () => ({}),
  render: (ctx) => (
    <div ref={paneRef}>
      <Part angle={ctx.config.angle} />
    </div>
  ),
  annotations: {
    targets: () => [
      {
        id: "pane",
        ref: paneRef,
        content: CONTENT,
        positionDependsOn: ["angle"],
        base: (): CaptureSource => ({
          kind: "svg",
          markup: paneRef.current?.querySelector("svg")?.outerHTML ?? "",
        }),
      },
    ],
    meaning: {
      statuses: [
        { id: "open", label: "Open", color: "#e5484d" },
        { id: "confirmed", label: "Confirmed", color: "#f5a524" },
        { id: "fixed", label: "Fixed", color: "#30a46c" },
      ],
    },
  },
});
```

| Target field | |
| --- | --- |
| `id` | Names the target. A mark's id is `<target>/<node>` |
| `ref` | The element the overlay tracks and takes input from |
| `content` | Intrinsic size in CSS pixels at zoom 1 — the box positions are fractions *of* |
| `positionDependsOn` | Config keys whose change means a stored position no longer refers to the same picture |
| `positionValues` | Whatever else moves the picture, as values by name: `{ box: state.box }` |
| `base` | The picture underneath the marks, for an export to draw over. A base that measures the content itself, as one rendered only for the export does, returns it as `content`, which then sizes the export in place of the target's |
| `view` | The pane's camera, mirrored so marks pan and zoom with what they mark |

An instrument that declares `canvas` gives `canvas` (a rect in its world) in place of `ref`, `content`,
`view` and `base`: labkit tracks the canvas, follows the trial's camera, and exports the shown layers over that
rect, on `ground` if one is given.

Positions cross the store boundary as fractions rather than pixels so a mark
stays on the same feature when the picture is rendered at a different
resolution. `positionDependsOn` is compared by value and labkit never looks
inside it: a mark whose declared keys have moved draws dashed rather than
vanishing, because it still describes something.

Declare `positionDependsOn` per target, not per instrument. In a two-pane lab
where one config key only moves the right pane, only that target lists it, and a
mark on the left survives a change that would strand one on the right.

### Read the marks from your own UI

`useAnnotations()` returns a stable facade over mutable scenes and re-renders
its caller whenever a mark changes. Reading `query()` without it renders one
answer and never revises it.

```tsx
import { useAnnotations } from "@weasel-js/labkit";

function MarkCount({ config }: { config: Config }) {
  const marks = useAnnotations();
  const all = marks.query();
  const stale = all.filter((m) => marks.isStale(m, config)).length;
  return <span>{all.length} marks{stale > 0 ? `, ${stale} stale` : ""}</span>;
}
```

It throws outside a trial whose instrument declares `annotations`. For chrome
that renders in every trial and does something else where there are no marks,
use `useAnnotationsOptional()`.

`query(q?)` filters by `target`, `kind`, `status`, `tags` and an arbitrary
`where`, ANDed. `hitTest(target, pt, tol?)` returns marks under a point, topmost
first; `within(target, box)` returns marks wholly inside a marquee. Both take
fractions, not pixels.

### Export a picture with its marks on it

```tsx
const { blob, width, height } = await marks.capture("pane", {
  format: "svg",
  scale: 2,
});
```

The route depends on the target's `base`. An SVG base nests beside the marks in
one document, which makes `format: 'svg'` a real vector export; anything else
stacks rasters, with the marks drawn offscreen at export scale rather than read
back off the live surface — so a capture neither depends on nor disturbs what is
on screen. Resolution follows the target's `content` box times `scale`, not the
size the pane happens to be on screen. A target declaring no `base` still
exports, its marks on transparency.

Declaring `annotations` earns an Export button in the trial toolbar.
`AnnotationsCapability.onCapture` fires after every export, labkit's own chrome
included, for a host that wants to file the blob somewhere of its own.

### Keep the marks somewhere else

Marks live in `TrialRecord.annotations` by default, written on a trailing
debounce and flushed on unmount. An instrument whose marks belong in a format it
already owns declares storage instead, and labkit never writes its own slot:

```tsx
annotations: {
  targets: () => [...],
  storage: {
    load: () => JSON.parse(localStorage.getItem("my-marks") ?? "null"),
    save: (doc) => localStorage.setItem("my-marks", JSON.stringify(doc)),
  },
}
```

Both halves are called outside React, and `save` is already debounced by the
time it arrives.

Undo is weasel history, not a second stack: `marks.undo()` / `redo()` take back
the most recent mark change wherever it was made. Declaring `annotations` earns
the trial's undo and redo buttons whether or not the instrument also declares
`undo`; a trial declaring both gives the marks the buttons first.

## Chrome

### Add a toolbar button, a readout, or a sidebar panel

A `TrialContribution` names one of six regions — `titlebar`, `toolbar`,
`palette`, `sidebar`, `viewport`, `status` — and supplies data the region lays
out. Contributions on `<Lab chrome>` reach every trial; an instrument's own
`chrome` field reaches only its own.

```tsx
import type { TrialContribution } from "@weasel-js/labkit";
import { icon } from "./icons.gen"; // the app's icon(): see @weasel-js/icons

const chrome: TrialContribution[] = [
  { id: "seed", region: "status", item: { text: `seed ${seed}` } },
  {
    id: "notes",
    region: "sidebar",
    item: { title: "Notes", body: <Notes />, undockAs: "floating" },
  },
  {
    id: "reseed",
    region: "toolbar",
    item: { icon: icon("ui:randomize"), label: "Reseed", shortcut: "R", onActivate: reseed },
  },
];

<Lab chrome={chrome} suppress={["fps"]} instruments={[…]} />;
```

Groups sort by first appearance and items sort within a group by declaration
order; `end` pushes a contribution and its group to the far end of the region.
`suppress` drops a built-in by id — `undo`, `redo`, `loupe`, `eyedropper`,
`picked-color`, `zoom-in`, `zoom-out`, `actual-size`, `zoom-control`, `scale`,
`fps`, `export`, `marks`, `settings`, `snapshot-load`, `clone`, `reset`,
`snapshot`, `close` — and throws on an id that is not there.

Supplying `render: (ctx) => ReactNode` instead of `item` draws your own
content in place of the button, section or readout the region would draw;
`group`, `start` and `end` still place it, so sharing a group with an `end`
member moves it to the far end too. `ctx` is the
`TrialChromeContext`: the trial's id, zoom, undo bindings, resolved config,
snapshots, tool slot, and the trial operations.

### Let a sidebar panel be torn out

A sidebar section offers a tear-out control by default. It goes into the
workspace as a tile beside the trials, or as a floating panel, with the trial
still rendering into it:

```tsx
{ id: "notes", region: "sidebar",
  item: { title: "Notes", body: <Notes />, undockAs: "floating" } }
```

Set `undockable: false` on a section that only makes sense beside its trial.
From a contribution's own `render`, `ctx.undockPanel(sectionId, as?)` and
`ctx.dockPanel(sectionId)` move one, and `ctx.undockedPanels` says which are
out.
