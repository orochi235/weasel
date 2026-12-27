# Format coverage: a reader or writer says what it drops

For whoever changes a file format's reader or writer, or adds a field to a model one of them reads.
Answers: how a codec declares what it can carry, what makes that declaration complete and true, and
which parts are shared between `diagram-formats`, `svg`, `lottie`, `p-touch` and `pdf`.

Status: approved, its questions ruled (Mike, 2026-12-15). All seven stages are landed. Claims about the tree come from reading it
before that, and figures marked *estimate* are not measured.

## The problem

A codec warns about a loss only where someone thought to write the warning. A field nobody thought of
is lost with no word. The ruling is already that "a writer never silently loses data"
(`docs/unruled.md`, 2026-11-10); nothing enforces it.

The evidence file holds 292 defects. I read each record and kept the ones where the source carried a
fact, the output lost or changed it, and nothing said so, or where a loss was reported that had not
happened. **108 belong (37%)**, judged by hand from the record, not by rerunning anything:

| | Count |
|---|---|
| Lost on write (or scene to document, or kit to SVG) | 60 |
| Lost on read | 40 |
| Reported a loss that did not happen | 8 |

By package: `diagram-formats` 73, `svg` 26, `p-touch` 5, `lottie` 3, `pdf` 1. The other 184 are parsing
bugs, cascade and SMIL semantics, PDF rollback state, and `text-dom` and `theme`, which are no codec.

About 54 of the 100 real losses are a **whole field, key, or element property** nobody declared. The
other 46 are a **value** inside a field the code does handle (one marker name, one outline). The split
is my judgment, and it matters: the two need different enforcement.

| Defect | What was lost |
|---|---|
| d-7c54e1ad4c | DOT writes `rankdir` and drops the page's `layout`, while warning of every other loss |
| d-860dd54ed5 | `documentFromScene` drops a shape's `marks`, so even Diagram JSON loses them |
| d-03ff8381bb | the Lottie writer flattens a group and ignores its `clip` |
| d-5de98db49b | a label's text box ignores a run's `lang`, where an unstatable run should be rasterized |
| d-408583466d | the DOT reader drops `fontsize`, `fontname` and `xlabel` |
| d-06e06e8aea | the draw.io reader drops `rotation`, `flipH` and `flipV` |
| d-a785f5a30a | the SVG reader drops `opacity` and `clip-path` on a `<use>`, having read both on a `<g>` |
| d-14bbd71211 | *value:* the flowchart writer warns of an unknown outline name, but not of an outline path |
| d-1e6ea7b720 | *value:* DOT's `inv` arrowhead reads as one pointing the other way |
| d-2e52ce6f94 | *false:* the block writer reports a grid skip of 0 as dropped; 0 is no skip |

Fixing these one at a time has not closed the class. These are in the tree now, found by comparing the
model's fields with each codec:

- `writeStateDiagram` never reads an edge's `endLabels`, `fromPort` or `toPort`, nor the `stroke`,
  `label` and `width` of its `colors`. `writeRequirementDiagram` names neither end labels nor ports.
  Both helpers that would warn, `dropEndLabels` and `dropPorts`, exist and are called by their siblings.
- No DOT or Mermaid writer reads `DataEdge.labelPlacement`, or a node's `padding`, `gap`,
  `verticalAlign` or `pinned`.
- `readCluster` in `sceneReaders.ts` returns no `rows` and no `padding`, so a cluster's heading rows
  leave the document. `textRow` keeps a row's font size and drops its family, weight, slant and tracking.
- The draw.io reader has no catch-all: `gradientColor`, `opacity` and `shadow` vanish. So does a
  `filter` or `mask` set on an SVG element (only its definition in `<defs>` is reported), and a blend mode (`bm`) on a Lottie paint item.
- Diagram JSON says it "carries everything the model holds". An outline that is a `Path` holds typed
  arrays, which `JSON.stringify` writes as `{"0":…}` and the reader does not rebuild.

## How it works today

**Diagram writers.** `graphOut` (`diagram-formats/src/graphWrite.ts`) warns by hand for what no text
graph format holds: embeds, outline paths, marks, ports, routes, layout, router, trim. Each writer adds
its own, through `dropPorts`, `dropEndLabels`, `dropEdgeColors` and `warnDash`
(`mermaid/common/styles.ts`) or inline. A writer that forgets to call one loses the field. Outside
tests the package has 257 `warnings.add`/`warnings.list` calls in 42 files and 74 `warn(` calls in 20.

**Diagram readers** each have an allowlist of their own, or none. DOT has `READ`
(`dot/scopes.ts`), checked by `DotReader.dropUnread`. Mermaid styles have `KEPT` and `checkProps`.
draw.io has nothing. `READ` is a second copy of what the code reads, joined to it by nothing: the
`DROPPED_ATTRS` list beside it in `dot/read.ts` warns again for three keys `READ` already omits.

**SVG** has the best of these. `PROPERTIES` (`svg/src/properties/properties.ts`) is one table of properties, and
`readProperty` and `ownValue` take only a `PropertyName`, so no code can read an undeclared one. What
it lacks is the other axis: which *elements* honor `opacity` or `clip-path`. That is decided in each
branch of `parseElement`, and most of the SVG read losses are there.

**p-touch** has the right default in one place. `plainStroke` (`p-touch/src/lbx/style.ts`) refuses a
stroke carrying any key outside `PLAIN_STROKE_KEYS`, so a new stroke field falls to the rasterizer. Its
neighbor `textObject` lists what it *cannot* state, so a new run field is dropped. The defects are all
in the second. pdf's `isNative` (`pdf/src/strokeOps.ts`) is the same kind of list of exceptions.

**Reporting types.** Diagram codecs return `warnings: readonly string[]`; `parseSvg` returns
`warnings: string[]`; `serializeSvg` and `writeLottie` take `onWarn(string)`; `writePdf` and `writeLbx`
return `skipped: { kind, detail }[]`. `@weasel-js/export` turns SVG's and PDF's into an
`ExportDiagnostic`, which `strict` exports refuse on.

## The design

Two declarations, one per direction, because the two sources differ.

- **Writing**, the source is a closed TypeScript type. A table keyed by its fields can be checked
  complete by the compiler.
- **Reading**, the source is an open bag of names in a file. No type lists them. But the reader can be
  stopped from reading a name it has not declared, and every undeclared name that arrives can be reported.

A third piece, a test, checks that the tables tell the truth. Nothing tracks reads at run time.

### The shared part: `@weasel-js/registry`

A new `coverage.ts`, about 80 lines *(estimate)*, knowing nothing of any model:

```ts
/** What a codec does with one field or key. */
export type FieldRule<V, T> =
  | 'kept'                        // written, or written as near as the codec warns of itself
  | { readonly inert: string }    // carries nothing here; the string says why
  | { readonly lost: string | ((value: V) => string);      // the sentence reported
      readonly unless?: (value: V, item: T) => boolean;    // true where the value says nothing
      readonly carries?: (value: V, item: T) => boolean }; // true where the codec does carry the value

/** A rule for every field of `T`. A field the model gains, or loses, fails to typecheck. */
export type Coverage<T extends object> =
  { readonly [K in keyof T]-?: FieldRule<Exclude<T[K], undefined>, T> };

/** One table per member of a union told apart by `kind`: a new kind fails to typecheck. */
export type CoverageByKind<U extends { kind: string }> =
  { readonly [K in U['kind']]: Coverage<Extract<U, { kind: K }>> };

/** What a family of formats shares: some fields, none `'kept'`. Checked with `satisfies`, so the
 *  fields it leaves out stay missing from a table that spreads it. */
export type SharedLosses<T extends object> =
  { readonly [K in keyof T]?: Exclude<FieldRule<Exclude<T[K], undefined>, T>, 'kept'> };

export interface Loss { readonly field: string; readonly lost: string }

/** Every `lost` field `item` sets, less those its `unless` or `carries` excuses. */
export function lossesOf<T extends object>(table: Coverage<T>, item: T): Loss[];
```

`lossesOf` walks the table's `lost` rules, not the item's keys, so it costs one property read per lossy
field. It returns losses rather than warning, because callers differ: DOT reports them, while p-touch
rasterizes the command when there are any.

`Warnings` (`diagram-formats/src/graphRead.ts`), which says each sentence once and folds repeats into
one list, moves to registry beside it. `parseSvg` pushes a warning per element today, and an undeclared
key on 1,000 elements must be one sentence.

**Why registry.** The file needs no other package, and registry already holds the small shared pieces
codecs use (`deepEqual`, `escapeAttr`, `getOwn`). `@weasel-js/export` cannot own it: readers are not
exports, and lottie depends on neither export nor core. Registry is `base` and marked side-effect free,
so a player that loads no codec ships none of it. **Tables live in the codec's own package, beside the
code they describe**, so a player reading Lottie bundles no writer's table.

**One mechanism, one table per source model.** Diagram, SVG and PDF do not share a model, and no common
model is wanted: each would be lossy to it, which is the defect again. Where they do share a type, as
all of them do `Stroke` from `paint`, each declares its own table over it.

### Writers

```ts
// dot/coverage.ts
const NODE: Coverage<DataNode> = {
  ...textGraphNode('DOT'),                       // SharedLosses<DataNode>: marks, ports, portLabels, padding, …
  id: 'kept', lines: 'kept', rows: 'kept', outline: 'kept', at: 'kept', width: 'kept', height: 'kept',
  collapsed: 'kept', colors: 'kept',
  style: 'kept',                                 // written as the colors it resolves to, so it changes the text
};
```

- **A shared base cannot say `'kept'`.** Each notation spells out what it keeps. So a claim of keeping a
  field is always made next to the writer that keeps it. A field new to the model fails every table until
  the base calls it `lost` or `inert`, and then each notation that can hold it overrides that.
- **A table is run on the value the writer reads, after defaults and theme are applied.** An edge's trim
  may come from its theme role, so `EDGE_STYLE: Coverage<EdgeStyle>` is run on `edgeStyleIn(out, e)`, as
  `graphOut` already checks trim.
- **Losses within a value stay in the writer.** "DOT draws only dashed and dotted lines" needs the dash
  table to decide, so `dashWord` keeps its warning. The field is `'kept'`, and the sweep below checks it.

How the current call sites map:

| Today | Becomes |
|---|---|
| `graphOut`'s checks for marks, ports, routes, router, trim, layout, embeds | `lost` rules in `textGraphNode`, `textGraphEdge`, `textGraphPage` |
| `dropPorts`, `dropEndLabels`, `dropEdgeColors` | `lost` rules; the functions are deleted |
| `rowLines`' `dropped` and `folded` callbacks | `CoverageByKind<Row>`, and `collapsed` stays the writer's |
| `nodeStyle` and `fontParts` in draw.io's `writeStyle.ts` | `Coverage<DataNode>` and `Coverage<RowTextStyle>` |
| lottie's `strokeOf` `dropped` list, `leavesOf`'s clip warning | `Coverage<SvgStroke>`, `Coverage<SvgGroupNode>` |
| `svgStrokeFromKit` and `strokeDataFromSvg` | `Coverage<Stroke>` and `Coverage<SvgStroke>` beside the two copies |
| p-touch's `PLAIN_STROKE_KEYS` and `textObject`'s run checks | `Coverage<CommandStroke>`, `Coverage<ResolvedRun>`; any loss rasterizes |
| pdf's `isNative` | `Coverage<CommandStroke>` for the native operator; any loss fills the outline |
| chart and sequence writers | `CoverageByKind<PlotData>`, `Coverage<SequenceData>` and its steps |

**Scene to document.** A scene node's `data` is `unknown`, so there is no closed source to key on. Its
output is closed. `sceneReaders.ts` gets tables over `DataNode`, `DataEdge`, `DataContainer` and
`DataCluster` where `'kept'` means "recovered from the scene" and `lost` names a field the scene does
not hold. `documentFromScene` already takes a `warn` option for what it reports.

### Readers

```ts
export type KeyRule = 'read' | { readonly inert: string }
  | { readonly lost: string; readonly unless?: (value: string, get: (key: string) => string | undefined) => boolean;
      readonly carries?: (value: string, get: (key: string) => string | undefined) => boolean };

export interface Vocabulary<R extends Record<string, KeyRule>> { readonly rules: R }
export type ReadKey<R> = { [K in keyof R & string]: R[K] extends 'read' ? K : never }[keyof R & string];

/** A file's pairs, readable only by the keys the vocabulary declares `'read'`. */
export interface Bag<R, V> { get(key: ReadKey<R>): V | undefined; has(key: ReadKey<R>): boolean }

/** Takes `pairs`; reports each `lost` key set, and each key not in the vocabulary, to `warnings`. */
export function bagOf<R extends Record<string, KeyRule>, V>(
  vocabulary: Vocabulary<R>, pairs: Iterable<readonly [string, V]>, text: (value: V) => string,
  warnings: Warnings, unknown: string,
): Bag<R, V>;
```

This is SVG's `PROPERTIES` idea made general. Reading `attrs.get('xlabel')` does not compile until
`xlabel` is declared `'read'`, so the declaration cannot fall behind the code. A key that is declared
nowhere joins one sentence: "DOT attributes a diagram does not hold were dropped: …".

- **DOT**: one vocabulary each for root, cluster, node and edge, in place of `READ`, `dropUnread`'s set
  and `DROPPED_ATTRS`. `setGraph`'s rule stays: a cluster key set at the root is reported only when no
  cluster inherits it. `Attrs` becomes a `Bag`.
- **draw.io**: one each for vertex, region and edge styles. Most of its keys are editor state that draws
  nothing (`html`, `whiteSpace`, `jettySize`), declared `inert`; many more matter only at some values,
  such as `shadow` unless `0`.
- **Mermaid**: `KEPT` becomes a vocabulary, and so do node metadata (`@{ … }`) and front matter. Whole
  statements a reader does not know are already reported by each reader's fallback branch.
- **Lottie**: `RawShape` loses its index signature and becomes one interface per `ty`, each with a
  vocabulary, as does `RawLayer`.
- **Diagram JSON**: its keys are the model's, so the writer's all-`'kept'` tables are its vocabulary.
- **SVG** needs both axes. For the properties that do not inherit:

```ts
type OwnProperty = Exclude<PropertyName, InheritedPropertyName>;
/** What each element kind does with each property that does not inherit. */
const OWN: { readonly [E in DrawnTag]: { readonly [P in OwnProperty]: KeyRule } };
function ownOf<E extends DrawnTag>(el: Element, tag: E, prop: ReadKey<(typeof OWN)[E]>): …;
```

  Adding `opacity` for one element then asks about every other: `<use>`, the root, a nested `<svg>`, a
  `<tspan>`. `PROPERTIES` also gains the rest of SVG 2's presentation attributes as `lost` (`filter`,
  `mask`, `mix-blend-mode`) or `inert` (`cursor`). Namespaced, vendor-prefixed, `data-*` and `aria-*`
  names are skipped without a word.

### The sweep: what makes a table true

A table can be complete and wrong: `'kept'` on a field the writer ignores typechecks. So each table has
a test that changes one field at a time and watches the output.

```ts
// registry/src/testing/sweepCoverage.ts, test-only and not exported, as react/testing is
/** Values for each field, all different from what `base` means by leaving it out. */
export type Samples<T> = { readonly [K in keyof T]-?: {
  readonly changes: readonly Exclude<T[K], undefined>[];
  readonly same?: readonly Exclude<T[K], undefined>[];   // values that mean the field unset
} };
export function sweepCoverage<T extends object>(o: {
  base: T; table: Coverage<T>; samples: Samples<T>;
  write(item: T): { text: string; warnings: readonly string[] };
}): readonly string[];   // each fault as a sentence
```

For each field, each value is set alone on `base`, written, and compared with `base` written:

| Rule | Must hold |
|---|---|
| `'kept'` | every `changes` value alters the text **or** adds a warning the item without it does not give, and at least one alters the text |
| `lost` | the sentence appears, and is not given by the item without the field; the text is unchanged, unless the writer says it fell back to another way of drawing (`fallback`) |
| `lost`, a value `unless` excuses | text and warnings are both unchanged, the text unless the writer fell back |
| `lost`, a value it `carries` | the text is altered, and no warning is added |
| `'warned'` | at least one `changes` value adds a warning, and none is lost without a word; a warning the value takes away counts for nothing |
| `inert` | text and warnings are both unchanged |
| any | every `same` value leaves both unchanged: no false warning |

`Samples` is total over the type, so a new field needs a value as well as a rule. String unions are
sampled through a helper taking `Record<Union, true>`, and outlines and markers from their registries, so
a new router or arrowhead is swept too. This is what catches the value-level half. A change that alters
neither text nor warnings is a silent loss by definition, whatever the code looks like.

Readers get the same sweep over their `'read'` keys: a minimal file, then the same file with one key set,
must read as a different document or warn. Where the minimal file sets the key already, the value is also held to the
file without it, so one read as the default is caught though it differs from the base. A key no vocabulary names must add a warning naming it, one the file
without it does not give. A sample also takes `given`, the other fields its own needs to count (the
header row that `collapsed` folds to).

### Warnings stay sentences

I looked at one structured loss type across the codecs and **do not propose it**. Every reader of a
diagram or SVG warning shows the sentence. The place that needs structure is a strict export, and
`exportReporter` already has it: `exportRegionsPdf` and `regionSvg` each map their own report into an
`ExportDiagnostic` at that boundary. `PdfSkip` and `LbxSkip` say *which command* went, which a sentence
about a field does not replace. What is unified is how a loss is found, not the result types.

### False warnings

This decides whether people keep reading the warnings at all. `readShape` writes `padding`, `gap` and
`verticalAlign` on every shape whose trait holds a body, and `readEdge` a `router` on every edge. "The
field is set" would therefore warn on nearly every export of a scene. So:

- `unless` compares with the drawn default (`padding` of 8, `gap` of 4, `'center'`). `diagram` exports
  those defaults, so a codec does not restate them. `DEFAULT_PADDING` in `body.ts` is private today.
- A field computed from others, such as `routedPorts` where the format routes for itself, is `inert`,
  with the reason in the table.
- The sweep's `same` values fail the test when a default warns.

## Cost

Writing adds one property read per lossy field per item, about 10–20 a node *(estimate)*; writers already
do most of these by hand. Reading adds one lookup per pair in the file. No codec runs in a frame.

## 3D

Nothing in the shared part names a dimension. These formats draw 2D pages, and their tables say what a
page holds. If `DataNode.at` gains a `z`, the field list is unchanged and the compiler says nothing,
so the place type gets its own `Coverage<Vec2>`. The added field then fails there.

## Alternatives considered

**Track what a writer consumes, at run time.** Wrap the source in a recording proxy and report what was
never read. It loses on correctness. Reading is not writing: `graphOut` reads `marks` only to warn, and
`{ ...node }` or `deepEqual` reads everything. Not reading is not losing: `waypoints` makes `routed`
irrelevant. Writers also key sets by object identity (`MermaidWriter.named`, `clusterTree`'s maps), which
proxies break. In a reader it is closer to right, but a file that sets `fillcolor` without
`style=filled` would be told its color was dropped, when Graphviz draws none either.

**Round-trip every write and compare.** Read the output back and report the difference. It finds real
losses, and the property tests already do it. As the mechanism it fails: PDF and `.lbx` have no reader
here, it blames the writer for the reader's losses, and it cannot phrase a difference as a sentence
about the user's diagram. Two codecs that make the same mistake also agree, as when DOT dropped a
cluster's dash in both directions (d-4bb6857648).

**The table alone.** It is complete, but it trusts `'kept'`, and 46 of the 100 losses are inside a kept
field. **The sweep alone** finds a loss only for a field someone thought to sample, which is the original
fault moved into the tests. Each covers the other's gap.

**One interchange model for all codecs.** Every source would first be lowered into it, dropping whatever
it does not hold before any table runs.

## What it does not fix

- **Wrong output that differs.** The sweep sees that something changed, not that it changed correctly.
  Mirrored trapezoids (d-55e5e8f88d) and a mind map's cloud written as a bang (d-554da09f21) still pass.
  Round-trip tests and other tools' renderings cover those.
- **Two fields together.** The sweep changes one at a time. A container with `lanes` losing their members
  (d-dbf4940b91) and the class writer losing a second name only with two dividers (d-2978200147) would
  still occur. The existing random-graph tests get the same law over one random change, which finds some.
- **Losses of whole items.** An edge whose end is missing (d-e7c47075b2) is a relation between items, not
  a field. `graphOut`'s checks for those stay by hand.
- **Text spelling**: trimmed spaces, undecoded entities, a label that reads as syntax.
- **A record inside a field.** `'kept'` on `colors` does not force a table for `NodeStyle`. The compiler
  cannot tell a model record from a `Path`, so this stays a review point.
- **A `lost` rule a writer never runs.** The compiler does not see it; the sweep does.
- The other 184 defects, PDF's and SMIL's among them.

## Migration

Each stage merges alone. Sentences move word for word, so existing tests of them keep passing. Every
stage fixes the losses its tables turn up instead of declaring them away.

1. **Shared part and DOT, both directions** (medium). `coverage.ts`, `Warnings` and the sweep in registry;
   DOT's tables and vocabularies. Deletes `READ`, `DROPPED_ATTRS` and `warnDropped`. `graphOut` takes its
   tables as a parameter, and keeps its own checks for Mermaid until stage 2. *Public, additive:*
   registry's coverage exports, diagram's body defaults.
   **Landed 2026-12-15.** Eight of the nine reverted fixes are caught (below). Read and write of 5,000 items are no
   slower (`tests/perf/recorded/dot-coverage-2026-12-15/`). Its tables turned up nine silent losses on write (pins and
   reorder axes, body spacing, row fonts, header colors, label placement, marker sizes, box sizes, diagram type, and
   places dropped because one shape had none), a group's heading rows, now written, and one false warning on read
   (`colorscheme`, reported as dropped by the reader that reads it).
2. **The other graph formats** (large). Mermaid's graph notations, draw.io and Diagram JSON. Deletes
   `dropPorts`, `dropEndLabels`, `dropEdgeColors`, `KEPT`, `checkProps` and `graphOut`'s field checks.
   Fixes state and requirement diagrams' lost fields, and outline paths in Diagram JSON.
   **Landed 2026-12-16** (see "Stages 2 and 3's measurement"). One sweep runs over ten Mermaid notations, draw.io, DOT and Diagram JSON, and over the
   vocabularies of draw.io's shapes, swimlanes, connectors and labels. `FieldRule` gained `'warned'`, for a field its writer
   reports itself because telling a loss takes more than the field's value: an edge's `style` stands for a stroke, and a
   note's dash is what Mermaid draws anyway. Layout's own label points and container sizes are now marked `laidOut`, which
   ends stage 1's false warning. Front matter kept its own check, which already reports everything but the title. Fixed
   rather than declared: theme role colors in six notations, composite states' colors, group heading rows, draw.io label
   colors, and connectors naming no router, which draw.io got straight.
3. **Scene to document** (medium). Restores cluster `rows` and `padding` and the row styles, or reports
   them. Needs no file format change: the document model already has these fields.
   **Landed 2026-12-16.** `sceneCoverage.test.ts` draws every sample of every field and reads it back equal, so there is no
   table: the samples already name every field, and a scene cannot warn of what it never held. Besides cluster rows,
   padding and row fonts, it found row ids, a field row's `room`, port rows, empty slots, the spacing of shapes holding
   them, and containers' theme roles missing. Scenes now hold the last four, and all are read back.
4. **Charts and sequences** (medium). `PlotData` by kind and `SequenceData`, both directions.
   **Landed 2026-12-16** (see "Stage 4's measurement"). `PlotCoverage` and `SequenceCoverage` hold a table for every record of each model, filled in by Mermaid and by
   Diagram JSON, the only formats that take these pages, and swept through `DIAGRAM_MERMAID.write` and `DIAGRAM_JSON.write`. Vocabularies
   rule gantt settings, radar options, quadrant point styles, gitGraph attributes and participant metadata. All but the first and last
   refuse a key they do not declare, as Mermaid does. Front matter and directives keep their own check, as in stage 2. Most Mermaid
   fields are `'kept'`, so it was the sweep's values and reading back that found the losses. Written as Mermaid: a region's line and text colors, `async` on a message
   with another head, an actor with no name, an excluded day holding a space, and a note over three, which Mermaid cannot read. Read
   from Mermaid: participant metadata, a `rect` color nothing draws, and numbering that changes partway. In Diagram JSON: unknown fields
   of both, participants' outline paths, and any chart with a missing value, whose file could not be opened again. Warnings about styles that
   change nothing on a sequence went.
5. **SVG** (large). `OWN`, the remaining presentation attributes, and the two stroke copies. Deletes the
   loose `ownValue` calls for properties that do not inherit.
   **Landed 2026-12-16** (see "Stage 5's measurement"). `OWN` covers fifteen kinds of element, and `ownOf` is the one way to read such a
   property. An inherited property that is not read is reported where something draws with it, not where it is set. Attributes that set no
   property have a vocabulary too. A `Vocabulary` gained `skip`, for other programs' names. The writer has tables for each kind of `SvgNode`,
   text styles, runs, strokes, paints, and a scene node's data by what draws it. Losses fixed rather than declared: geometry and
   `transform` set in CSS, the `font` and `marker` shorthands, `font-variant-caps`, `text-decoration-line`, `white-space`, `tab-size`,
   `pathLength`, clips on a `<symbol>` and a nested `<svg>`, a text stroke's trim and per-vertex widths, and `minSize` on anything but text. A scene
   node's own fields have a table for marks, for groups, and for pages, swept through `exportDocumentSvg` and `addSvgDrafts`. Now written and
   read back: `pickable`, `units`, `lod`, a registered `layout`, a pose taken from children, a group's box where its content does not give it,
   and how pages are laid out, whose origin it used to lose and so moved their content. The rest is reported (`NODE_LOSSES`).
6. **Lottie** (small). Both directions. Deletes `FEATURES` and `RawShape`'s index signature.
   **Landed 2026-12-16** (see "Stages 6 and 7's measurement"). The reader has a vocabulary for each shape item it reads, for
   transforms, layers, precompositions and the animation, and checks each object in place rather than through a `Bag`: its raw
   types name only what their vocabularies read, so an undeclared read does not compile. The writer has tables for a clip, its
   tracks and keys, groups, paths, strokes and solid paints, and a bundle of the reader alone holds none of them. Found lost
   without a word: blend modes on paints and groups, 3D turns, layer styles, slots, a gradient focus moving from the center,
   markers, a clip's ranges, and tracks that add, are weighed or bend. Fixed rather than declared: markers and ranges, both
   ways, and dashes, which the writer reported and Lottie holds. A group's clip stays a loss.
7. **p-touch and pdf** (small). Deletes `PLAIN_STROKE_KEYS` and `isNative`'s list. p-touch gains a
   registry dependency.
   **Landed 2026-12-16.** `sweepCoverageAsync` holds a table to a writer that is asynchronous. A label turned a stroke into an
   image for a field that changed nothing, such as `dash: []`, and a PDF filled an outline for a round nib; neither does now. A
   label also dropped the heads of a rectangle's stroke that has no paint. 600 random PDF pages and 1,500 random labels came out
   byte for byte and object for object as before.

No stage breaks a public type. All of them change which warnings a caller hears.

### Stages 2 and 3's measurement

Measured on teitou against `2cf0dcd935`, 5,000 items unless named, sides alternating with no other `onto` job on the node,
medians of the runs' medians in ms. Five runs a side, and fifteen for the four cases nearest the limit. **Every case is
within it.**

| Case | Before | After | Change | Runs a side |
|---|---:|---:|---:|---:|
| Diagram JSON read | 1.82 | 1.89 | +3.6% | 15 |
| draw.io read, from cells no two styled alike | 23.69 | 24.59 | +3.8% | 15 |
| Scene of 2,000 items to document | 20.87 | 21.30 | +2.0% | 15 |
| Mermaid flowchart read | 6.67 | 6.77 | +1.5% | 15 |
| draw.io read, whole, no two cells styled alike | 110.71 | 112.42 | +1.5% | 5 |
| draw.io write | 23.76 | 24.10 | +1.4% | 5 |
| Diagram JSON write | 2.00 | 2.01 | +0.8% | 5 |
| DOT read | 15.11 | 15.19 | +0.5% | 5 |
| draw.io read, whole | 109.37 | 104.61 | -4.3% | 5 |
| Mermaid flowchart write | 3.97 | 3.66 | -7.9% | 5 |
| Mermaid class diagram write | 2.20 | 1.86 | -15.5% | 5 |
| DOT write | 3.26 | 2.71 | -17.0% | 5 |
| draw.io read, from its cells | 19.33 | 13.16 | -31.9% | 5 |

"From cells" leaves out the XML parser. "No two styled alike" is the worst case for the checks, since each distinct style is
checked once; a whole read of such a file was timed as well, where before it was only estimated.

That case was first 25.6% slower (20.76 to 26.07 ms). A CPU profile of it on the same node put the 7.0 ms a read between the
two sides (the profiler slows both) mostly in the bookkeeping that remembered which styles were checked, and little in the
checks:

| Part of a read, ms | Before | First version | Now |
|---|---:|---:|---:|
| Garbage collection, from a `WeakMap` entry and a `Map` for each style | 1.5 | 3.5 | 1.5 |
| Parsing the style strings | 4.3 | 5.7 | 3.0 |
| Looking a style up among those already parsed | none | 1.0 | 0.9 |
| Remembering which styles were checked (`styleAs`), and the check itself | none | 0.9 + 0.7 | 0.7 in all |

A parsed style now carries the vocabulary it was last held to, in place of the `WeakMap`, and is cut out of the string where
its parts end, not split and cut again. In Diagram JSON read the field check costs 0.10 ms of 2.0, and finding repeated ids
in one lookup rather than two gives some of it back. The "Now" column was profiled before the warnings under "Quiet" below were
fixed; the table of timings includes them.

Earlier rounds, each of which led to a fix: at `9583a9a8b6` Diagram JSON read rose 60.2%, class diagram write 29.8% and
flowchart write 11.4%; at `51a0db82c9` draw.io read from its cells rose 10.8%, class diagram write 9.3% and Diagram JSON read
5.6%; at `c2326a6e67` the case above. The last two were squashed before the merge.

Raw runs, and the script that prints these: `tests/perf/recorded/format-coverage-stage2-2026-12-16/` (`fourth` and the two
`fourth-rerun` rounds are the deciding ones).

### Stage 4's measurement

Measured on teitou against `322c0b69b2`, 5,000 items, sides alternating with the node to themselves, fifteen runs a side, medians of the
runs' medians in ms.

| Case | Before | After | Change |
|---|---:|---:|---:|
| Diagram JSON sequence read | 1.61 | 1.65 | +2.9% |
| Mermaid quadrant chart write | 0.72 | 0.73 | +1.2% |
| Mermaid gantt write | 1.54 | 1.56 | +1.1% |
| Diagram JSON git graph read | 0.81 | 0.81 | +0.7% |
| Diagram JSON quadrant chart write | 0.68 | 0.68 | 0.0% |
| Diagram JSON git graph write | 0.37 | 0.37 | -0.1% |
| Mermaid sequence read | 6.37 | 6.35 | -0.3% |
| Mermaid git graph write | 1.82 | 1.80 | -0.7% |
| Diagram JSON graph read | 1.87 | 1.86 | -1.1% |
| Mermaid quadrant chart read | 2.47 | 2.44 | -1.1% |
| Mermaid gantt read | 5.42 | 5.25 | -3.1% |
| Diagram JSON quadrant chart read | 1.48 | 1.16 | -21.3% |
| Diagram JSON gantt read | 3.48 | 2.65 | -23.9% |
| Mermaid git graph read | 3.65 | 2.69 | -26.4% |
| Mermaid sequence write | 0.94 | 0.60 | -36.7% |

That round also read Diagram JSON writing a sequence at +8.9% (1.56 to 1.69) and a gantt at -8.4%, with runs of either side spread over 1.3 to
1.7 and 1.6 to 2.9. The writer then stopped copying a page that has no outline path, and the Diagram JSON cases ran again on msb-uai, fifteen
a side: sequence write +0.1% (1.81 to 1.81), gantt write +0.4%, sequence read +2.7%. **Every case is within the limit.** How much of the 8.9%
was the copy and how much noise was not measured.

The first version read a sequence from Diagram JSON 17.1% slower and a git graph 8.0%, and wrote a Mermaid sequence 5.2% slower (five runs
a side). A sequence's fields are now checked in the walk that finds whether it can be drawn, not in a second one.

A chart's fields were later read with `getOwn`, which `check:proto-index` asks for. Fifteen more runs a side (`fourth`) put the Diagram
JSON reads at +3.2% for a sequence, -0.1% for a git graph, -0.4% for a graph, -17.0% for a quadrant chart and -21.1% for a gantt.

Raw runs, and the script that prints these: `tests/perf/recorded/format-coverage-stage4-2026-12-16/`.

### Stage 5's measurement

Measured on teitou against `322c0b69b2`, 5,000 items under jsdom, sides alternating, with no other `onto` job on the node. Medians
of the runs' medians in ms. **Every case is within the limit.** The scene cases write 5,000 shapes in 100 groups with `documentSvgNodes`,
and read that file's drafts back with `svgNodesToKitDrafts`.

| Case | Before | After | Change | Runs a side |
|---|---:|---:|---:|---:|
| A scene document's nodes | 4.38 | 4.57 | +4.5% | 15 |
| Write | 15.62 | 15.61 | -0.1% | 5 |
| Drafts of a scene document | 1.35 | 1.34 | -0.8% | 5 |
| Read, with an editor's attributes and defaults | 172.31 | 163.11 | -5.3% | 5 |
| Read, styled by attributes | 164.13 | 153.61 | -6.4% | 5 |
| Read, styled by `style` attributes | 151.34 | 138.64 | -8.4% | 5 |
| Read, styled by a stylesheet | 159.61 | 145.10 | -9.1% | 5 |
| The XML parser alone, which did not change | 44.26 | 44.29 | +0.1% | 5 |

The last row is how far two equal sides came apart. The five-run rows are `a091e8e634`; the first case read +8.7% there (4.33 to
4.71) and is `9ad45246f1`, which builds each node's `wzs:` attributes in one object. Raw runs, and the script that prints these:
`tests/perf/recorded/svg-coverage-2026-12-16/` (`first` before the node fields, `second` and `third` after).

**Quiet:** no file saved by Inkscape or Illustrator was in the repository, so `quiet.test.ts` holds one of each typed after its form, and reading
a real one is still open. The 128 SVG files on hand (the docs, draw's examples, fixtures, and those in `node_modules`) warn only of what does not
draw as written, and every kind of node weasel writes reads back with no warning it did not give while writing.

### Stages 6 and 7's measurement

Measured on teitou against `322c0b69b2`, 5,000 items, sides alternating with no other `onto` job on the node, medians of the
runs' medians in ms. **Every case is within the limit.**

| Case | Before | After | Change | Runs a side |
|---|---:|---:|---:|---:|
| label objects | 4.16 | 4.34 | +4.4% | 15 |
| Lottie read | 13.69 | 14.08 | +2.9% | 15 |
| PDF write | 24.16 | 24.27 | +0.4% | 15 |
| Lottie write | 39.90 | 40.65 | +1.9% | 5 |
| label file | 57.33 | 57.70 | +0.6% | 5 |

"Label objects" leaves out the zip. Three cases ran again at fifteen a side for being nearest the limit in the first round:
Lottie read (4.7%), label objects (4.0%) and PDF write (3.1%). Between the rounds the Lottie reader stopped calling
`JSON.stringify` on numbers. Raw runs: `tests/perf/recorded/format-coverage-stages67-2026-12-16/`.

### Order with the other specs

Stage 5 here follows stage 4 of `2026-12-15-drawn-walk-design.md`: that one decides which nodes SVG writes, and this
one what is said about each one's fields. Stage 1 here and stages 1 to 3 of `2026-12-15-ownership-tokens-design.md`
all add to `packages/registry`, in separate files.

## How it is proven

- **Complete:** a `@ts-expect-error` test that a `Coverage` missing a field, and one naming a removed
  field, each fail to compile; the same for reading an undeclared key from a `Bag`.
- **True:** `sweepCoverage` returns no faults for every table. The sweep itself is tested against small
  writers that ignore a kept field, warn at a default, and forget a `lost` rule.
- **It would have worked:** for the nine silent losses in the table under "The problem", revert
  the fix in a scratch worktree and record whether typecheck or the sweep fails. If fewer than seven do,
  stop and rework the design before stage 2.
  **Measured 2026-12-15: 8 of 9**, so the design stands. The six outside DOT were tried against throwaway tables, written
  as their stages would write them; each was checked on the fixed code first, so a catch is a fault that appeared only
  with the fix out.

  | Fix reverted | Caught by |
  |---|---|
  | d-7c54e1ad4c, DOT layout | typecheck, with the rule gone; the sweep, with the field claimed `'kept'` |
  | d-860dd54ed5, scene marks | sweep |
  | d-03ff8381bb, Lottie group clip | sweep |
  | d-5de98db49b, p-touch `lang` | sweep |
  | d-408583466d, DOT `fontsize` and others | sweep: an undeclared key must be reported |
  | d-06e06e8aea, draw.io turns and flips | sweep, on a shape that a flip changes |
  | d-a785f5a30a, SVG `<use>` opacity and clip | sweep |
  | d-14bbd71211, flowchart path outline | **not caught**: `graphOut` already warned of it, so the loss was never silent. With that check out too, the sweep catches it |
  | d-1e6ea7b720, DOT `inv` | sweep, for `inv` alone; `oinv` and `invempty` read as another arrowhead than the default, which differs and passes |

- **Quiet:** exporting each chart template from `templates/` to every format, and importing a set of real
  files saved by draw.io, Graphviz, Inkscape and Illustrator, with every warning read by a person. Each
  one that is not a visible loss is fixed in the table.
  **Read for stages 2 and 3 on 2026-12-16, and still open for Graphviz.** All templates went to draw.io, Mermaid, Diagram JSON and DOT.
  The graph templates are empty pages, so they try only what a page itself says. Two files saved by draw.io were on hand, QMK's
  `configurator_diagram.drawio` (14.6.13) and Fastify's `encapsulation_context.drawio` (13.10.9), and no file saved by Graphviz:
  only DOT somebody wrote by hand, the superpowers plugin's `graphviz-conventions.dot`. Each file was also written to all four. Six
  warnings were of no visible loss and are fixed: text settings on cells with no text; `outlineConnect`, which only editing
  uses; a box behind text in the color of the shape under it; connectors dropped from an empty mind map; spacing in shapes
  with no text; and a least size smaller than any text. `double`, reported as unknown, has a sentence of its own.
  **Read for stage 4 on 2026-12-16.** The sequence and the ten chart templates, as they are and drawn in a scene and read out of it, went to
  all four formats. Mermaid and Diagram JSON took each with no warning, and reading it back gave none; draw.io leaves the page out, saying
  so, and DOT refuses it.
- **Cost:** `readDot`, `writeDot`, `parseSvg`, `readLottie` and `writeLbx` on a 5,000-item document,
  before and after, on one fleet node. Over 5% slower past noise stops the stage. The sweep is about
  3,000 writes of a one-node page *(estimate)*, and its test files should stay under a few seconds.

## Rulings

Mike answered yes to every question here on 2026-12-15, so each recommendation below is the decision.

1. **Do settings that only affect editing warn?** Pins and reorder axes change nothing in the picture, but
   are gone when the file is read back. *Recommended:* yes, as one sentence for all of them ("Pins and
   reorder axes were dropped"), and nothing at their defaults.
2. **Does a file's unknown key warn?** A draw.io file from a newer version, or one a plugin wrote, names
   keys no table lists. *Recommended:* yes, in one sentence naming them. Silence there is the same defect,
   and vendor-prefixed and namespaced names stay quiet.
3. **May a `strict` SVG or PDF export start refusing scenes it accepts now?** Each newly reported loss
   becomes a diagnostic, and strict refuses on any. *Recommended:* yes, since those files are already
   missing something, stated in each stage's changeset.
