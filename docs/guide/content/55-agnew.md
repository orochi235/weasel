# 55. agnew: a lab for making art

segmento's lab is a bench for an algorithm that ships elsewhere. agnew's lab is the product. It is deployed as the
project's site, people use it to make things, and a finished piece is whatever its one trial holds.

agnew makes spirograph-style line art in 3D. A curve is a stack of plain-data blocks: sources such as rotating arms,
pendulums, and torus windings, and modifiers that wrap, decay, or turn what came before. It is drawn with three.js as
glowing lines, lit tubes, ink, or ribbons. The chapter reads it for how a lab carries finished work: one trial with no
settings, a 3D picture the engine does not draw, pieces kept in links and files, and a loupe over the art.

The chapter reads agnew at 56e0dba (2026-12-25), a repository of its own that installs weasel 2.1.0 from npm. Nothing
here is quoted: modules and functions are named in prose, and each claim is from the source unless it says the app's
README.

The repository is two npm workspaces. `agnew` (`packages/agnew`) is the curve model and its `agnew/three` renderer,
which take nothing from weasel but the types a block's params are described with. `@agnew/lab` (`apps/lab`) is built
only on the library's public API, and is what this chapter reads. Its parts, and the chapters that taught what each is
built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| The lab | `App.tsx` | `<Lab>` with one instrument, presenting on `?bare` or `?present` | [33](33-instruments-and-trials.md), [34](34-labs-pages-annotations-presenting.md) |
| The instrument | `instrument.tsx` | `defineInstrument` with `clock`, `undo`, `orbit: false`, and four sidebar contributions | [33](33-instruments-and-trials.md), [34](34-labs-pages-annotations-presenting.md) |
| Undo | `session.ts` | `undo.snapshotOn` naming an event of the app's own, sent through the render context's `emit` | [7](07-history-and-undo.md), [33](33-instruments-and-trials.md) |
| The panels | `panels/`, `viewSchema.ts`, `MotionFields.tsx` | `f` schemas drawn by `ControlPanel`, writing into trial state | [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md) |
| The block stack | `StackEditor.tsx`, `schema.ts` | ui's `EffectList`, with a `ControlPanel` per card built from the library's params | [30](30-the-ui-kit.md) |
| The picture | `Picture.tsx`, `flyKeys.ts` | `agnew/three`'s view, played on the trial clock, with `TrialTransport` and `usePresentation` | [34](34-labs-pages-annotations-presenting.md), [41](41-time-and-the-animator.md), [45](45-3d.md) |
| Links | `link.ts`, `state.ts` | `useHashLink` from `@weasel-js/labkit/link` | [Reference](reference/13-app-frames/02-labs.md) |
| Presets and files | `saved.ts`, `files.ts`, `panels/PresetPanel.tsx` | Nothing of the engine's: `localStorage`, and a JSON file of the app's own | [11](11-saving-and-loading.md) |
| Export | `panels/ExportPanel.tsx` | The library's `exportPNG` and `record` | [40](40-export-and-rendering-off-screen.md) |
| The loupe | `ArtLoupe.tsx` | The lab's own loupe, over a WebGL canvas declared to it | [34](34-labs-pages-annotations-presenting.md) |
| Icons | `main.tsx`, `vite.config.ts` | `IconRegistryProvider` and the `weaselIcons` build plugin in `app` mode | [31](31-themes-icons-and-cursors.md) |

[Outside it](reference/16-apps/02-outside-it.md#agnews-lab) says more of the lab's manifest and what it imports.

What it leaves out says as much. The lab has no scene, no `<SceneCanvas>`, no dispatcher, and no `kernel3d`. It
declares no `canvas` or `stage` capability, and passes no `storageKey`, so labkit keeps nothing between visits. The
trial is a frame for the sidebar, the clock, undo, and presenting; the picture is the library's.

## A lab as the finished product

**One trial, with nothing to manage.** `App` mounts `<Lab>` with the one instrument, `mode="dark"`,
`addTrial={false}`, and `zoom={false}`, and its `suppress` drops the title bar's `clone`, `close`, `reset`, and
`snapshot` ([Chapter 34](34-labs-pages-annotations-presenting.md#chrome)). A comment gives the reason: with one trial,
the actions for managing many have nothing to act on, and the URL hash, not labkit, holds a state worth going back to.
That is also why there is no `storageKey`. Nothing labkit owns survives a reload, not even the undo history
([Chapter 33](33-instruments-and-trials.md#persistence)), and nothing needs to.

**The site and the embed are one page.** `?bare` or `?present` in the address opens the lab presenting, and the Preset
section's Present button calls `usePresentation().enter`, with Escape to leave. Presented, `Picture` drops its
overlay, play controls, and loupe, and keeps its canvas. Presenting is CSS over one tree, so nothing remounts and the
WebGL context survives the switch ([Chapter 34](34-labs-pages-annotations-presenting.md#presenting)).
`transport={false}` keeps labkit's own play controls off a presented trial, so an embed plays its loop with nothing
over it.

[Chapter 51](51-composer-and-player.md) split a player from its composer so the player ships small. agnew's embed does
not try to: it is the whole lab, presenting. A page that wants only the art takes the library, whose
`createAgnewView(canvas, …)` shows a design with none of the lab.

**Settings without a config.** A config schema is fixed when the instrument is declared, and agnew's controls are not:
a design holds any number of blocks of any kind, and each block brings its own params. So the instrument declares an
empty config, the trial draws no settings panel, and every value is trial state, a `LabState` of
`{ preset, design, view }`. The controls are four `chrome` contributions in the `sidebar` region, which can follow the
stack as it changes:

| Section | What it edits | Its schemas |
|---|---|---|
| Preset | Which preset the state came from; Save preset, Save file, Load file, Fit view, Replay, Copy link, and Present | One enum leaf over the built-in and saved presets, rebuilt as that list changes |
| Look | `view`: the style and its colors, the lines, the camera's angle, and a framing shape | `viewSchema`, with `showIf` on the style and the shape |
| Curve | `design`: turns, loop, pen passes, samples, the morph, and the block stack | `curveSchema`, the morph's weight, one per block kind, and one per motion |
| Export | Nothing in state: PNGs at 1×, 2×, and 4×, and a WebM of a chosen length | None: buttons and a number field |

Each draws `ControlPanel`s over schemas made with `f` and `resolveConfigSchema`, and the app hands each panel its
`config`, `setConfig`, and `auto`. `config` reads out of the state, `setConfig` writes back into it, and `auto` is the
set of keys the state holds as auto. That is `ControlPanel` used on its own, the lab row of
[Chapter 21](21-one-schema-every-surface.md)'s table, with the app rather than the trial owning the values.

**Two kinds of auto.** The library has an `AUTO` of its own, the string `'auto'`, for a value worked out when the
design is evaluated, such as its `samples` or the view's line width. labkit's auto
([Chapter 33](33-instruments-and-trials.md#config)) is another value, so the panels translate at the boundary: a
write that `isAuto` recognizes stores the library's `AUTO`, and the keys holding it go into the panel's `auto`. An
auto row also needs a number under it, since an edit pins it at that number. The Look panel supplies the number in
use, from the view's `resolved()`, which stands in for Chapter 33's `reportAuto` in a trial with no config to
report into. The block cards supply the param's default.

**One write, several fields.** Picking a framing shape other than Free also sets its ratio, switches the fit to
tight, turns auto-rotate off, and puts the camera angle on auto; picking a style applies its `STYLE_DEFAULTS`.
`showIf` can hide a row but not write one, so these rules live in the Look panel's `setView`, and each lands as one
`setState`.

**Undo on an event of the app's own.** Keeping everything in state has a price at undo, the one segmento met. Every
write agnew makes is a `setState`, which labkit records one by one by default, so a slider's drag would be a step
per move. segmento wrote a history of its own; agnew changes what labkit's history listens for. labkit records an
undo entry when an event in `snapshotOn` fires, holding the trial as it stood before the change
([Chapter 33](33-instruments-and-trials.md#undo)). The instrument sets
`undo: { snapshotOn: [EDIT], maxDepth: 100 }` instead, with `EDIT` the app's `'agnew.edit'`. Its `render(ctx)`
hands `ctx.emit` to `bindEdits`, and `useAgnew()`, the hook every panel and the picture write through, emits `EDIT`
ahead of a write only when the trial's last write is more than 500 ms old. That entry holds the state from before
the burst, and the writes that follow within half a second of each other add none.

The rule is time alone, coarser than labkit's coalescing by path or
[Chapter 7](07-history-and-undo.md#one-step-for-a-burst)'s time window, which merges only writes with the same
keys: two controls worked in quick succession are one step. In return it needs nothing from the panels, none of
which knows where a gesture starts or ends.

## 3D line art in a trial

**The engine does not draw it.** A design evaluates to one polyline of up to 150,000 points, which `agnew/three` draws
in one of its four styles. The app's README says neon and ink lines are evaluated on the GPU, from a GLSL copy of
every block kind, so a moving curve only updates uniforms. There is no node to pick, select, or move; every
interaction with the picture is the camera's. [Chapter 45](45-3d.md)'s kernel puts 3D poses on scene nodes so the
dispatcher's picking, inserting, and snapping work in depth, and agnew has none of that work to give it.

**One view, made once.** `Picture` calls `createAgnewView(canvas, …)` once on mount, with the design, the view
settings, and a callback for the camera's angle, and disposes it on unmount. Effects carry each change across: a
new `design` goes to `setDesign`, a new `view` to `setSettings`, and a new fit mode calls `fit()`. The sidebar
sections reach the same view through `useAgnewView()`, a ref kept per trial id, for Fit view, Replay, the camera
buttons, and export.

**The trial's clock plays it.** The instrument declares `clock: { loop: true, rate: 1 }`
([Chapter 41](41-time-and-the-animator.md#a-clock)). `Picture` sets the clock's `duration` to the design's `loop`
in milliseconds and hands the clock to the view as `view.clock`. The library knows nothing of labkit. Its
`ViewClock` type asks only for `elapsed`, `rate`, and `seek`, which a trial clock has. Each frame the view reads
its time from `elapsed`, wrapped into the loop, and plays while `rate` is not 0, so the pen, every motion, and
auto-rotation stop together when the clock is paused. Outside a presentation the overlay holds a
`<TrialTransport keys>`.

**Motion is the library's, on blits.** Any number param can move over the loop, as a wave or as eased keys, and a
design can morph toward a second stack with a weight that moves too. The library's `animate` runs one blits mix with a
looping voice per motion: the kernel Chapter 41 found under weasel's animator, here used directly. Every motion runs
whole cycles per loop, so a recording of one loop repeats seamlessly.

**A camera of its own.** The instrument declares `orbit: false`, which says it draws 3D with its own camera and
silences the warning a 3D view in a trial with no orbit raises ([Chapter 45](45-3d.md#in-a-lab)). `agnew/three` runs
three.js's `OrbitControls`, and its angle is part of the view settings, `azimuth` and `elevation`, each a number or
auto. When a drag ends, one write puts the angle into state and stops the camera's own orbiting, so both undo as one
step and the angle travels with the piece in a link or a file. labkit's orbit would keep its camera in the trial's
view, which this lab does not store.

**Keys that are not bindings.** `useFlyKeys` flies the camera while W, A, S, D, R, or F is held, through
listeners on the window and a frame loop that runs while a key is down. It skips a key held with Mod, Ctrl, or Alt,
or typed into a field, and listens in the capture phase so the transport's R reads as taken rather than reversing
the clock. [Chapter 15](15-keys-scopes-and-keymaps.md) made keys bindings on a canvas's input scope; this lab has no
dispatcher, so its keys are listeners.

**The block stack is a ui list.** `StackEditor` draws the stack as ui's `EffectList`
([Lists, trees, grids, and the layer list](reference/11-app-chrome/01-the-ui-kit.md#lists-trees-grids-and-the-layer-list)):
a card per block, colored by its kind, with a switch for `enabled`, reordered by dragging. An open card's body is a
`ControlPanel` and the block's motions.

**Params as plain data.** The library decides what a block's params are, and must not carry a UI to say so. Each block
kind describes them as a `ParamShape`, a plain-data type from `@weasel-js/prefs-schema`: a number with a range, step,
suffix, and whether it may be auto, a boolean, or a choice. The library imports it as a type alone, so nothing of
weasel's reaches a page that shows only a curve. In the lab, labkit's `f.params` compiles each kind's shape to a config
schema ([Params](reference/12-settings/01-schemas.md#params)), and the card's panel draws that. A new block kind in the
library gets its controls with no change to the lab.

## Saving and reopening pieces

A piece is a `LabState`, and `snapshot(state)` is its saved form: the preset's name, the design with its block ids
taken out, since ids are local and remade on load, and the view settings. The lab keeps that form in three places:

```mermaid
flowchart LR
  panels["Panels and the picture<br/>setState through useAgnew"] --> state["Trial state<br/>LabState"]
  state -- "250 ms after a change" --> hash["URL hash"]
  hash -- "initialState, as the trial opens" --> state
  state -- "Save preset" --> saved["localStorage<br/>agnew.presets"]
  saved -- "picked from Preset" --> state
  state -- "Save file" --> file[".agnew.json"]
  file -- "Load file" --> state
  state --> view["agnew/three view"]
  view -- "Export" --> out["PNG and WebM"]
```

| Where | Holds | Written | Read |
|---|---|---|---|
| The URL hash | The snapshot as labkit's link: a version, and JSON in URL-safe base64 | By `useHashLink`, 250 ms after the last change to state | By `initialState`, as labkit creates the trial, and whenever the hash changes |
| Saved presets | A list of `{ name, state }` under the `localStorage` key `agnew.presets`, sorted by name | Save preset; a name already there is replaced | As the Preset section mounts; each joins the dropdown as "name (saved)", and the morph's list of targets |
| A file | `{ agnew: 1, name }` and the snapshot, named `agnew-<name>.agnew.json` | Save file | Load file |

**Every state is a link.** `useHashLink`, from `@weasel-js/labkit/link`, keeps the page's hash a link to the state,
and Copy link copies the address. The hash follows undo too, since an undo is a state change like any other, and its
writes add no browser history and no undo step. A link pasted into the address bar of an open lab arrives through the
same hook, and `Picture` applies it as it applies any edit, so one undo takes it back. A link opened with `?bare`
presents that piece.

The hook takes a `LinkSpec`: a `version`, a `codec` that packs the state, a `migrate` for older versions, and a
`clean` that checks what was read. agnew kept links in the hash before labkit had this, in a form of its own after
`#s=`. The `s=` was all that kept labkit from reading them, so `link.ts` strips it as the page loads and declares what
is left version 0, the same JSON. Links shared before the change still open.

**Reading what someone else wrote.** A link comes from a stranger, or from last year's agnew, and refusing it whole
would lose the piece. So all three places read through `restore(raw, dropped)`, which builds a state from untrusted
JSON and lists, one phrase each, what it left out. In the design, the library's `sanitizeDesign` drops a block of an
unknown kind, a param of the wrong type, and a motion on a param that cannot move, cuts blocks past a limit, and clamps
the design's own numbers to their ranges. The lab's `sanitizeView` does the same for the look. What was dropped
becomes one sentence in the Preset section: "Left out of this link, which this agnew can't read: …".

Some things are refused outright, with a sentence saying why: a design of a version this agnew does not know, a
link made by a newer agnew, and a file that is not JSON or holds no design. Where
[Chapter 11](11-saving-and-loading.md#versions)'s scene migrates old snapshots and runs node upgrades, agnew
repairs by dropping what it cannot read and saying so.

## A loupe for detail

The Look schema's default line width is 1.6 px, under bloom, so how a line looks is decided a pixel at a time, and the
lab needs a way to see pixels. Every `<Lab>` mounts a loupe, switched from the trial's toolbar
([Chapter 34](34-labs-pages-annotations-presenting.md#the-loupe-and-eyedropper)), but it cannot know about a canvas
labkit did not make. `ArtLoupe` tells it. It renders nothing: it makes a pixel source over the WebGL canvas with
`createPixelSource`, and declares the canvas to the lab's loupe with `useLensRegion`, the hook form of Chapter 34's
`<LensRegion>`.

A WebGL canvas made without `preserveDrawingBuffer` is cleared once the browser composites it, so a lens reading one
has to capture each frame as it is drawn ([Canvas sources](reference/11-app-chrome/08-the-loupe.md#canvas-sources)).
`agnew/three` creates its renderer with `preserveDrawingBuffer: true`, so the last frame stays readable, and
the lens reads the canvas directly, with no capture after each draw. The choice is the library's, made for every page
that mounts the view; the lab only points the lens at its canvas.

While the lab presents, `Picture` does not mount `ArtLoupe`, along with the rest of its overlay, so an embed is the art
and nothing else.
