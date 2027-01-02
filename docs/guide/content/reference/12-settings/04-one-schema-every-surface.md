---
packages: [ui, prefs, prefs-schema]
---

# 12.4 One schema, every surface

A **params surface** is any component that draws a prefs schema as controls and writes the edits somewhere: an
app's preferences form, an action's settings, the tool options bar, the inspector over the selection, a bar or a
menu built from a group, and a lab's control panel. Each takes a `PrefGroup` (or a `PrefSection`) and reads and
writes its leaves through a `PrefsSource`, and every one of them draws a leaf through the same switch from its kind to
a control, so a leaf declared once looks and behaves the same wherever it is mounted. Surfaces differ in three
things only: how they lay groups out, when a live control writes, and which control a boolean or an enum gets.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/prefs-schema` | `PrefGroup`, `PrefSection`, `PrefLeaf`, and `pref`, the builder every surface's schema is written with. | None. Its tier is `base`. |
| `@weasel-js/prefs` | Re-exports the schema types; `PrefsSource`, `createValuesSource`, `createSelectionSource`, and `nestPrefValues`. `@weasel-js/prefs/react` adds `usePrefsState`, whose `form` spreads onto `PrefsForm`. | None at the root; the `react` subpath needs `react`, an optional peer (`>=18`). |
| `@weasel-js/ui` | Every surface below from its root, and each family from `@weasel-js/ui/components/<Name>`: `Prefs`, `PrefsBar`, `ToolOptionsBar`, `ActionSettings`, `PanelCells`, `Properties`, and `PrefsSource`, which only that subpath carries. | `react` and `react-dom` (`>=18`) are required peers. |
| `@weasel-js/ui-canvas` | `SelectionPanel` and `LastOperationPanel`. | React, with `@weasel-js/core`, `@weasel-js/editing`, and `@weasel-js/guides` as required peers. |
| `@weasel-js/labkit` | `ControlPanel`, `resolveConfigSchema`, `useResolvedConfig`, and `prefsFromConfig` from the root; `ControlPanel` also from `@weasel-js/labkit/controls`. | `react` and `react-dom` (`^19.0.0`), with `@weasel-js/core`. |
| `@weasel-js/theme/prefs` | `themePrefsSchema` and the bridge back to a theme. | None; the root `@weasel-js/theme` never loads prefs. |

Neighbors: what a schema is, its kinds, groups, `as`, and conditions are [§12.1](01-schemas.md); stores, sources,
and the React hooks over a store are [§12.2](02-stores.md); the kit settings that tune every surface's write policy
are [§12.3](03-kit-settings.md); editing a schema in a form is
[§12.5](05-editing-a-schema.md). An action's `params` and `settings` are
[§5.3](../05-input/03-actions.md); the last operation, [§6.16](../06-editing/16-the-last-operation.md); tool options,
[§5.12](../05-input/12-tools.md#tool-options) and [§6.15](../06-editing/15-brushes-and-tool-options.md). The UI kit
and its holds are [§11.1](../11-app-chrome/01-the-ui-kit.md), themes [§11.3](../11-app-chrome/03-themes.md), menus
[§11.5](../11-app-chrome/05-menus.md), and `SelectionPanel` [§11.7](../11-app-chrome/07-components-bound-to-a-scene.md).
Labs are [§13.2](../13-app-frames/02-labs.md). The guide teaches this in
[Chapter 21](../../21-one-schema-every-surface.md).

## What every surface shares { .react }

**A source per surface.** A surface builds one `PrefsSource` over what it edits and hands it down with the
`PrefsSource` component; `usePrefsSource()` reads it and throws `usePrefsSource: no <PrefsSource> above this
component` where none is mounted. `PrefsForm` builds its source from `values` and `onChange` with
`useValuesSource(schema, values, onChange, options?)`, which is `createValuesSource` memoized on its inputs;
`useSelectionSource(input)` is `createSelectionSource` built fresh each render, since a selection's values change with
every edit. What a source answers is [§12.2](02-stores.md#sources).

**Renderers.** Every surface takes `renderers`, a `Record<string, LeafRenderer>` keyed by a leaf's path or by its
kind. A path is looked up before a kind, so a path key overrides one leaf and a kind key overrides every leaf of that
kind, built-in kinds included. A renderer answering `null` collapses the leaf.

| `LeafRenderer` member | Meaning |
|---|---|
| `(ctx: LeafContext) => ReactNode` | Draws the control, or for a row renderer the whole row. |
| `group` | `boolean`, or a function of `ctx`: the control is several, or one a `<label>` may not wrap, so its row is a group and each control names itself. |
| `wide` | The control takes the row's whole width, its label above it. |

`LeafContext<T>` extends the source's `LeafReading<T>` with what a renderer needs: `path` (dotted from the surface's
root), `pref`, `source`, `disabled`, `hidden`, `active`, `setValue`, `setValueAt`, `update`, `drafts`, `setAuto`,
`reset` (absent while the leaf already is as a reset leaves it), `values` (the whole tree, absent over a selection),
`unset`, `siblings`, `mixedAt`, `disabledAt`, `entryAt`, `fields`, `settles`, `textWaitMs`, `changed`, `error`,
`selectionKey`, and `inherit`.

- **`unset` means show nothing.** Where the targets agree on holding nothing, a control must not draw its default:
  the next edit would write that default back.
- **`drafts` keeps a drag out of undo.** Its `setValue` and `update` write the values an edit passes through; the
  plain `setValue` that ends the edit records one step, and `drafts.cancel` puts back what the drafts wrote. It is
  absent on a surface with no drafts.

### When a surface writes

`ParamsSurface` is `'form'`, `'panel'`, or `'lab'`. A live control (`LiveControl`: `'number'`, `'slider'`,
`'string'`, `'color'`) either writes only the value an edit settles on, or writes as it changes.

| Surface | Drawn by | Settles `number` | `slider` | `string` | `color` | Text waits (`PARAMS_TEXT_WAIT_MS`) |
|---|---|---|---|---|---|---|
| `form` | `PrefsForm`, `PrefControl` | yes | yes | yes | yes | 0 ms |
| `panel` | `SelectionPanel`, `PrefsBar` | yes | no | yes | yes | 0 ms |
| `lab` | `ControlPanel` | no | no | no | no | 150 ms |

A form stores settings, so every typed field writes when it settles: on blur, on Enter, or once typing has paused for
800 ms. The `typing.settleWhenIdle` and `typing.idleMs` kit settings turn the pause off or change it. A panel edits a
scene, where every write is an undo step, so a typed field settles there too while a slider stays live and its drag is
one step through drafts. A lab follows every change.

`useParamsPolicy(surface)` is the policy as a surface reads it: each `params.<surface>.textWaitMs` and
`params.<surface>.settles.<control>` kit setting a provider sets, else `PARAMS_SETTLES` and `PARAMS_TEXT_WAIT_MS`
([§12.3](03-kit-settings.md)). It returns `{ textWaitMs, settles }`.

| Function | Returns |
|---|---|
| `liveControl(field)` | The `LiveControl` a `PropertyControlProps` draws, or `null` for one that writes once per edit. |
| `withCommitPolicy(field, surface, settles?, textWaitMs?)` | `field` writing as the surface says: a settled control loses `onInput`; a live one writes through `onInput`, else `onChange`, text waiting `textWaitMs`. |
| `withDrafts(field, drafts, surface, settles?, cancel?)` | Where the surface leaves `field` live, `field` with `onInput` set to `drafts`' writer, so the values on the way go to drafts and the settled one through `onChange`. Otherwise `field` unchanged. |

### Which control a leaf gets

`PARAMS_CONTROLS` is the one place a form, a panel, and a lab differ over a leaf's control (`SurfaceControls`):

| Surface | `flag` (a boolean naming no control) | `flagToggle` | `openSlider` | `enumAsAsked` |
|---|---|---|---|---|
| `form` | `'checkbox'` | yes | yes | yes |
| `panel` | `'switch'` | yes | yes | yes |
| `lab` | `'checkbox'` | no | yes | yes |

`flagToggle` false draws a boolean asking for `toggle` as the surface's `flag`. `openSlider` false types a number
whose range is missing an end rather than drawing a slider that runs 100 past the end it has. `enumAsAsked` false
draws `radio` as `toggle`'s segments and `menu` as a select. `withSurfaceControl(field, surface)` applies those three;
`withRowControl(field, surface)` gives a boolean naming no control the surface's `flag`.

Where a control is drawn (`ControlForm`: `'row'`, `'bar'`, `'palette'`, `'popover'`, `'menu'`) can also replace an
enum's control, through `PARAMS_ENUM_PLACES`: on a bar, a palette, or in a menu, `radio` becomes `toggle`, since a
radio column does not fit one line; in a popover, `select` and `menu` become `radio`, since a popup inside a popup is
refused. `enumControlAt(control, form)` answers it; an enum naming no control asks for `select`.

## App preferences { .react }

`PrefsForm` draws a whole schema. It takes a nested value tree and reports each edit by its leaf's dotted path; edits
apply live, with no dirty or commit state, and persistence is the owner's. `usePrefsState(store).form` is every prop
it needs from a store, to spread on: `<PrefsForm {...form} />` ([§12.2](02-stores.md#react)).

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `schema` | `PrefGroup` | required | The root. A root drawn `as: 'bar'` makes the form one bar, whatever `layout` says. |
| `values` | `unknown` | none | Nested as the schema is. Sparse: a missing leaf shows its `default`. |
| `onChange` | `(path, value) => void` | required | One leaf's edit. |
| `layout` | `PrefsLayout` | `'columns'` | Below. |
| `orientation` | `BarOrientation` | `'horizontal'` | Which way a root drawn `as: 'bar'` runs. |
| `renderers` | `Record<string, LeafRenderer>` | none | [Above](#what-every-surface-shares). A key matching no path or kind warns in development. |
| `filterable` | `boolean` | `false` | A filter field that narrows the form to matching leaves. |
| `rowsAcross` | `1 | 2` | `1` | Rail and list layouts. At 2, a block leaf, an object leaf, a leaf holding a list, and a group span both. |
| `section`, `defaultSection`, `onSectionChange` | `string` | the first page | Rail layout: the open page, controlled or not. |
| `foldable` | `boolean` | `false` | Rail layout: each entry folds its nested ones away until the open page is under it. |
| `resizableRail`, `railWidth`, `onRailWidthChange` | | 176 px | Rail layout: a drag handle beside the rail, its width, and the width a drag settles on, once per drag. |
| `auto`, `onAutoChange`, `canInherit`, `inheritHint` | | none | Auto leaves: drawn dimmed at the resolved value in `values`; a label toggle pins and unpins one that declares `auto`. |
| `onReset`, `isAtReset` | | leaf by leaf | A store's `reset` and `isAtReset`. Unset, the form resets through `onAutoChange` and `onChange`. |
| `mixed` | `ReadonlySet<string>` | none | Paths whose values disagree, drawn mixed. Under a named object leaf, each field is written at its own path. |
| `scopes`, `onChangeAt` | | none | Split rows for a scoped pref: what `store.scopes()` holds, and the edit of one selector's value. |
| `changed`, `errors` | | none | Rows marked changed, and an alert under a row, by path. |
| `disabledPaths` | `ReadonlySet<string>` | none | Disabled beside what the schema's own `enableIf`s disable. |
| `over` | `PrefGroup | PrefSection` | `schema` | The schema `alias` leaves point into. |
| `fields` | `readonly PrefFieldChoice[]` | this schema's | The fields a `field` leaf may name. |
| `showHidden`, `markHidden`, `showEmpty` | `boolean` | `false` | Reveal `hidden` leaves; draw what a `showIf` hides, dimmed under a badge; draw groups holding no leaves. |
| `selected`, `onSelect`, `drop` | | none | Marking rows, reporting presses, and drawing a drag in progress: for a schema editor ([§12.5](05-editing-a-schema.md)). |
| `disabled`, `readOnly` | `HoldProps` | none | Hold every control ([§11.1](../11-app-chrome/01-the-ui-kit.md)). |

| `layout` | Draws |
|---|---|
| `'columns'` | Each top-level group in a panel column of its own; a run of `tab` groups shares one. Overflows sideways past two groups. |
| `'rail'` | A navigation rail beside one page at a time. A top-level group is a page; a group nested in one is a section of that page with no rail entry, unless it is `as: 'page'`. |
| `'list'` | The root's children down one column with no panel around them, nested groups as sub-panels: for a form that is a whole pane already. |

`PrefsDialog` is `Dialog` around `PrefsForm`, taking all of its props plus `open` (ignored when `inline`), `inline`,
`onOpenChange` (wired, the dialog draws its close button), `title` (default the schema's `name`), `headerExtra` (chrome
at the end of the title row), `footer`, and `dialogClassName`. It stages nothing: there is no OK or Cancel. Its doc
comment recommends `layout="rail"`, since columns wrap sideways past two groups in a dialog's width.

The rail layout's parts are exported for a surface that lays one out itself. `PrefsRail({ items, section, onOpen,
'aria-label', header?, showCounts?, foldable?, dropInto?, hidden? })` draws the entries `prefRailItems(root)` lists
(`PrefRailItem`: `path`, `name`, `depth`, `matches`, `passes?`), the open one `aria-current="page"`. `PrefsPane({ ctx,
group, path, scrollRef, pageKey?, schemaGroup? })` draws one page from the form's walk context (`WalkCtx`) and draws
no panel unless a group asks for one. `PrefControl({ pref, path?, value, values?, onChange, renderers?, fields?,
disabled?, disabledAt?, entryAt? })` is one leaf's control with no row, under the `form` policy, for a surface laying
out its own rows; `renderPrefControl(ctx, renderers, siblings?, surface?)` is the same from a `LeafContext`.

## Action params and the last operation { .react }

An action carries a schema in two places ([§5.3](../05-input/03-actions.md#params-tunings-and-the-last-operation)):
`params`, the form of one run, and `settings` (`ActionSettings`: `{ schema, read(deps), params? }`), a form whose
every change runs the action.

| Surface | Draws | Reads | Writes |
|---|---|---|---|
| `LastOperationPanel` (ui-canvas) | A `PrefsForm` in `list` layout ([§6.16](../06-editing/16-the-last-operation.md#lastoperationpanel)). | `LastOperation`'s `schema`, and its `values` nested with `nestPrefValues`. | `store.adjust({ [path]: value })`, which reruns the operation. |
| `ActionSettingsPopover` | The action's button; pressing it opens a `PrefsForm` in `list` layout in a popover under it, drawn as a `'popover'` form. | `useActionSettings(item)`. | Its `onChange`. |
| `CommandPalette` | An entry with settings opens a `PrefsDialog` in `list` layout once the palette closes, titled with the schema's name or `actionItemTitle(item)`. | `useActionSettings(item)`. | Its `onChange`. |

`useActionSettings(item)` is the one place a surface reads an action's settings. It answers an `ActionSettingsForm`,
`{ schema, values, mixed, onChange }`, or `null` for an action with none, re-read whenever the action's deps change.
`values` keeps its identity while a new read is deeply equal to the last. `onChange` builds params with
`actionSettingsParams(settings, path, value, item.params)` and runs the action with them: `trigger` for an immediate
action; for an ongoing one, `begin(...)` and at once `end('commit')`, so the change is one run and one undo step.
`ActionSettingsPopover` is disabled as the action is, so a form with nothing to edit never opens, and closes for good
when the action goes away.

## Tool options { .react }

`ToolOptionsBar` is the strip above the workspace for the active tool's options: a `PrefsBar` framed as a `'band'`,
led by `label`, whose labels shorten together before it scrolls.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `label` | `string` | none | The bar's lead and its accessible name, `'Tool options'` without one. A label alone draws nothing. |
| `schema` | `PrefGroup` | none | The tool's options (`ToolDef.options.prefs`). |
| `values` | `Readonly<Record<string, unknown>>` | none | Each leaf's value by dotted path. A path with no entry shows its default. |
| `onChange` | `(path, value) => void` | none | An edit, at the path the leaf was declared at. |
| `mixed`, `renderers`, `over` | | none | As `PrefsBar`'s. |
| `children` | `ReactNode` | none | Cells after the options, for a tenant that is no tool's options. |
| `size`, `disabled`, `readOnly`, `className` | | none | `ControlSizeProps`, `HoldProps`, and a class. |

- **Nothing to show renders nothing.** With neither `schema` nor children it returns `null`, so a host's row collapses
  while no tool has options.
- **Children keep their state** as a tool with options comes and goes: both cases render the same component type.

`ActiveToolOptionsBar` follows a tool. It takes `ToolOptionsBar`'s props less `label`, `schema`, `values`,
`onChange`, `mixed`, and `over`, plus `tool` (default the active tool of `tools`), `tools` (default the scoped
canvas's, through `useScopedTools`; `null` for none), and `values`, the `ToolOptionValues` the host passes as
`<SceneCanvas toolOptionValues>`. It labels the bar with the tool's `presentation.label`, draws `options.prefs` over
`useToolOptionParams(tool, values)`, and writes each edit with `setToolOption`, so an option shared with other tools
moves for all of them ([§5.12](../05-input/12-tools.md#tool-options)).

## Node properties { .react }

`SelectionPanel` (ui-canvas) is the inspector: each selected node's kind names a `PrefSection` from the canvas's
`NodePropertiesEntry` list (default `inferredNodeProperties`), drawn by ui's panel engine
(`@weasel-js/ui/components/PanelCells`: `panelSource`, `panelSections`) with the nodes as its records. It writes
through the scene (`setPose`, `update`, `setClip`, `setUnits`), one batch per committed edit, under the `panel`
policy. Its props, mixed values, and what each path writes are [§11.7](../11-app-chrome/07-components-bound-to-a-scene.md#selectionpanel).

`PropertyPanel` takes no schema. It is the titled panel a surface's rows sit in (`title`, `motif`, `actions`,
`selectable`, `children`, and the collapse, metric, and appearance props); labkit's `ControlPanel` draws in one.

## Menus and bars

A group's `as` ([§12.1](01-schemas.md#groups-and-sections)) says how it is drawn, and two of its values make a
group into chrome rather than a block of rows:

| Group | In a form | On a bar | In a menu |
|---|---|---|---|
| `as: 'bar'` | Its leaves on one framed `Bar` line, with no heading; a `page`, `tab`, or `panel` inside it opens from a button. As the form's root, the whole form is that one bar. | A run set off by dividers. | |
| `as: 'menu'` | A titled box (`prefDrawsAsBox` is true for `panel` and `menu`). | A `BarMenu` button. | A submenu ([§11.5](../11-app-chrome/05-menus.md#a-menu-holds-no-code)). |

`PrefsBar` draws a schema as a `Bar`: each leaf in its bar form, actions as buttons, in the group's order, then its
own children. It takes `Bar`'s props less `children` and `keysOf`, plus `schema`, `values` (by dotted path; a path
with no entry reads the part of an entry above it that the rest of the path names, else the leaf's default),
`onChange`, `mixed`, `renderers`, `over`, and `children`. `lead`, `icon`, and `overflow` default to the schema's own.
It draws no frame unless `framed`, and writes under the `panel` policy.

| A child of the bar's group | Drawn as |
|---|---|
| A leaf | A cell; a run of neighboring flags is fused into one. A `separator` leaf is a divider. |
| A `section`, a nested `bar`, a `fragment`, or a group with no `as` | A run between dividers. |
| A `page`, `tab`, or `panel` | A button opening it in a popover (`opensFromBar(as)`), its leaves as labeled rows. |
| A `menu` | A `BarMenu`. |

`BarMenu` is a button opening the group as the DOM menu the context-menu host draws: actions as items, flags as
checked items, choices as radio rows, and nested groups as submenus. The group is resolved by `resolveSchemaMenu` each
time it opens, so it shows what holds then. A menu has no mixed state: a mixed path reads as holding nothing. Its rows
are resolved without the conditions of the groups above it, so a disabled group's button is disabled and opens
nothing.

## Lab controls { .react }

labkit's `ControlPanel` draws an instrument's config. Its `schema` is a `ResolvedConfig`, whose `group` is a
`PrefGroup` in which a leaf's dotted path is the path its value is written at, so `ControlPanel` and `PrefsForm`
address a leaf identically. `resolveConfigSchema(schema, rules?, over?)` makes one from an `f.schema` config, running
each leaf through the lab's rules and then labkit's own; `useConfigSchema(instrument)` does it for an instrument.

| From | Into a config |
|---|---|
| A `PrefSection` | `f.prefs` (`configFromPrefs(section, { over? })`). |
| A `ParamShape` ([§12.1](01-schemas.md#params)) | `f.params` (`configFromParams(params, { defaults? })`). |
| A `ResolvedConfig`, back | `prefsFromConfig(resolved)`, a `PrefSection` the schema editor opens and `f.prefs` reads back. |

It reads `config` and writes through `setConfig(path, value)`: a dotted path for a leaf inside an `f.group`, the bare
key at the root. A `.resettable()` group's reset is one write of the group's whole value at its own path, and a reset
of the whole panel writes the whole config at `''`. A setting outside the group that one of its aliases shows is reset
too, by a write at its own path. Where a reset makes several writes, `setConfigs(writes)` hears them as one list of
`{ path, value }`, to land as one undo step; without it, each is a `setConfig`. With `draftConfig`, the values an edit passes through go there and
`setConfig` hears only the settled value; without it, a typed field writes only on Enter or blur and a slider as it
moves. Its source is `createLabConfigSource` (`useLabConfigSource`). Its rows draw under the `lab` policy. The rest of
its props (`pack`, `layout`, `motif`, `collapse`, and the matrix and dialog rows) belong to
[§13.2](../13-app-frames/02-labs.md).

## Themes

A theme is a prefs schema too. `themePrefsSchema(theme)` (from `@weasel-js/theme/prefs`) is a `PrefGroup` with an
`enum` per axis under `axis` and a resettable page per token group, each token a leaf scoped by the axes its value
differs along. Draw it with any surface: `themePrefsValues(store, base)` answers the `{ values, scopes }` a
`PrefsForm` takes, and `themeFromPrefs(store, base, name?)` turns what was written back into a theme. The bridge and
its rules are [§11.3](../11-app-chrome/03-themes.md#a-theme-as-a-prefs-schema).

## Feature settings

A feature that has settings exports them as a group for an app to mount in its own schema at any key, and types its
options from the group's values. Each one's conditions read `from: 'group'`, so they hold wherever it is mounted.

| Schema | Package | Group name | Leaves (default) | Values type | Read by |
|---|---|---|---|---|---|
| `pageGridSchema` | `@weasel-js/editor` | `Grid` | `visible` (`false`); `spacing` (`20`, 4 to 288 step 4, a slider, shown while `visible` or `snap`); `accentEvery` (`5`, 1 to 20, shown while `visible`); `snap` (`false`) | `PageGridSettings` | `usePageGrid({ ...settings, page, background })`, which returns `{ layer, source }`: the grid layer while `visible`, the snap source while `snap`. |
| `rulersSchema` | `@weasel-js/guides` | `Rulers` | `visible` (`false`) | `RulersSettings` | `useEditorRulers({ settings, setSettings, root, ... })` in `@weasel-js/editor`. |
| `pathEditAidsSchema` | `@weasel-js/path-tools` | `Path editing` | `direction`, `comb`, `poise` (`false`); `fillets` (`true`) | `PathEditAids` | `pathEditAidsVisibility(aids)`, the `VisibilityRules` for a canvas's `chromeVisibility`; `PATH_EDIT_AID_CHROME_IDS` names each aid's chrome id. |

```tsx
import { pageGridSchema, usePageGrid } from '@weasel-js/editor';
import { pref } from '@weasel-js/prefs';
import { usePrefGroup, usePrefsState, usePrefsStore } from '@weasel-js/prefs/react';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';

const SCHEMA = pref.group('Preferences', { grid: pageGridSchema });

const store = usePrefsStore(SCHEMA, { storage, prefix: 'app.' });
const { form } = usePrefsState(store);
const [grid] = usePrefGroup(store, 'grid');
const { layer, source } = usePageGrid({ ...grid, page, background: '#ffffff' });
// <PrefsForm layout="list" {...form} /> and the canvas read the one definition.
```

`rulersSchema` and `pathEditAidsSchema` import `pref` from `@weasel-js/prefs-schema`; `pageGridSchema` from
`@weasel-js/prefs`. A schema needs no React, but each package does through its peers, `usePageGrid` shares
`pageGridSchema`'s module, and `pathEditAidsSchema`'s module imports values from `@weasel-js/core`. The placement aids the first two drive are
[§6.11](../06-editing/11-placement-aids.md).

## Shared label styles

Labels on every params surface (`PropertyPanel`, `Prefs`, `SelectionPanel`, and labkit's `ControlPanel`) take their
size, case, tracking, alignment, and width from custom properties. They are theme override hooks, declared in
`packages/theme/src/hooks/panels.ts`: no rule declares them, and each label reads its default as a `var()` fallback, so one set on any
ancestor reaches every label below it with nothing to outrank.

| Property | Default | Reaches |
|---|---|---|
| `--wzl-params-text-size` | `var(--wzl-font-size-sm)` | A row's label and its value, at one size. A row sets `--wzl-field-font-size` from it, which every text-drawing control reads before its own size. |
| `--wzl-params-label-case` | `uppercase` | The `text-transform` of every label and title. |
| `--wzl-params-label-tracking` | `var(--wzl-tracking-wide)` | Every label and title: rows and a stanced `PropertyPanel`'s title take `--wzl-tracking-wide`, group titles `--wzl-tracking-wider`. A `PropertyPanel` with no stance titles itself by `--wzl-panel-title-tracking`. |
| `--wzl-params-label-align` | `start` | Row labels. Does nothing until a width gives the label room. |
| `--wzl-params-label-width` | `auto` | Row labels beside their control. A `Prefs` rail layout's row takes up to 240 px. |

The win9x and mac-classic themes set `params-label-case` to `none` and `params-label-tracking` to `0`. Two more
hooks size the form itself: `--wzl-prefs-rail-width` (`176px`) and `--wzl-prefs-column-width` (`300px`). The rules
for a mark drawn smaller than its value on purpose (`data-wzl-subordinate`) are in `docs/conventions.md`, "Panel
labels".

## Every surface

All of these are React components; the schemas they draw, and `PrefsSource`, need no React.

| Surface | Component | Package | Reads | Writes |
|---|---|---|---|---|
| App preferences | `PrefsForm`, `PrefsDialog` | `ui` | A `PrefGroup` and a nested value tree, often `usePrefsState(store).form`. | `onChange(path, value)`; the store, when spread from `form`. |
| The last operation | `LastOperationPanel` | `ui-canvas` | The `LastOperationStore` in scope. | `adjust`, which reruns the action. |
| Action settings | `ActionSettingsPopover`, `CommandPalette` | `ui` | `ActionSettings.read(deps)`, through `useActionSettings`. | Runs the action with `actionSettingsParams`. |
| Tool options | `ToolOptionsBar`, `ActiveToolOptionsBar` | `ui` | A tool's `options.prefs` over `ToolOptionValues`. | `setToolOption`, into the tool's slot or a shared one. |
| Node properties | `SelectionPanel` | `ui-canvas` | Each kind's `NodePropertiesEntry` schema, over the selected nodes. | The scene, one batch per commit. |
| Bars | `PrefsBar` | `ui` | A `PrefGroup` and values by dotted path. | `onChange(path, value)`. |
| Menus | `BarMenu`, the context menu | `ui`, `routing` | A group drawn `as: 'menu'`, resolved by `resolveSchemaMenu`. | Its sources' `onChange`; actions run. |
| Lab controls | `ControlPanel` | `labkit` | A `ResolvedConfig` and `config`. | `setConfig`, `draftConfig` while an edit is under way, and `setConfigs` for a reset of several. |
| Themes | any of the above | `theme` | `themePrefsSchema(theme)` and `themePrefsValues(store, base)`. | A prefs store, which `themeFromPrefs` reads back. |
| Feature settings | any of the above | `editor`, `guides`, `path-tools` | A group mounted in the app's schema. | The app's store; the feature reads its values. |

## Read from

In `packages/ui/src/components/Prefs/`: `index.ts`, `PrefsForm.tsx`, `PrefsDialog.tsx`, `PrefsPane.tsx`
(`paneChildren`, `PaneBar`), `PrefsRail.tsx`, `BarRootLayout.tsx`, `PrefControl.tsx`, `commitPolicy.ts`,
`useParamsPolicy.ts`, `surfaceControls.ts`, the head of `renderLeaf.tsx`, `prefField.tsx` (its use of the policy),
`schema.ts` (`PrefRailItem`, `prefRailItems`), `splitRows.ts` (`PrefSplitProps`), and `PrefsRow.tsx`
(`renderPrefControl`); in `packages/ui/src/components/`: `PrefsSource/` (`index.ts`, `PrefsSource.tsx`, `hooks.ts`,
`types.ts`, `rendererOf.ts`), `PrefsBar/` (`index.ts`, `PrefsBar.tsx`, `barNodes.tsx`, `barValues.ts`),
`ToolOptionsBar/` (`ToolOptionsBar.tsx`, `ActiveToolOptionsBar.tsx`), `ActionSettings/` (`index.ts`,
`useActionSettings.ts`, `ActionSettingsPopover.tsx`), `CommandPalette/CommandPalette.tsx` (its settings dialog),
`Bar/menus/BarMenu.tsx` and `Bar/index.ts`, `PanelCells/index.ts`, `Properties/panel/PropertyPanel.tsx` and `Properties/index.ts`;
`packages/ui/src/index.ts`, `src/kitSettings.ts` (the `params` area), `package.json`, and `README.md`;
`packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.tsx` and the policy and source lines of
`components/inspector/SelectionPanel/SelectionPanel.tsx`; in `packages/labkit/src/`: `controls/index.ts`,
`controls/ControlPanel.tsx` (its props), `controls/labSource.ts`, `config/resolve.ts`, `config/fromPrefs.ts`,
`config/toPrefs.ts`, `config/params.ts`, `config/builder.ts` (`f.prefs`, `f.params`), `config/types.ts`
(`ResolvedConfig`), `config/useConfigSchema.ts`, and `index.ts`; `packages/theme/src/prefs.ts`,
`prefs/schema.ts` (`themePrefsSchema`), `hooks/panels.ts`, and `themes/win9x.theme.json` and
`themes/mac-classic.theme.json`; `packages/editor/src/usePageGrid.ts` and `useEditorRulers.ts`;
`packages/guides/src/rulers/settings.ts`; `packages/path-tools/src/pathEdit/aidSettings.ts`;
`packages/prefs/prefs/src/hooks.ts` (`PrefsFormBinding`); the `package.json` of `prefs`, `prefs-schema`, `ui-canvas`,
`labkit`, `theme`, `editor`, `guides`, and `path-tools`; `apps/site/demos/PageGridDemo.tsx`; and
`docs/conventions.md`, "Panel labels" (2026-12-13).

Not yet covered here, and still to be read from the source: how `renderLeaf.tsx` maps each built-in kind to its
control on each `ControlForm`, and `PrefsForm`'s selection and drop props for a schema editor (`selection.ts`,
`drop.ts`, `dropTarget.ts`).
