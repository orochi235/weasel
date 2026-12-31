# 54. segmento: a lab for tuning an algorithm

The last two chapters read editors in weasel's own repository. The rest read apps outside it, which install weasel as
any app would, and the first of them has no canvas of weasel's at all.

segmento designs a segment display that can show a given set of glyphs from a font. It cuts the glyphs' outlines into
atoms, the smallest regions they divide a cell into, and merges atoms greedily into segments. Every merge is kept, so
the number of segments is a slider over that history. The project is two npm workspaces: `segmento`, the algorithm,
with no DOM, and `@segmento/lab`, a labkit lab for tuning it, which is what this chapter reads.

The algorithm has dozens of parameters, and the only way to know whether a value is right is to look at the glyphs it
gives. That is the job [Chapter 33](33-instruments-and-trials.md)'s lab is for, and the app takes the lab's frame for
nearly all of its interface. Where it stops taking, at undo and at files, is as instructive.

The chapter reads segmento at e6656a5 (2026-12-26), a repository of its own that installs weasel 2.1.0 from npm. So
nothing here is quoted: modules and functions are named in prose, and each claim is from the source unless it says the
app's README.

Its parts, and the chapters that taught what each is built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| The instrument and the lab | `main.tsx`, `snap/main.tsx` | `defineInstrument` and `<Lab>`, one instrument and one trial a page | [33](33-instruments-and-trials.md) |
| The levers | `config.ts`, `fitConfig.ts`, `snap/config.ts` | `f.schema` with sections, ranges, log scales, and an auto field | [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md), [33](33-instruments-and-trials.md) |
| The font control | `FontPicker.tsx` | A `LeafRenderer` given to `<Lab renderers>`, drawing ui's `Select` | [Reference](reference/13-app-frames/02-labs.md#config-and-the-control-panel) |
| Pages | `pages.ts`, `index.html`, `snap.html` | `<Lab pages>` | [34](34-labs-pages-annotations-presenting.md) |
| Readout and Preview | `sections.tsx` | Sidebar contributions under the instrument's `chrome` | [34](34-labs-pages-annotations-presenting.md) |
| Undo | `useLabHistory.ts` | `useTrialHistory` and a `TrialHistorySource` of the app's own | [7](07-history-and-undo.md), [33](33-instruments-and-trials.md) |
| View state | `Workspace.tsx`, `sections.tsx`, panels in `views/` | `usePersistedState` | [Reference](reference/13-app-frames/02-labs.md#persistence) |
| Saving a trial | `trialFile.ts`, `views/TrialButtons.tsx` | Nothing of the engine's: a JSON format of the app's own | [11](11-saving-and-loading.md) |
| Glyph outlines | `fonts.ts` | `@weasel-js/font`'s outline registry | [26](26-text.md) |
| The algorithm | `packages/segmento` | `@weasel-js/geom`: booleans, `pathFaceArrangement`, and the warp that bends a glyph | [24](24-paths.md), [25](25-nodes-that-follow-other-nodes.md) |

[Outside it](reference/16-apps/02-outside-it.md#segmentos-lab) says more of the lab's manifest and what it imports.

What it leaves out says as much. The lab has no scene and no `<SceneCanvas>`: the big cell and the edit views are
SVG, and the glyph grid and Preview paint 2D canvases themselves (`CellCanvas`). It asks for no `canvas` or `stage`
capability, and its views handle their own pointer events rather than binding gestures to actions on a dispatcher
([Chapter 13](13-bindings-and-the-dispatcher.md)). A segment display is computed, not arranged, so there are no nodes
for a scene to hold. The trial is a frame for settings, state, undo, and storage, and the picture is the app's.

## Levers

**One schema holds every parameter a person may turn.** `config.ts` declares the main page's levers with labkit's
`f`, under headings set by `.section()`. Each leaf is a prefs leaf ([Chapter 20](20-schemas-and-stores.md)), so the
trial's panel draws it with no control written for it: a number with both bounds is a slider, and most leaves carry
a `describe` sentence saying what the lever does, in its units. Count is a slider from 1 to 10,000 on
`.scale('log')`, with `.stops` at the counts people try, and Glyphs takes `.debounce(400)`, so typing a set waits
for a pause before it lands.

**What a change costs depends on the lever.** Cutting the glyphs into atoms and merging them is slow; picking another
count from the finished history is quick. A lab where every slider cost the same would be unusable at the slow end, so
the app splits the work where the costs split. `useDesign` places the glyphs on the main thread and sends the rest to
a worker, which builds the atoms and the merge history, keeps them, and answers each cut. Each lever enters that
pipeline at one point, and everything after it runs again:

```mermaid
flowchart LR
  font["Family, Weight, Italic,<br/>Glyphs, Align"] --> place["placeGlyphs<br/>main thread"]
  place --> build["build: runEdits, atomize,<br/>buildHistory<br/>a fresh worker"]
  merge["Segments and Outline levers,<br/>fit levers, the trial's state"] --> build
  build --> cut["cut: cutAt, then straighten<br/>the same worker"]
  count["Count, Straighten,<br/>Error budget"] --> cut
  cut --> draw["outline<br/>main thread"]
  shape["Gap, Corner"] --> draw
```

| Levers | A change reruns |
|---|---|
| Family, Weight, Italic, Glyphs, and Align (`align`, how glyphs sit in the cell) | Placing the glyphs (all but Align load outlines first), then a build |
| Min area, Compact, Stroke weight, Keep glyphs distinct, and Mirror symmetric | A build, in a new worker |
| Align (`alignReach`, how far Align may move a glyph), Weld, and Tie reach | A build, since the edits run again in it |
| The fit levers, Reflow through Feature terminal size | A build, since Fit edits run them |
| Count, Straighten, and Error budget | A cut of the history the worker kept |
| Max stroke error | Which count is suggested, and a cut while Count is auto |
| Gap and Corner | Each segment's drawn outline, on the main thread |
| Match tolerance and Likeness | Nothing until Suggest ties or Suggest blends asks the worker |

A build is out of date as soon as the next lever moves, so `useDesign` starts a fresh worker for every build and
terminates the last one. It passes over labkit's `job` capability, which also runs slow work off the render, because
`job` folds its results into the trial's state ([Chapter 33](33-instruments-and-trials.md)). segmento's results are
atoms, a merge history, and a display, rebuilt from the config and state whenever either changes, and it stores none
of them.

**The lab decides what a person sees.** The library takes each parameter in the form its math wants, and the lab
translates:

| Lever | In the panel | What the library takes |
|---|---|---|
| Keep glyphs distinct (`distinct`) | A checkbox | `collisionPenalty`, the cell's area when on and 0 when off |
| Stroke weight, Error budget, Falloff, Position | Percent | A fraction from 0 to 1 |
| The fit levers | Flat keys under Join, Grab, Match, and Features | `FitRules`, with `grab`, `match`, and `feature` nested, built by `fitRules(config)` |
| Their defaults | The schema's | The library's `FIT_RULES`, which `fitFields()` reads each default from |

So the library owns the fit levers' defaults, and the lab owns labels, ranges, and prose. `fitFields()` and
`fontFields(family)` are functions that return groups of leaves, spread into each page's schema, which is how two pages
declare the same levers once.

One lever needed a control of its own. A font family is a choice among fonts that may not be loaded yet, so
`<Lab renderers={{ family: familyControl }}>` replaces the text field at that path with a `LeafRenderer`. It draws
ui's `Select` over the fonts loaded, with entries to show the system's fonts and to load a font file.

**Two kinds of auto.** Align (`alignReach`) and Weld offer Auto as one option of an enum, and `useDesign` resolves it
with the library's `alignFor(glyphs)` and `weldFor(glyphs)`, which read nothing but the number of glyphs. Count uses
labkit's auto instead ([Chapter 33](33-instruments-and-trials.md)): `.quote()` lets it be unpinned and read out
`auto · N`, and while it is, the config reads `undefined` and `useDesign` takes the fewest segments whose worst glyph's
stroke error is within Max stroke error. That number comes from curves the worker computes, which no resolver handed
the config can see, so `Workspace` says what Count came to with `reportAuto('target', …)` from an effect, as Chapter
33's routing lab did for its stub.

The levers leave one thing out. The edits a person makes by hand, the glyphs they lock, the outline they freeze, and
the segments they pin are the trial's state, not its config. That split shapes the undo and the files below.

## Pages

The tools that reshape a glyph's outline by hand are one early stage of a long pipeline, and the lab gives that stage
a page of its own. Segmento runs every step: place, edit, cut into atoms, merge, cut at a count, straighten, and draw.
Snap takes the one stage out, and runs those tools on two glyphs, a mover and a reference, with nothing after them:

| | Segmento | Snap |
|---|---|---|
| Instrument | `segmento`, state `LabState` | `snap`, state `SnapState` (mover, reference, strokes) |
| Levers | `fontFields(DEFAULT_FAMILY)`, the segment and shape levers, and `fitFields()` | `fontFields(ABRIL)` and `fitFields()` |
| What it draws | The display, the glyph grid, the edits, and the error curve | The mover over the reference, with Before and After views |
| Chrome | Readout and Preview above Settings | Settings alone |

The stage is the same code on both pages. A Fit edit on the Segmento page opens `FitPane`, which draws the Snap page's
`SnapView` with the same tools, and both pages run a stroke through the library's `fitStroke`. A tool worked out on
Snap is therefore on both.

**Two documents, one list.** The pages are two HTML entries, `index.html` and `snap.html`, and each mounts a `<Lab>`
of its own with one instrument. `pages={LAB_PAGES}` makes the title in each header a menu that opens the other, as
[Chapter 34](34-labs-pages-annotations-presenting.md) taught. Each has a `storageKey` of its own, so they share levers
but not values: a Reflow tuned on Snap is not what the Segmento page reads. Both pass `addTrial={false}`,
`zoom={false}`, and `menuBar={false}`, so each page holds one trial.

**Sidebar sections that read the design.** Readout and Preview are contributions under the instrument's `chrome`, in
the `sidebar` region with `start: true`, so they sit above Settings ([Chapter 34](34-labs-pages-annotations-presenting.md)).
Each is an `item` whose body is a component rendered inside the trial, where `useTrialState()` would give it the
config and the state. What the Readout shows is neither: it is the design the worker built. So `usePublishDesign` puts
each trial's design in a module-level map keyed by `useTrialId()`, and the sections read it with
`useSyncExternalStore`.

## Undo and state outside the trial

**State holds what a person did, never what came of it.** The lab keeps state in several places, and only the first
two are the trial's:

| What | Where | Undone | In a trial file |
|---|---|---|---|
| Levers | The trial's config | Yes | Yes |
| Edits, locked glyphs, Freeze and Thaw strokes, pinned segments | The trial's state, `LabState` | Yes | Yes |
| How the lab is viewed: sort, shading, the glyph column's width, the open edit, Preview's text, saved glyph sets | `usePersistedState`, one record each, scoped to the trial | No | No |
| The undo stacks | `usePersistedState('history')` | No | No |
| Atoms, the merge history, the cut, and the fit score | The worker and React state, rebuilt from config and state | Follows the two above | No |
| Font files a person loaded | IndexedDB, database `segmento-fonts`, the 12 newest | No | Named, not held |

An edit is an `EditSpec`, such as a tie, a blend, or a move, naming its glyphs by their characters. A Freeze stroke is
the points the brush passed through, and a pin is the outline the segment had. `resolveEdits` turns characters into
indices for each build and leaves out a glyph the set lacks, so changing the glyph set keeps the edits. And since
every build runs them again at the current levers, moving a lever after making an edit changes what the edit did,
which is what a lab for tuning wants. The Snap page's `replay` does the same with a glyph's strokes, so moving Reflow
bends every stroke again.

**A history of the app's own.** labkit joins a slider's drag into one step when the slider is a lever, because a
settings write coalesces by its path. A write to a trial's state has no path, so each `setState` is one step, and an
edit's own number fields live in the state. Dragging one would have left a step per tick.

So both instruments declare `undo: { snapshotOn: [] }`, and the trial takes no snapshots. They call
`useHistory(ctx, read, gesture)`, which builds a `TrialHistorySource` and hands it over with `useTrialHistory`. From
then on the trial's Undo and Redo buttons and keys step it ([Chapter 33](33-instruments-and-trials.md)). It works by
diffing renders, not by recording writes:

- An entry is a snapshot of the config and the state together. After every render an effect compares the new pair
  with the last and names what changed: the config paths that differ, plus the keys a **state gesture** function
  returns for the state.
- A change whose name matches the last one's, within 600 ms, joins its step, so a slider's drag is one step; a state
  gesture that returns `null` is always a step of its own. At most 100 steps are kept.
- `undo` and `redo` write each setting that differs back through `setConfig` and the state through `setState`, and
  mark the render that follows as the restore, not a new step. `record` does nothing, since the diff has already seen
  any settings write.
- The stacks are kept with `usePersistedState`, so a reload can still undo what came before it.

The Segmento page's state gesture, `labGesture`, is what gives an edit's fields paths of their own:

| Change | Step |
|---|---|
| A glyph locked or unlocked; a stroke painted; a segment pinned or unpinned | Its own |
| An edit added, deleted, or reordered | Its own |
| An edit's source, box, glyph, or strokes | Its own: a tie's source picked, a box drawn, a fit's glyph picked or stroke made |
| Any other field of an edit, such as a move's offset or its members | Joins writes to the same field of the same edit, keyed `<edit id>.<field>` |

A drag on a view keeps its progress in the view's own React state and calls `setState` once, on release, so a box
drawn or a stroke painted is one write and one step, where Chapter 33's handles used `draftState`.

There is one case the history cannot undo. Count left on auto reads `undefined`, which `restore` skips, so undoing
back to a moment when Count was on auto leaves it pinned at its current value.

## Saving a trial to a file

labkit keeps a trial between visits, but in the lab's own storage, in one browser. None of its trial actions writes
a file that holds a trial's state. segmento's Save trial and Load trial… buttons, from
`useTrialFile(ctx, page, read)`, write and read one:

| Field | Holds |
|---|---|
| `segmento` | The page the file came from, a `value` from `PAGES` |
| `version` | `1` |
| `saved` | When, as an ISO date |
| `config` | The trial's config as `ctx.config` gives it |
| `state` | The trial's state |

Loading a file checks its page first and refuses one from the other page, or one that is not a trial, with a sentence
under the buttons saying why. It then writes each saved setting the current config has a key for, and the state through
the page's reader, `stateOf` or `snapStateOf`, which fills in what an older file lacks. The app's README says a load
lands as one undo step.

What the file leaves out follows from the table above. It holds no undo history and no view state. It names its font
and does not hold it, so a font loaded from a file has to be loaded again first. And an auto Count is `undefined` in
the config, so it is left out of the JSON, and loading leaves Count as it was.

The format is the app's because a lab has no document for the engine to serialize.
[Chapter 11](11-saving-and-loading.md)'s files are a scene's, with its history and document values; a trial is a
config and a plain state, and the frame around it is the lab's. Its two checks belong to this lab's shape: the
page, because two pages keep states of different shapes, and the reader, because the state has changed shape since
files were first saved.
