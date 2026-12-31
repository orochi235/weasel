# 1.4 Conventions

The rules weasel's own surface follows everywhere: how a function, a type, and an id are named, how a
component is styled, how a number is set, and how a loop or a timer runs. Knowing them lets you guess a name
before looking it up, and a package or app built on weasel that follows them reads as part of it.

`docs/conventions.md` in the repository is the full list, with the reason for each rule. The words with fixed
meanings are [§1.3](03-words-with-fixed-meanings.md). Themes and tokens in full are
[§11.3](../11-app-chrome/03-themes.md).

## Naming

### Functions

The first word of a function's name says what kind of thing it is.

| Shape | What it is | Examples |
|---|---|---|
| `create…` | Builds and returns a fresh object, store, or descriptor. `make…` names nothing public. | `createDispatcher`, `createEmitter`, `createResizeAction` |
| `use…` | A React hook. One that builds what a `create…` builds, for the life of a component, keeps the same stem. | `createGroupEntryContribution`, `useGroupEntryContribution` |
| `create<What>Layer` | Builds a `RenderLayer`. A function that takes a layer and returns it changed is named for what it does. | `createPathLayer`, `createPagesLayer`; `gateLayer` |
| `require…` | A lookup whose normal not-found answer is a throw. | `requireGraphPage`, `requireRegistryEntry` |
| An imperative verb | Does something: any function with an effect keeps its verb. | `registerPaintKind`, `normalizeView` |
| No leading verb | A query. The verb it leaves out is "get": it changes nothing and builds nothing with identity or state. | below |

A query's preposition says what its arguments are:

| Suffix | Reads as | Examples |
|---|---|---|
| `xOf(y)` | The `x` that belongs to `y`, read or derived from it. | `worldPerPxOf(view)`, `toolIdsOf`, `screenBoxOf` |
| `xAt(p)` | The `x` at one position: a point, a path, an index, a time. | `cubicPointAt`, `anchorAt`, `logDepthAt` |
| `xFor(…)` | The `x` computed for inputs that do not own it. | `clockFor`, `contactToleranceFor`, `dropOpsFor` |
| `xIn(scope)` | The `x` with the answer limited to a scope. | `editablePathIn`, `drawnBoxesIn` |

`with…` returns an updated copy and counts as a query (`withAabb`).

### Types

- **An options bag is `<Name>Options`**: the trailing settings object of a function, a factory, or a hook
  (`CreatePathLayerOptions`, `UseTextEditOptions`). Never `Opts`, `Config`, or `Params`.
- **Other suffixes keep their own meaning.** A `Spec` is what a node or a layer is built from, `Props` is
  what a component takes, and `Args` is what an op carries.

### Presets

A ready-made `FeaturePreset` is a constant named `xPreset` inside its package and published under its short
name on the package's `/presets` entry, never the main one. An app reads them through a namespace:

```ts
import * as presets from '@weasel-js/editing/presets';      // presets.reorder
import * as pathTools from '@weasel-js/path-tools/presets'; // pathTools.poise
```

A function that builds a preset from options is `createXPreset` (`createGridPreset`) and stays on the main
entry.

### Ids

Ids are strings, dotted from the general to the specific.

| Kind of id | Form | Examples |
|---|---|---|
| Action | `<area>.<name>` | `viewport.dragPan`, `viewport.zoom`, `pathfinder.booleanGroup` |
| Binding | `<area>.<what>` | `select.deep`, `group.enter`, `group.leave.key` |
| Chrome | `<family>.<piece>`. The kit's families are `selection.*` (reflects the committed selection), `action.*` (exists only during an action in flight), and `snap.*`; `grid` stands alone. A package's own chrome takes its own family. | `selection.resize-handles`, `action.marquee`, `snap.guides`, `path-edit.comb` |
| Kit setting | `<area>.<leaf>` | read with `useKitSetting('<area>.<leaf>')` |
| The kit's own ops, painters, and registry keys | `kit:<name>`. The prefix is reserved ([§1.3](03-words-with-fixed-meanings.md#kit)). | `kit:setData`, `kit:rect-fallback` |

`ChromeId` is an open union: an app registers its own ids beside the kit's.

### Exports

Every public export is documented, and every type a documented export mentions is itself exported, so a
consumer can name it. Test-only reset hooks go on a package's `test-seams` entry, and types a sibling
package fills across a package boundary go on an `internal` entry (`@weasel-js/routing/internal`). Neither
is public API.

## Defaults

- **A default can always be passed explicitly.** A prop or a config field accepts its own default value
  without a warning: `tool="none"` is legal where `"none"` is the default.
- **A tunable number in an action is one of its params.** A tolerance, a strength, a count, or a radius is a
  leaf of the action's `params` form, and the leaf's default is the only place the default is written
  ([§6.16](../06-editing/16-the-last-operation.md)).
- **A value a user would set once for every component is a kit setting.** The module constant stays as the
  only definition of the default, and a component reads `useKitSetting('<area>.<leaf>') ?? CONSTANT`
  ([§12.3](../12-settings/03-kit-settings.md)).

## Styling

### Design tokens

Every themed value is a CSS custom property named `--wzl-<name>`. Tokens are generated from a theme
definition (`packages/theme/themes/<theme>.json`), and the definition's keys are the token names: `fg-muted`
becomes `--wzl-fg-muted`.

| Rule | What it means |
|---|---|
| Sizes are baked px | Never `calc()` against a root variable and never `rem`, so `tokenPx()` can hand a number to SVG, canvas, and WebGL code. Scaling is a theme axis, `density` (`compact`, `comfortable`, `roomy`), not arithmetic. |
| Text emphasis is relative | `--wzl-fg-muted` and `--wzl-fg-subtle` step down from whatever text color is in effect, so muted text stays one step down on a raised row or a sunken rail alike. An accent fill has its own pair (`--wzl-fg-muted-on-accent`, `--wzl-fg-subtle-on-accent`). |
| Stacking uses the ladder | Anything that draws over the page takes its `z-index` from `--wzl-z-*`. |
| A component takes its font family from its container | Only a theme or page root, and the few other places the convention lists, set a family. |

### Appearance props

Four props decide how a component looks. Each is a hint: a component decides what it draws from it, and one
that draws nothing from an axis still accepts it.

| Prop | Says | Values |
|---|---|---|
| `stance` | The angle it comes from. | `clarify`, `aside`, `advanced`, `debug`, `preview`, `confirm`, `cancel` |
| `grade` | How serious, or how good. | `info`, `success`, `warn`, `danger` |
| `emphasis` | How loudly it reads. | `high`, `low`; unset is normal |
| `tint` | An exact color. | An index into the theme's tint list, or a `ColorSource` |

Color resolves as `tint ?? grade ?? stance`. `variant` (`solid`, `ghost`, `link`) says only how a component
is drawn, never what it means: an accent-filled button is `stance="confirm"`, and a delete button is
`grade="danger"`.

### Panel labels

Labels on the params surfaces (`PropertyPanel`, `Prefs`, `SelectionPanel`, labkit's `ControlPanel`) and on
`DetailList` take their look from custom properties. Set one on an ancestor and every label beneath follows;
no rule declares them, so nothing needs outranking.

| Property | Default | Reaches |
|---|---|---|
| `--wzl-params-text-size` | `--wzl-font-size-sm` | Row labels, and every value in the row |
| `--wzl-params-label-case` | `uppercase` | Every label and title |
| `--wzl-params-label-tracking` | `--wzl-tracking-wide` on rows, `-wider` on titles | Every label and title |
| `--wzl-params-label-align` | `start` | Row labels |
| `--wzl-params-label-width` | `auto` | Row labels beside their control |

Alignment does nothing until a width gives a label room: at `auto` a label is exactly as wide as its text.

## Numbers

Figures read as values (readouts, counters, number inputs, a column of numbers, axis ticks) are set in
equal-width digits. The two declarations that takes, the numeric face and `tabular-nums`, live in one class, `.numeric` in
`@weasel-js/theme/numeric.module.css`, and everything takes them from there:

| Where | How |
|---|---|
| A CSS module | `composes: numeric from '@weasel-js/theme/numeric.module.css';` |
| Less (labkit) | `.numeric();` |
| A global stylesheet or TSX | `import num from '@weasel-js/theme/numeric.module.css'`, then `num.numeric` on the element |
| A table | A `DataGrid` column with `numeric: true`; `DetailList values="figures"`. Both also align the figures to the end of the cell, and a `DetailList` figure cell keeps a minimum width (`--wzl-detail-figure-min-width`, `8ch`), so a value that gains a digit does not move its label. |

`NumberField` and `UnitField` carry it already. `tabular-nums` alone is not enough, because the UI face has
no tabular figures; the numeric face (`--wzl-font-numeric`) is what aligns them. Prose that happens to hold a
number stays proportional, and code or hex stays in the mono face.

## Frame loops and timers

**Every frame loop runs behind `useVisibleRaf`** (`@weasel-js/react`, re-exported by core), never a bare
`requestAnimationFrame` or `setInterval`. Nothing runs while the document is hidden, and a loop that names a
`target` element also stops while that element is outside the viewport. A request made while suspended is
held and re-armed on resume, so a loop never polls visibility itself.

| Option | What it is for |
|---|---|
| `target` | Also gate on this element's intersection with the viewport. |
| `onResume` | Runs once as the loop leaves suspension. A loop that measures elapsed time rebases its clock here; without it, an hour hidden arrives as one hour-long frame. |
| `onSuspend` | Runs once as the loop goes into suspension. |
| `phase` | `'update'` for a loop that produces what others paint (poses, a camera, a simulation step): it runs ahead of every `'paint'` loop in the same animation frame. Default `'paint'`. |
| `dangerouslyRunWhenHidden` | For a loop that is not painting for a viewer, such as an export driving its own frames. |

The hook returns `{ request, cancel, isVisible }`, and nothing runs until `request()` is called. A continuous
loop calls `loop.request()` from inside its frame.

**A timer whose delay is not a constant waits through `after(ms, fn)`** (`@weasel-js/registry`). A
`setTimeout` given a delay past 2^31 − 1 ms, or `Infinity`, fires at once; `after` waits out the long delay
and never fires for `Infinity`. It returns the function that cancels it.

`npm run check:frame-loops` fails on a bare `requestAnimationFrame` or `setInterval` in package or app
source, and `npm run check:timers` on a `setTimeout` or `setInterval` whose delay is not fixed in the source.

## Read from

`docs/conventions.md` ("Defaults stay explicitly declarable", "An action's tunable values are its params",
"Factories are `create…`", "An options bag is named `*Options`", "A layer factory is named `create*Layer`",
"Preset names", "Kit settings", "Every public export is documented and nameable", "Design tokens", "Sizing",
"Layers", "Panel labels", "Numeric text", "Font families", "Appearance props"),
`packages/react/src/useVisibleRaf.ts`, `packages/registry/src/signals/after.ts`, `scripts/check-frame-loops.mjs`,
`scripts/check-timers.ts`, `packages/core/src/domains/chrome-caps/types.ts` (`ChromeId`),
`packages/theme/src/numeric.module.css`, `packages/ui/src/components/DataGrid/DataGrid.module.css`,
`packages/ui/src/components/DetailList/DetailList.module.css`, and the
exported names of `packages/*/src` for the function shapes (2026-12-12).
