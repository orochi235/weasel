# @weasel-js/labkit

React components for building **labs**: pages where you change parameters and
watch something redraw. A lab hosts one or more **instruments** — self-contained
experiments that own their settings and their state and render a picture from
both. Each open instrument gets a **trial**, one tile of the lab's workspace,
and the trial supplies the apparatus around it: a control panel, a toolbar, a
sidebar, undo, snapshots, persistence and drawing tools.

Reach for it when you have a visualization, a simulation or a rendering
algorithm and would rather not build the page around it.

## Install

```bash
npm i @weasel-js/labkit @weasel-js/core
```

`@weasel-js/core` is a peer dependency, pinned to the matching version. labkit
does not ship its own copy: core keeps its content handlers, paint kinds, shape
painters and markers in module-global registries, and two copies means anything
registered through one is invisible to the other — a blank canvas with no error.

React 19 is a peer dependency too (`react` and `react-dom`, `^19.0.0`). One
stylesheet import covers everything labkit draws, including the theme tokens and
the `@weasel-js/ui` components it passes through:

```ts
import '@weasel-js/labkit/styles.css';
```

Its glyphs come from the icon registry in scope. Where the app mounts none, `<Lab>`, `<LabShell>` and
`<LabRoot>` mount the kit's own tables whole, so their buttons always have icons. Mount one yourself
to add your own glyphs, or for a labkit piece used outside those three (`docs/icons.md` in the
weasel repo):

```tsx
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';

<IconRegistryProvider icons={[...kitIcons, myIcons]}>
  <App />
</IconRegistryProvider>
```

## A lab

```tsx
import { type ConfigOf, defineInstrument, f, Lab } from '@weasel-js/labkit';
import '@weasel-js/labkit/styles.css';

const config = f.schema({
  bins: f.number(20).range(5, 100).step(1).label('Bins'),
  showAxes: f.boolean(true),
});

const Histogram = defineInstrument<{ samples: number[] }, ConfigOf<typeof config>>({
  name: 'Histogram',
  config,
  initialState: () => ({ samples: sample(500) }),
  render: () => null,
  canvas: {
    layers: [
      { id: 'axes', draw: drawAxes },
      { id: 'bars', draw: drawBars },
    ],
  },
  layers: { ids: ['axes', 'bars'] },
});

export function App() {
  return (
    <Lab
      instruments={[Histogram]}
      title="Histogram"
      storageKey="histogram-lab"
    />
  );
}
```

`storageKey` makes the lab persist: its trials, snapshots, layout and mode
survive a reload and stay in step across tabs. It persists to IndexedDB — or
localStorage, with a warning, where IndexedDB will not open — and `storage`
names another substrate: `localStorageAdapter`, `sessionStorageAdapter`,
`urlHashAdapter`, or your own `StorageAdapter` over a server. The lab renders
`fallback` while it loads. Leave `storageKey` off and nothing persists.

### A lab of several pages

A lab served as several pages, each its own document, passes every page's `<Lab>`
the same `pages`: each a `{ href, label }`, a relative `href` resolving against the
open page as a link does, and a hash route (`#/dev/tools`) naming a page on one
document. Given two or more, the header's title becomes a menu of the pages,
marking the open one by the location, or by `path` when given; picking another
opens it. Keep the list in one module every page imports, so no page lacks one
the others offer.

The menu's links leave out `.html`: `snap.html` links to `snap`, and
`index.html` to `./`. Add `labRoutes()` to the Vite config so the dev and
preview servers answer those URLs with the page; without it, a module whose
name matches the page's (`snap.tsx` beside `snap.html`) answers instead. A
static host serving the build has to map `/snap` to `snap.html` too, as GitHub
Pages and Netlify do.

```tsx
const PAGES = [
  { href: './', label: 'Segmento' },
  { href: 'snap.html', label: 'Snap' },
];

<Lab instruments={[snap]} title="segmento snap" pages={PAGES} />;
```

```ts
// vite.config.ts
import { labRoutes } from '@weasel-js/labkit/vite';

export default defineConfig({ plugins: [react(), labRoutes()] });
```

### Editing under a running lab

An edit to a file that exports more than components, as an instrument's does, is
one Vite can't hot-swap, so it reloads the page and every trial's clock and view
start again. `labStale()` in the Vite config keeps the page: the lab shows a toast
saying a new version is available, with a Reload button, and goes on running the
old one until you press it. Styles and components still update in place, and a
restart of the dev server still reloads.

```ts
import { labStale } from '@weasel-js/labkit/vite';

export default defineConfig({ plugins: [react(), labStale()] });
```

### Presenting a lab

`<Lab present>` shows one trial and nothing else — no lab chrome, no trial
chrome, a transparent ground — for embedding a lab as a figure. `?present` in
the page's URL does the same, so one build serves both the lab and its embed.
`seed={{ instrument, config, state, view }}` says what that trial opens on. A
stored lab presents from records of its own (`storageKey` + `':present'`), so
an embed never shows a visitor their last session in the full lab or writes
into it; changing the seed reopens the trial on it for returning visitors.

Inside any lab, `usePresentation()` gives `{ active, enter, exit }`: `enter`
presents the focused trial and Escape returns. Nothing unmounts either way, so
a canvas keeps its context and a clock its place. Entering refits a view the
instrument places by the viewport's size (`initialView` as a function, or a
fitted stage) to the presented box; leaving gives the tile its view back.

A presented trial whose instrument declares a `clock` gets play controls along
its bottom: play and pause, speed and loop, and — for a seekable clock with a
duration — a scrub bar and a reverse switch. Space plays and pauses, the arrows
step, Home and End jump, R reverses and `<` / `>` change speed. A run that ends
plays again after three seconds until a visitor touches the controls, and the
controls hide in a box narrower than 480px — `<Lab transport={{ minWidth: 760
}}>` moves that line. `<Lab transport={false}>` leaves them off;
`<TrialTransport>` is the same controls for any lab chrome.

A host page with a play control of its own reaches the lab by `postMessage`,
in a frame or in the page itself. A presented lab answers these, and posts its
state to the window around it as it starts, on every change, and when asked —
never per frame:

```ts
const lab = iframe.contentWindow; // `window` for a <Lab present> in this page
lab.postMessage({ type: 'labkit:play' }, origin); // an ended run starts over
lab.postMessage({ type: 'labkit:pause' }, origin);
lab.postMessage({ type: 'labkit:seek', time: 1200 }, origin); // shown ms: origin + time into the pass
lab.postMessage({ type: 'labkit:query' }, origin); // ask for the state

window.addEventListener('message', ({ data }) => {
  if (data?.type !== 'labkit:state') return;
  // { clock, playing, ended, time, duration, rate, seekable }
  button.textContent = data.playing ? 'Pause' : 'Play';
});
```

A message sent before the lab's first `labkit:state` arrives is not seen, so
a host that plays on load waits for that first state.

`<Lab transport={false}>` leaves the lab's own controls off for a page that
draws its own. `<Lab messages={{ name: 'hero' }}>` names a lab on a page with
several: a message carrying `lab: 'hero'` reaches only it, and its state says
`lab: 'hero'`. `messages={{ origins: [...] }}` says which origins it takes
messages from and posts its state to, and `messages={false}` turns the channel off. The types are
`PresentationCommand` and `PresentationState`.

`<Lab still>`, or `?still` in the URL, presents the lab held still for a
poster: every clock paused where it opens — `still={1200}` or `?still=1200`
holds them 1200 ms in — with no play controls and nothing read from or written
to storage, so it shows the `seed` in anyone's browser. The lab's root gains
`lk-lab--still-ready` once that frame has been drawn, which is what a capture
waits for:

```ts
await page.goto('https://example.com/lab.html?still=1200');
await page.locator('.lk-lab--still-ready').waitFor();
await page.locator('.lk-lab').screenshot({ path: 'poster.png', omitBackground: true });
```

A clock that is not seekable is run forward to the time before the still is
ready, `step` ms a frame, when its declaration names a `step`; without one it
stays where it opens. Whatever an instrument animates off the clock or loads on
its own is the instrument's to settle.

`gestures` on `<Lab>` decides what the trials' cameras take — `{ drag, wheel:
'plain' | 'mod' | false, pinch, tap, home }`, over each instrument's own
`canvas.gestures` / `stage.gestures` / `orbit.gestures` — and whatever they
leave reaches the page: `<Lab present gestures={{ drag: false, wheel: false }}>`
is an embed the page scrolls past, keeping only the pinch. The keys mean the
same on every camera: `drag` pans a 2D one and turns an orbit, and `home` — a
double click back to where it opened — is on by default only for an orbit.

A widget's own state persists the same way through `usePersistedState(name,
initial)`, which is `useState` whose value survives a reload — kept per trial
inside one, and plain `useState` wherever no `<Lab>` or `<Persistence>` is
above it.

`f.schema` states the config once — values, types and controls — and the trial
renders the settings panel from it. `render` returns the instrument's own DOM;
returning `null` alongside `canvas` means the canvas layers are the whole
picture. Where the instrument can work out a good value for a lever, declare
the lever [auto](#auto) rather than adding an "Auto" checkbox beside it.

A value is addressed by its path: `bins` above sits at `config.bins` and is
written as `setConfig('bins', 40)`. `f.group` nests one —
`paper: f.group({ width: f.number(210) })` puts the value at
`config.paper.width` and addresses it as `'paper.width'`, in `setConfig`, in a
control override, and anywhere else a path is taken. `.section('Advanced')`
only puts a heading over sibling rows and
leaves their paths alone.

A group's card or a section's frame can be drawn in any `MotifFrame` motif from
`@weasel-js/ui`: `f.group({...}).motif(stereo())`, or
`.section('Look', { motif: stereo() })`. `<ControlPanel motif>` sets the motif for
every group and section that names none; unset, they keep the default card.

A stored config missing something its schema has since gained — a whole nested
group included — is filled from the instrument's defaults as it loads, so
growing a schema never strands a saved trial or a snapshot.

A trial with settings has a Copy settings as JSON button in its title bar, which copies its current
config, the way `setConfig` paths address it, to the clipboard. It copies the values the trial runs
with: an auto field at the value its resolver gives, an endless number as `"Infinity"` or
`"-Infinity"` (which a config reads back as the number), and a cleared one as `null`.

### Auto

A field can be **auto**: nobody is pinning it, and the instrument decides what
it should be. An auto row reads "auto" and keeps its control live, ghosted in
the secondary accent, at the value in effect: the one the instrument reported,
else its resolver's, else the field's default. Auto falls off as soon as anyone
touches it: drag the slider, type a number, pick an option, or toggle the box,
and the field pins at the new value, the same as `setConfig` on an auto path.
Shift-click the row's label, or click the pin dot beside it, to hand it back to
auto. So an instrument never asks for a "pin first" step: editing is pinning.

`AUTO` is a value, so it goes wherever a config value goes:

```ts
import { AUTO, f } from '@weasel-js/labkit';

const config = f.schema({
  width: f.number(432),
  gap: f.number(12).auto((c) => (c.width as number) / 24),
  cols: f.number(3).initial(AUTO),
  seed: f.number(1),
  scale: f.number(1).auto(),
});

setConfig('gap', AUTO);
addTrial('demo', { config: { gap: AUTO } });
```

A field can be auto only if it says so. `.auto()` opts it in, and an auto field
reads `undefined`. `.auto(fn)` also attaches a resolver: the instrument reads the
computed value rather than writing `?? compute()` itself, and the ghosted control
draws that number. A resolver reads the trial's own config: the values of a schema
the config is drawn over (`{ over }`) are not in it. `.initial(AUTO)` opts in and opens the field auto
instead of pinned at its default. A field that says none of these, like `seed`,
has no dot and no gesture: the default for a value the instrument cannot
receive as `undefined`, like a color going straight to a uniform.

**Make a lever auto wherever the instrument can work out a good value for
it**: a count from the data, a spacing from the size, a scale that fits the
view. Use `.auto(fn)` when the config is enough to compute it, `.auto()` when
only the instrument can, at run time, and `.initial(AUTO)` when the computed
value is the better place to start. Don't put a separate "Auto X" checkbox
beside the lever: the pin dot is that checkbox. Leave a lever pinned-only when
`undefined` must never reach the instrument.

An instrument that works an auto value out itself says what it came to with
`reportAuto`, and the row's control draws that number as it would a resolver's,
quoting it through the leaf's own display:

```ts
// In the instrument's component, handed `ctx.reportAuto`, once a build settles:
const auto = ctx.config.count === undefined;
useEffect(() => reportAuto('count', auto ? built.count : undefined), [reportAuto, auto, built.count]);
```

The instrument's own `config` still reads the path as `undefined`; the report is
for the panel. A report outranks the path's resolver, since it is what the
instrument actually used. It is never stored: a report for a pinned path is
ignored, pinning the path drops it, and going auto again shows no number until
the instrument reports afresh, which a report from an effect of the commit that
unpinned it counts as. So the effect above depends on whether the path is auto,
and reports again on unpinning even when the value has not changed. `reportAuto` is
a new function whenever a path goes auto or is pinned, so the effect above, listing
it, reports again in each auto stretch; a report from an earlier stretch's async
work is dropped. `reportAuto(path, undefined)` or `reportAuto(path, null)` withdraws
one. A `<ControlPanel>` drawn outside a trial takes the same values as its `reported`
map.

An auto row's readout is the bare word. A lever whose value is worth seeing at a
glance, like a count, adds `.quote()`, and its row then reads `auto · 12`
whenever a value is known, reported or resolved, through the leaf's own
display (`auto · 90°`). `.quote()` also lets the leaf be auto, as `.initial(AUTO)`
does:

```ts
count: f.number(8).range(1, 64).initial(AUTO).quote(),
```

Nothing stores the sentinel. It is normalized at every boundary into the
trial's set of unpinned paths, and the pinned value stays in the config
underneath, so un-pinning loses nothing and Reset returns the trial to the auto
fields it opened on.

## Capabilities

A capability is a field on the instrument. Declaring it is what makes the trial
provide the corresponding chrome; they compose freely.

| Field | What the trial then provides |
| --- | --- |
| `canvas` | A stack of layered `<canvas>` elements with pan and zoom, redrawing only the layers that changed |
| `stage` | Pan and zoom over the instrument's own DOM, laid out at a fixed size |
| `canvas.rulers`, `stage.rulers` | A Guides menu switching rulers along the camera, the guides dragged off them, and snapping to them (`ctx.trial.snap`), all off at first. `<TrialSceneCanvas rulers>` offers the same |
| `orbit` | A 3D orbit camera — turn, pan, dolly, home — for a renderer the instrument brings |
| `layers` | A sidebar list that hides and reorders those layers |
| `annotations` | Drawing tools, an overlay on each region you name, a Marks panel, undo and export |
| `dragDrop` | A palette to drag items from, and a drop pipeline that hands you world coordinates |
| `undo` | On by default: undo and redo buttons, snapshotting state and settings together on `state.change` and `config.change`, and each guide edit on `guides.change`, or the events you name — or stepping a history of the instrument's own, handed over with `useTrialHistory`. `undo: false` turns it off |
| `job` | Starts async work, aborts it on unmount and on a key change, and renders progress and a cancel control |
| `clock` | Playback time on `ctx.trial.clock`, which a canvas layer marked `timed` redraws from. Outside a presentation the trial draws no play controls: put a `<TrialTransport>` in a chrome contribution, as `{ id: 'transport', region: 'status', render: () => <TrialTransport /> }` |
| `tools` | A tool palette and a tool slot on the trial |
| `chrome` | Anything else, as contributions keyed to a region |

## Annotations

An instrument names regions of itself that accept **marks** — freehand strokes,
lines, arrows, rectangles, ellipses and text drawn over its picture. labkit
supplies the tool palette, the overlay, the store, undo, persistence and export.

```tsx
const paneRef = createRef<HTMLDivElement>();

defineInstrument<State, Config>({
  // …
  annotations: {
    targets: () => [
      { id: 'pane', ref: paneRef, content: { width: 260, height: 180 }, positionDependsOn: ['angle'] },
    ],
    meaning: {
      statuses: [
        { id: 'open', label: 'Open', color: '#e5484d' },
        { id: 'fixed', label: 'Fixed', color: '#30a46c' },
      ],
    },
  },
});
```

A mark's position is stored as fractions of its target's `content` box, so it
stays on the same feature when the picture is rendered at a different size.
`positionDependsOn` names the config keys that move the picture; labkit
snapshots their values beside each mark, and a mark whose values have since
changed draws dashed and reports `isStale`. A picture that also moves with the
instrument's state hands those values over as `positionValues: { box: state.box }`,
and they are kept and compared the same way. `meaning.statuses` is the optional
vocabulary a mark can be labeled with — a status carries its own color, which
the mark on the canvas follows.

`targets` is declared once per instrument and called for each trial, on every
render of it, with the asking trial as its third argument: `targets(state, config, trial)`. A
module-level ref like the one above is one ref shared by every trial of the
instrument, which only shows once a second trial is open. An instrument that can
be open twice makes a ref per trial with `perTrial`, and both `render` and
`targets` ask it for theirs:

```tsx
const paneFor = perTrial(() => createRef<HTMLDivElement>());
// render: (ctx) => <div ref={paneFor(ctx.trial)}>…</div>
// targets: (_state, _config, trial) => [{ id: 'pane', ref: paneFor(trial), content }]
```

`perTrial` goes by `trial.mount`, which stands for one mounting of the trial.
`trial.id` is the stored trial's, and the id `useTileId` scopes a surface tile
under; two labs open on one stored lab share it. `trial.view` is that trial's
camera.

Marks live in the trial's record and survive a reload. An instrument that would
rather keep them in a format it already owns declares `annotations.storage` with
a `load`/`save` pair, and labkit never writes its own slot.

`useAnnotations()` reaches the store from the instrument's `render` or from a
chrome contribution, and re-renders its caller as marks change:

```tsx
const marks = useAnnotations();
const stale = marks.query({ target: 'pane' }).filter((m) => marks.isStale(m, config));
```

`selection()` answers which marks the user has picked on the overlay, as
annotation ids, and `setSelection()` replaces them — the same selection
weasel's own click, marquee and handles drive, merged across every target.
A panel that opens a card for the clicked mark subscribes and re-reads it.

It also carries `get`, `hitTest`, `within`, `add`, `update`, `setMeta`,
`remove`, `undo`/`redo` and `capture`.

An instrument that declares `canvas` takes marks on it with no element, camera or
base of its own: `canvas` is the part of its world marks are placed in and an
export shows, and `ground` the color an export lays under the layers.

```tsx
targets: () => [{ id: 'picture', canvas: { x: 0, y: 0, width: 460, height: 340 }, ground: '#161b22' }]
```

**Export.** A target declaring `base()` hands over the picture underneath its
marks — SVG markup, an image `src` or a canvas — and
`capture(target, { format, scale })` returns a Blob with the marks drawn on top,
as PNG or, from an SVG base, as vector SVG. Declaring `annotations` earns an
Export button in the toolbar; `onCapture` fires after every export, labkit's own
chrome included.

The pieces are exported for a host that wants to assemble them itself:
`createMarkStore`, `<AnnotationOverlay>`, `<AnnotationTargets>`,
`<MarkList>`, `<ExportMenu>`, `ANNOTATION_TOOLS` and `capturePlan`.

## A weasel scene in a trial

An instrument whose subject is an editable scene — tools, selection, undo,
modes — renders a `<TrialSceneCanvas>` and declares no `canvas` or `stage`. The
trial then runs no camera of its own, so every pointer, wheel and key gesture
over the canvas is the scene's, its pan and zoom included.

```tsx
import { createScene } from '@weasel-js/core';
import * as presets from '@weasel-js/editing/presets';
import { gridSnapSource } from '@weasel-js/guides';
import { useMemo } from 'react';
import { icon } from './icons.gen'; // the app's icon(): see @weasel-js/icons
import {
  type ConfigOf, defineInstrument, f, type RenderContext, type SceneTrialState,
  TrialSceneCanvas, useTrialScene,
} from '@weasel-js/labkit';

const config = f.schema({ snap: f.boolean(true).label('Snap to grid') });

function Body({ ctx }: { ctx: RenderContext<SceneTrialState, ConfigOf<typeof config>> }) {
  const scene = useTrialScene(ctx, () => createScene({ systemLayers: [{ id: 'default' }] }));
  const snap = useMemo(() => ({ sources: ctx.config.snap ? [gridSnapSource({ spacing: 20 })] : [] }), [ctx.config.snap]);
  return (
    <TrialSceneCanvas features={[presets.draw]} defaultTools={['select', 'rect']}
      scene={scene} trial={ctx.trial} snap={snap} />
  );
}

defineInstrument<SceneTrialState, ConfigOf<typeof config>>({
  name: 'Scene',
  config,
  initialState: () => ({ scene: null }),
  tools: { tools: [{ id: 'select', label: 'Select', icon: icon('editing:select') }, { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') }] },
  render: (ctx) => <Body ctx={ctx} />,
});
```

- **The scene.** `useTrialScene` builds it once per trial, writes every edit
  its history records into `state.scene`, and loads whatever arrives there from
  outside — Reset, Clone, a snapshot, a reload — into the same `Scene`. `create`
  is what a fresh or reset trial opens on.
- **Undo.** The trial has the buttons by default; `<TrialSceneCanvas>` hands the
  trial the scene's history, so the buttons and Mod+Z step `scene.undo()` and
  `scene.redo()`, and the trial stops snapshotting `state`. A settings change
  goes onto the scene's history, so one undo order covers both. Any history of
  an instrument's own goes the same way: `useTrialHistory({ canUndo, canRedo,
  undo, redo, subscribe, record })`, where `record` takes the trial's settings
  entries.
- **Settings that write the scene.** Where a setting drives the scene's data —
  a style panel writing onto the selected strokes — write it from
  `useTrialConfigChange((config, prev) => …)`. It runs inside the settings
  write, so what it writes to the scene joins that write's undo entry: one
  Undo takes back the panel and the strokes, and a slider's drag is one step.
  A history of your own gets the same by implementing
  `TrialHistorySource.batch`.
- **Settings that show the scene.** The other way round — a panel following the
  selected stroke, or a group's center that a drag on the canvas moves — write
  it with `ctx.showConfig(path, value)` from a scene subscriber. It records no
  undo step and runs no handler, so a canvas drag is the one entry the scene
  records, and undoing it puts the scene back, which the subscriber shows again.
- **Tools.** A `tools` capability whose ids are the canvas's tool ids makes the
  trial's palette the canvas's tool slot, in both directions: a pick there
  activates the tool, and the canvas's own hotkeys move the palette.
  `ctx.trial.setActiveTool(id)` switches tool from anywhere else.
- **Config.** `ctx.config` is current on every render, so props built from it —
  `selectTool`, `toolOptions`, `layers`, a mode registry — reach the canvas
  live. A tool of your own reads it through thunked binding params, as
  core's `usePolygonTool` does, so a change mid-gesture reaches it too.
- **Modes.** Pass `modes={registry}` as to any `<SceneCanvas>`, holding the
  registry in state so each trial has its own; `registry.setMode(id)` switches.

The trial mounts the kit's providers isolated from its neighbors, so each
trial's canvas keeps its own selection and tool, and needs no
`<WeaselProvider>`.

In a development build every canvas in the lab registers with the devtools
hook, so the devtools panel and the browser extension list it under its
trial's title (`ShellDevtools`, from `@weasel-js/devtools/mount`; production
bundles never load the hook). `<Lab devtools={false}>` turns that off, and
`true` keeps it in production; an app that provides `devtoolsOff` above its labs
turns it off for all of them.

## Chrome

A trial's chrome has six named regions — `titlebar`, `toolbar`, `palette`,
`sidebar`, `viewport`, `status`. A `TrialContribution` names one and supplies
data the region lays out, or a `render` function that draws its own content in
place of the region's button, section or readout. `group`, `start` and `end`
still place a rendered contribution, so sharing a group with an `end` member
moves it to the far end too; only the lab's `overlay` region lays nothing out.
The `palette` region is a rail of tools and commands: a `ToolItem` writes the
tool slot when pressed and reads as current while the slot names it, and a
`CommandItem` carries an `onActivate`, runs once per press, and never latches:

```tsx
<Lab
  chrome={[{ id: 'seed', region: 'status', item: { text: `seed ${seed}` } }]}
  suppress={['fps']}
  // …
/>
```

Contributions passed to `<Lab>` apply to every trial; an instrument's own
`chrome` field applies to its trials only. `suppress` drops a built-in by id and
throws on an id that is not there. A suppressed button takes its shortcut with
it: with `snapshot` gone, Mod+S is the browser's again. `hide` drops the button
and keeps its shortcut: `hide={['undo', 'redo']}` takes away each trial's undo
buttons while Mod+Z still steps the trial.

A trial whose instrument draws no `canvas` or `stage` gets a color-mode switch
(contribution id `mode`) after Undo and Redo. Its content is drawn in that mode
while the lab's chrome keeps the lab's, so one trial can sit in Dark beside a
clone in Light; Auto follows the lab. The trial keeps its mode through Clone and
Reset, and switching it never remounts the instrument.

Every `<Lab>` mounts a loupe over its body, and while it does, each trial's
toolbar carries a Loupe toggle (contribution id `loupe`), an Eyedropper toggle
(`eyedropper`) and the picked color (`picked-color`). The Loupe toggle opens a
lens that follows the pointer; Alt+L then L, or F2 held, opens one too. A lens
shows a live copy of the trial's DOM unless the trial declares otherwise: a
`<CanvasStack>` declares itself, and `<LensRegion>` from
`@weasel-js/labkit/loupe` declares DOM content drawn again, a bare core scene, or
a canvas labkit did not create (`src/loupe/AGENTS.md`). `loupe={LOUPE_LITE}`
(from `@weasel-js/labkit/loupe/lite`) mounts one hover lens instead, and
`loupe={false}` mounts none; a lab that mounts its own `<LensOverlay>` passes
`loupe={false}`.

`sidebar="float"` takes each trial's sidebar sections out of the pane beside its
body and puts them in a panel over the body, opened and closed from a Trial
settings toggle in the title bar (contribution id `panel`). Escape or a press
outside closes it, and the body keeps the trial's whole box. For a lab of many
small trials:

```tsx
<Lab sidebar="float" hide={['undo', 'redo']} instruments={instruments} opening={['panel']} />
```

`header={false}` drops the lab's own header bar — title, add-trial, zoom, and
theme switcher — the menu bar, and the zoom keys with them, for a lab embedded in
a page that frames it.

A lab also draws a menu bar above its header: Lab (add a trial, the header's
items), then the menus you declare with `menus`, then View (zoom, color mode).
It adds to the header and takes nothing from it. A row names a command by id, and
any child of `<Lab>` registers one with `useCommand` (`header={false}` unmounts `<Lab>`'s children, and their commands with them):

```tsx
const menus = {
  schema: pref.group('', {
    tools: pref.group('Tools', { reseed: pref.action('app.reseed') }, { as: 'menu' }),
  }),
};

function Reseed() {
  useCommand('app.reseed', 'Reseed', () => setSeed(Math.random()), {
    keys: { kind: 'key', key: 'r', mods: { mod: true, shift: true } },
  });
  return null;
}

<Lab menus={menus}>
  <Reseed />
</Lab>;
```

A menu keyed `lab` or `view` adds its rows to that built-in menu. `menus` also
takes `values` and `onChange` for boolean and enum rows. `menuBar={false}` drops
the bar; presenting hides it too. The header's own items are commands as well,
`lab.item.<id>`, and an item's `keys` binds one wherever focus is in the lab, so
a key typed in a text field still types. `contextMenus` takes `MenuDef`s that a
right-click, Shift+F10 or the ContextMenu key opens over a trial's camera; a lab
that declares none keeps the browser's own menu.

A sidebar section can be torn out of the trial into the workspace — as a tile
beside the trials, or as a floating panel — with the trial still rendering into
it. `SidebarSection.undockable` and `undockAs` control the offer;
`undockPanel` / `dockPanel` move one.

## Theming

labkit ships one theme, `interstellar` — a cosmic dark over weasel's own light
mode — as a value, not a stylesheet. `<Lab>` and `<LabShell>` apply it for you;
`mode` is `"auto"` (follow the OS), `"light"` or `"dark"`. Only `styles.css`
needs importing, and the token values arrive through the provider:

```tsx
import { interstellarTheme } from '@weasel-js/labkit';
import { ThemeProvider } from '@weasel-js/theme/react';

<ThemeProvider theme={interstellarTheme} selection={{ mode: 'dark' }}>…</ThemeProvider>
```

Style your own surfaces against the `--wzl-*` tokens so they follow the mode the
lab is in. Class names are `lk-*` and are not public API — every component takes
a `className`.

## A lab with no trials

A page that is one editor rather than a grid of trials is still a `<Lab>`: leave
out `instruments`, and its `children` become the body, beside the lab's header,
menus, mode switch, pages switcher, and `labChrome`. A history the body hands over
with `useTrialHistory` gets the lab's Undo and Redo and their keys;
`trialHistoryOf` makes one of a weasel `History`.

```tsx
import { Lab, trialHistoryOf, useTrialHistory } from '@weasel-js/labkit';

function Editor({ history }: { history: History }) {
  useTrialHistory(useMemo(() => trialHistoryOf(history), [history]));
  return <MyEditor history={history} />;
}

<Lab title="Palette" pages={PAGES} path={PALETTE.href}>
  <Editor history={history} />
</Lab>;
```

## Without the runtime

The presentational pieces work on their own. `<LabShell>` is a titled page
frame; `<Workspace>` is a tile grid that can be resized and reordered and takes
any children:

```tsx
import { LabShell, Workspace } from '@weasel-js/labkit';

<LabShell title="My Lab" header={<button>+ Add</button>}>
  <Workspace ids={['a', 'b']} resizable>
    <MyPane id="a" />
    <MyPane id="b" />
  </Workspace>
</LabShell>;
```

With `reorderable`, a tile is dragged by its `<TileGrip>`: wrap the tile's
header in one, and commit the order `onReorder` reports. A `<Trial>`'s title
bar is a grip already.

```tsx
import { TileGrip } from '@weasel-js/labkit';

function MyPane({ id }: { id: string }) {
  return (
    <section>
      <TileGrip className="my-pane__bar">{id}</TileGrip>
      …
    </section>
  );
}
```

Every tile has an expand button in its corner that shows it large over the
page; Escape, a click in the margin, or the close button puts it back. The tile
is lifted into the browser's top layer rather than remounted, so a WebGL
context inside it keeps running and only sees its box grow. A double-click
opens it too where you ask for that — `expandOnDoubleClick={(id) => id ===
'output'}` for an image tile. Turn the lightbox off with `lightbox={false}`, or
per tile with `lightbox={(id) => …}`; the same behavior is available outside a
workspace as `<Lightbox>`. In a `<Lab>` every trial has the toggle in its title
bar, and its shared-surface pixels — annotation marks, a 3D view — come along.

`<PersistedFloatingPanel>` and the `@weasel-js/ui` property rows re-exported
from the root are all usable this way, as is anything imported from
`@weasel-js/ui` itself (`<Bar>`, `<ScaleBar>`, `<FpsMeter>`, `<Legend>`,
`<FloatingPanel>`, `<ZoomControl>`). `<Trial>` is not: it
reads the lab store and only mounts inside a `<Lab>`.

## Driving your own renderer

### Cameras

`canvas`, `stage` and `orbit` each give the trial a camera, and a trial has at
most one: `canvas` wins over `stage`, and `orbit` beside either throws. The
camera lives in the trial's `view`, so it persists, Clone copies it and Reset
returns it to `initialView`; the lab's zoom controls drive whichever one has
the focus. `zoom` in a render context is that camera's magnification — a 2D
view's zoom, or an orbit's opening distance over its distance now.

An orbit's view is kernel3d's `Camera3d` — `{ target, yaw, pitch, distance,
fov, near, far }`, plain numbers in radians and scene units. Whatever draws
the scene reads it with `useOrbitView()`, and projects it with kernel3d's
`cameraViewProjection`; chrome reads it with `useTrialOrbit()`. A scene
whose up is not +y declares it as `orbit: { up }`, the same axis as its
`World3d.up`, and passes it to `cameraViewProjection` too.
An instrument that draws 3D — through `useOrbitView()`, or a three.js
renderer in its DOM — without declaring `orbit` has a camera labkit cannot
move, and in development it warns and marks the trial's title bar. Declare
`orbit: { fixed: true }` for a camera that holds still, or `orbit: false` when
the instrument keeps a camera of its own:

```tsx
orbit: {
  initialView: { distance: 14, pitch: 0.45 },
  limits: { minDistance: 2, maxDistance: 80 },
},
```

A drag turns it, Shift+drag pans its target, the wheel and a pinch dolly
about the point under the pointer — as a 2D camera zooms about it — and a
double click goes home. When the instrument draws in a pane rather than its
whole body, it hands that pane to `useOrbitView().viewportRef`: gestures land
there, and the dolly anchors there. An instrument running a dispatcher of its
own over the pane — tools that select or draw in 3D — keeps the press for them
with `gestures: { drag: false, home: false, pinch: 'trackpad' }` and moves the
trial's camera from its own tools; `examples/3d-lab` does both. The overview
and the linked cursor are 2D, and stay out of an orbit trial. The lab's lens
shows one as a copy of its DOM, where a WebGL canvas made without
`preserveDrawingBuffer` is blank unless the trial wraps it in a
`<LensRegion source>`.

The renderer is the instrument's: `CanvasStack` draws 2D layers, and for three.js
or raw WebGL you take rects and dirtiness from labkit and keep the GL yourself:

```tsx
import { toDeviceRect, useSurfaceTile, useTiledSurface } from '@weasel-js/labkit/surface';
```

A trial's `view` is persisted, restored on Reset and handed to the instrument;
labkit reads into it only through the camera the instrument declares.
See `src/surface/AGENTS.md`
for the contract and the traps.

## Subpath exports

The root barrel carries the common surface; a subpath reaches one slice
directly. Several expose more than the root does, `/state` most of all.

| Subpath | |
| --- | --- |
| `@weasel-js/labkit` | Everything but `/loupe`, `/loupe/lite`, `/overview`, `/dragdrop`, `/weasel-canvas`, and `/vite` |
| `/styles.css` | The one stylesheet |
| `/primitives` | PersistedFloatingPanel, Split, JobProgress |
| `/chrome` | Regions, contribution types, built-in contributions |
| `/controls` | `<ControlPanel>`, `<ControlMatrix>`, `inDialog`, and `createLabConfigSource` |
| `/config` | The config schema builder (`f`) and its node types, `AUTO`, and the default-filling helpers |
| `/theme` | `interstellarTheme` alone, for an app that themes its chrome as labkit does without loading the rest |
| `/canvas` | `<CanvasStack>`, `<Stage>`, `<Orbit>`, `<CameraInput>`, coordinate helpers |
| `/layers` | `<LayerList>` from `@weasel-js/ui`, and the layers capability types |
| `/loupe` | `<LensRegion>`, which says what a lens over part of an instrument's content shows (a `<CanvasStack>` declares itself). `LOUPE_FULL`, the lens overlay every `<Lab>` mounts unless told `loupe={false}` or another `LoupePreset` (Alt+L then L, F2, or the trial's Loupe toggle). Not in the root barrel |
| `/loupe/lite` | `<LiteLoupe>`, one hover lens over a host with no lens scene or lens actions, and `LOUPE_LITE`, the preset mounting it over a lab. Loads neither `/loupe` nor `@weasel-js/core`'s barrel. Not in the root barrel |
| `/link` | `packLink`, `unpackLink`, `hashLink`, `useHashLink`: state kept in the page's URL hash |
| `/overview` | `<TrialOverview>`, a floating panel showing a trial's whole content. Not in the root barrel |
| `/surface` | Tiled surface hooks for your own renderer |
| `/job` | `useJob` and the job capability types |
| `/state` | The lab store, storage adapters (re-exported from `@weasel-js/storage`), `useTrialState`, serialization helpers |
| `/undo` | The `undo` capability's type |
| `/dragdrop` | `<Palette>`, `<DragGhost>`, `useDragDrop`. Not in the root barrel |
| `/weasel-canvas` | Scene-view and minimap passthroughs from `@weasel-js/core` and `@weasel-js/minimap`. Not in the root barrel |
| `/vite` | Vite plugins: `labRoutes()` serves each page at its URL without `.html`, and `labStale()` keeps a lab running through an edit that would reload it. Node only, and needs `vite` installed |

## Development

labkit is a workspace package in the [weasel](https://github.com/orochi235/weasel)
monorepo. From the repo root, `npm install` once, then from `packages/labkit`:

```bash
npm run dev            # Vite dev server on examples/minimal
npm run dev:annotate   # …on examples/annotate-lab (and dev:drag, dev:weasel, dev:schema)
npm test               # Vitest
npm run lint           # Biome, plus the class-prefix and design-token checks
npm run build          # dist/ for publish
```

The forge workshop runs at the repo root: `npm run dev:forge` from there covers
every package's stories, labkit's included.

## Documentation

- [Docs site](https://orochi235.github.io/weasel/#pkg/labkit)
- [Recipes](https://orochi235.github.io/weasel/#pkg/labkit/guides/recipes) — composition patterns
- [Agent guide](https://orochi235.github.io/weasel/#pkg/labkit/guides/agents) — a map of the source
- [Component workshop](https://orochi235.github.io/weasel/docs/ui/forge/)
- [Design spec](https://github.com/orochi235/weasel/blob/main/packages/labkit/docs/superpowers/specs/2026-04-26-labkit-design.md)
