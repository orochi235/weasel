---
packages: [ui]
react: true
---

# 11.1 The UI kit

`@weasel-js/ui` is weasel's component kit: the controls, panels, bars, overlays, and editors an app's chrome is
built from, with no dependency on a weasel canvas. Under the components sit systems every one of them shares:
appearance props, motifs, sizing, holds, fields, the edit protocol, focus, portals, locale, labels that shorten,
and drag and drop. The components bound to a scene (`SelectionPanel`, rulers over a canvas, scene layer lists) are
`@weasel-js/ui-canvas`, [§11.7](07-components-bound-to-a-scene.md).

The package is React throughout. `react` and `react-dom` (18 or later) are required peers, and so is
`@weasel-js/animator`, whose keyframe types and easing the curve editor, `Timeline`, and `Transport` read. It does
not depend on `@weasel-js/core`. Two stylesheets are required: `@weasel-js/theme/tokens.css` for the design tokens,
and `@weasel-js/ui/style.css` for the components' own styles.

| Import | Carries |
|---|---|
| `@weasel-js/ui` | Every component and shared system below. |
| `@weasel-js/ui/components/<Name>` | One component directory, or a family (`components/Prefs` holds `PrefsForm` and `PrefsDialog`; `components/Properties` holds `PropertyPanel`, `PropertyField`, and `PropertyRow`), so a bundle holds only what it imports. `components/MotifFrame` alone exports the motif factories by their bare names. |
| `@weasel-js/ui/components/Badge/geometry` | The radius profiles behind `Badge`'s polar bases, for drawing one of their curves outside a badge. |
| `@weasel-js/ui/appearance` | `useAppearance`, `tintSource`, `useTintColorCss`, and the appearance types. |
| `@weasel-js/ui/portal-host` | The portal systems under "Portals" below. |
| `@weasel-js/ui/kit-settings` | `uiKitSettingsSchema` and `HISTORY_COALESCE_MS`. |
| `@weasel-js/ui/roving-tab-index` | `useRovingTabIndex` and `rovingTarget`. |
| `@weasel-js/ui/scroll-spy` | `useScrollSpy` and `pickActiveSection`. |
| `@weasel-js/ui/reveal-in-box` | `revealInBox`, which scrolls one box to show a row and leaves everything around the box where it is. |
| `@weasel-js/ui/focus-scope` | `createDomFocusScope`. |
| `@weasel-js/ui/field-locale` | `I18nProvider` and `useFieldLocale`. |
| `@weasel-js/ui/paint-gradient-track` | `paintGradientTrack`, which draws a slider track from a gradient. |
| `@weasel-js/ui/icons` | The package's own icon table, under the `ui` namespace. |
| `@weasel-js/ui/style.css` | The bundled component styles. |

Components that draw glyphs look them up by name in the icon registry, so an app mounts an
`IconRegistryProvider` at its root; icons are [§11.4](04-icons.md). The
headless state and key handling under these components is [§11.2](02-headless-behavior.md),
themes and tokens [§11.3](03-themes.md), the headless menu model
[§11.5](05-menus.md), widgets drawn on the canvas [§11.6](06-widgets-on-the-canvas.md),
and the settings surfaces' shared schema [§12.4](../12-settings/04-one-schema-every-surface.md). The generic React
pieces the kit builds on are [§2.7](../02-foundations/07-shared-react-pieces.md), a context menu opened from a
canvas is [§5.21](../05-input/21-menus-on-a-canvas.md), and keymaps and shortcut text are
[§5.11](../05-input/11-keymaps.md).

## Appearance props

```tsx
<Button grade="danger" onClick={remove}>Delete</Button>
<Button variant="solid" stance="confirm" type="submit">Save</Button>
```

Four props set how a component looks. Each is a hint: a component decides what it draws from it, and one that
draws nothing from an axis still accepts it.

| `AppearanceProps` | Says | Values | Reaches inside |
|---|---|---|---|
| `stance` | The angle it comes from. | `Stance`: `clarify`, `aside`, `advanced`, `debug`, `preview`, `confirm`, `cancel` | Yes, through the slot values a surface sets. |
| `grade` | How serious, or how good. | `Grade`: `info`, `success`, `warn`, `danger` | No. |
| `emphasis` | How loudly it reads. | `Emphasis`: `high`, `low`; unset is normal | Yes, as `--wzl-emphasis-fg`. |
| `tint` | An exact color. | An index into the theme's tint list (wrapping), or a `ColorSource` | No. |

`useAppearance(props)` returns the `AppearanceAttrs` a component spreads on its root: `data-stance`,
`data-grade`, `data-emphasis`, and `data-tint`, with `--wzl-tint`, `--wzl-grade`, and `--wzl-emphasis-fg` in
`style`. With all four props unset it returns `{}`. `tintSource(tint)` turns a numeric tint into a color source
naming the theme's tint list, and `useTintColorCss()` returns the function that resolves a tint to CSS under the
theme in force. `GRADE_ICONS` and `EMPHASIS_ICONS` name a glyph for each value.

- **The hue is `tint ?? grade ?? stance`**, and emphasis sets how loudly it shows. A delete button is
  `grade="danger"`; there is no destructive stance.
- **`variant` says only how a component is drawn** (`Button`'s `ButtonVariant` is `solid`, `ghost`, or `link`),
  never what it means. The filled confirming button is `stance="confirm"` on a `solid` one, not a variant.
- **Grade does not recolor the controls inside a surface**, so a `danger` dialog's Cancel button stays plain. A
  tint does, and so does a stance whose theme declares an accent for it.
- **A surface joins the generated stance rules** by being listed in `packages/ui/scripts/stanceSurfaces.ts`, with
  a generated region in its stylesheet written by `npm run gen:stances` (`docs/conventions.md`, "Appearance
  props").

## Motifs

A **motif** is how a titled frame draws its title and its edge. It owns geometry only: border widths, padding,
radii, and where the title sits. Color still comes from the appearance props.

| Factory | Draws | Default for |
|---|---|---|
| `sheet()` | A raised sheet titled along the top. | A panel (`PropertyPanel`). |
| `rule()` | A title between two rules. | A group (`PropertyGroup`, a plain `MotifFrame`). |
| `divider()` | A small title trailed by a rule. | A subpanel (`Subpanel`). |
| `stereo()` | A label bar along one edge. | |
| `notch()` | The title cut into the border; renders a `<fieldset>` and `<legend>`. | |
| `tab()` | A tab holding the title. | |
| `plaque()` | The tint filling the frame. | |
| `well()` | A sunken well. | |
| `titlebar()` | A solid strip across the top; the one motif a theme repaints, through `--wzl-titlebar-*`. | |

The root barrel has them as `motifs.rule()` and so on; `@weasel-js/ui/components/MotifFrame` exports the bare names.

| Export | What it is |
|---|---|
| `MotifFrame` | A titled frame around anything, in `motif` or the default for its `kind` (a `FrameKind`: `'panel'`, `'group'`, or `'subpanel'`). Takes the appearance props. A titled frame is a `group` named by its title. |
| `DefaultMotif` | Sets the motif for each `FrameKind` below it; a kind left out keeps the one from further up. Its `named` map defines motifs a schema group asks for by name, which is how an app pairs a theme with a look. |
| `Motif` | `{ id, params, render(frame: FrameParts) }`, what a factory returns. |
| `withMotifClass(root, className)` | Adds a motif's class to `frame.root`; a custom motif spreads it on its root element. |

A motif renders the frame's root element itself, so it chooses the element as well as the layout. It reads only
colors and the title's type from the stance slots, never their border widths, because a theme's stance tokens are
tuned for one look and would erase the edge another motif is made of (`docs/conventions.md`, "Motifs").

## Sizing

| Axis | Set with | Values | Moves |
|---|---|---|---|
| Theme density | `applyTheme(el, theme, { density })` ([§11.3](03-themes.md)) | `compact`, `comfortable`, `roomy` | The pixels behind every token. |
| Control size | A control's `size`, a container's `size`, or `<ControlSizeScope size>` | `ControlSize`: `sm`, `md`; `Button` alone also takes `xs` | Which height rank a control stands at. |
| Property spacing | `spacing` on a `Properties` container | `tight`, `normal`, `loose` | One panel's gaps and padding, and its fields' height. |

A control's height is settled by its own `size`, else the nearest `ControlSizeScope`, else its default. A
container's `size` (`Bar`, `ToolGroup`, `ToolOptionsBar`, `ToolRail`, `ActionBar`) sets a scope over what it holds,
so `<Bar size="sm">` gives every control in it one height in every density. `Input`, `TextArea`, `Select`,
`NumberField`, and `UnitField`, unsized and unscoped, take the height their container gives fields
(`--wzl-field-h`) before their own default.

| Export | Signature |
|---|---|
| `useControlSize(own?, fallback?)` | `own`, else the nearest scope's, else `fallback` (default `'md'`). |
| `useControlSizeScope()` | The nearest scope's size, or `undefined` outside every scope. |
| `withControlSize(size, children)` | `children` under a scope of `size`, or of the outer scope when `size` is unset. The tree is the same either way, so a size coming or going remounts nothing. |
| `ControlSizeProps` | `{ size?: ControlSize }`, the prop a sized control or container takes. |

## Holds: disabled and read-only

| Prop (`HoldProps`) | Meaning |
|---|---|
| `disabled` | Disables it and everything inside it. `false` adds nothing: it cannot re-enable a control inside a disabled scope. |
| `disabledReason` | Why. Given, the control stays focusable and hoverable, ignores presses, and says why in its tooltip and description; without a reason anywhere it is natively disabled. |
| `readOnly` | Keeps a value visible, focusable, selectable, and copyable, and refuses changes. |
| `readOnlyReason` | Why it is read-only. |

`DisableableProps` is the first pair, for anything that is or holds a control; `ReadOnlyProps` the second, for a
value control. `<Disabled when reason>` and `<ReadOnly when reason>` (`when` defaults to `true`) hold every kit
control inside them, and on a container the props are sugar for those scopes through `holdScope(props, children)`.

| Hook | Returns |
|---|---|
| `useDisabled(own?)` | `{ disabled, reason }`. |
| `useReadOnly(own?)` | `{ readOnly, reason }`. |
| `useControlAccess(own?)` | A `ControlAccess`: `state` (`'enabled'`, `'disabled'`, or `'readOnly'`), `reachable`, and `reason`. |

- **Any enclosing scope that is on holds everything inside it**, the nearest reason wins, a control's own reason
  beats a scope's, and disabled beats read-only.
- **`reachable` is false only for a control disabled with no reason**: it leaves the tab order and shows no tooltip.
- **Tabs and disclosures read no scope**, since they move between views rather than set a value.
- **A wrapper over React Aria translates `isDisabled` and `isReadOnly` once at its boundary** and never exposes
  them.

## Fields

```tsx
<Field label="Opacity" description="Of the whole layer." output={`${v}%`}>
  <Slider min={0} max={100} thumbs={[{ value: v }]} onInput={([t]) => setV(t.value)} />
</Field>
```

`Field` lays a label, an optional value readout, a description, and an error around a control, and the control
takes its accessible name, description, and error from them.

| `FieldProps` | Default | Meaning |
|---|---|---|
| `label` | | Names the control, or with `group` the group. |
| `output` | | The current value as it reads beside the label, in equal-width digits. |
| `description` | | A line under the control, and its accessible description. |
| `error` | | Shown under the control, which it describes and marks invalid. |
| `group` | `false` | The field holds several controls, each naming itself; it becomes a `group` named by `label`. |
| `orientation` | `'stacked'` | `FieldOrientation`: `'stacked'` or `'row'`. |

`useFieldControl(own?)` returns the attributes a control's focusable element spreads to join a field. A control
that names itself (an `aria-label`, an `aria-labelledby`, or a label it draws) keeps its own name and id and still
takes the field's description and error. `fieldClasses` are the class names the field paints its slots with, for a
control laying out its own row. `PropertyRow` is a field the same way.

Every control's `ref` reaches the element focus goes to: the `<input>` for `Input`, `NumberField`, `UnitField`,
`ComboBox`, `Checkbox`, and `Switch` (the last two take `rootRef` for their `<label>`), the `<textarea>` for
`TextArea`, and the trigger `<button>` for `Select` and `MenuButton`.

## The edit protocol

Every control that edits a value continuously (a slider, a curve, gradient, mesh, or band editor, a timeline, a
color or paint field, a typed number or text field) reports an edit through the same three callbacks
(`docs/conventions.md`, "Edit callbacks").

| Callback | Means | Fires |
|---|---|---|
| `onInput(next)` | A value to preview. | Any number of times while an edit runs; never an undo step. |
| `onChange(next)` | The edit is finished. | Once per edit, with its final value; never for a canceled edit, nor for one that changed nothing. |
| `onCancel()` | The edit was abandoned. | Once, after the preview is put back; no `onChange` follows. |

- **Undo belongs on `onChange`**, so a drag is one step. A key step, a click that inserts or deletes, and an undo
  inside the control are each an edit of their own.
- **Given no `onInput`, the control draws the edit in progress itself** and drops that draft when the edit ends.
  Given `onInput`, the caller owns the preview and the control draws `value`.
- **Before `onCancel`, a control that sent anything to `onInput` sends it the value the edit began from.** Escape
  during a drag, a lost pointer, an unmount mid-drag, and Escape or unreadable text in a typed field all cancel.
- **The caller's value wins** outside an edit, so a caller that clamps or declines writes back the value it kept.
- **A value with its own name pairs `on<X>Input` with `on<X>Change`** (`ZoomControl`'s `onZoomInput`); a control
  whose element owns `onInput` as an event says `onValueInput` (`InlineRange`). `onSelect` and `onSeek` report a
  pick, not an edit, and sit outside the protocol.

`EditCallbacks<V>` is the three as a type. `useActionEdit(actionId, toParams, value)` returns them running the
ongoing action `actionId`, plus `shown`, the value to draw: `onInput` begins and moves the action, `onChange` ends
it, and `onCancel` ends it unkept, so one drag is one run and one undo step. With no action reachable, all three do
nothing, and a run still going when the control unmounts or takes another action ends unkept. Inside the kit,
`useControlEdits` runs a control's edits over ui-input's `createControlEdits`, routing's `useControlDrags` and `editRun` drive
one from a pointer, and `useTextDraft` holds the typed text of a field, which settles on blur, Enter, or a rest. Neither
`useControlEdits` nor `useTextDraft` is exported.

## Focus

| Export | What it does |
|---|---|
| `useRovingTabIndex(options?)` | The roving tab index over a container's items: one item in the tab order, arrows move among the rest, skipping disabled ones and wrapping; Home and End go to the ends. Returns `{ rootRef, onKeyDown }`, both for the container. |
| `rovingTarget(...)` | Where a key takes focus from the current item, or null. |
| `selectionRoving(model, count, enabled?)` | The roving options for a selection model's keys. |
| `tiling(count, spec)`, `tilingRoving(spec)` | A tiled layout as a CSS grid (`TilingProps`), and the roving options that walk it. |
| `createDomFocusScope(root)` | Keyboard focus inside `root` as a headless `FocusScope`, the contract a HUD widget's focus also answers. Holds no state; it reads and moves the DOM's focus. |
| `heirOf(...)` | The row that takes focus over from a removed one: the next live sibling, else the nearest above, else below. |

| `UseRovingTabIndexOptions` | Default | Meaning |
|---|---|---|
| `itemSelector` | `'button, [role="button"]'` | The items, in DOM order. A nested roving container's items are its own. |
| `orientation` | `'both'` | `RovingOrientation`: `'horizontal'`, `'vertical'`, or `'both'`. Ignored with `columns`. |
| `columns`, `lastRow`, `groupSelector` | | Lay the items out as a grid; Up and Down move a row. |
| `dir` | Computed `direction` | `RovingDirection`; under `'rtl'` Left and Right swap. |
| `disabled` | `'skip'` | `RovingDisabled`: pass over an `aria-disabled` item, or `'stop'` on it. |
| `tabStopIndex` | The last focused | The item holding the tab stop while focus is outside. |
| `onNavigate(index)` | | Before focus moves, where a selection that follows focus commits. |
| `onAction(index, event)` | | Space or Enter on an item. |

- **Callers must not render `tabIndex` on the items.** The hook writes it in the DOM, so items can come and go
  without the container re-rendering.
- **A bar of compound controls** (a number field, a select, a color field) must not use it: those controls edit
  their own value with the arrow keys.
- **With every item disabled there is no tab stop**, and the container leaves the tab order.

Lists and trees move between rows through an internal `useRowNavigation`: Up, Down, Home, and End, Shift to extend
a range, Alt+Up and Alt+Down to nudge, Enter or Space to activate, and optional tree keys, typeahead, and select
all. It is not exported.

## Portals

An overlay portals, by default, into the nearest ancestor of its own position that carries a weasel theme, so it
resolves the same `--wzl-*` tokens as the control it belongs to.

| Export | What it does |
|---|---|
| `OverlayPortalProvider` | Sets the portal container for every weasel overlay below it, and React Aria's with it. `container: null` means `document.body`. `contained` (default `false`) makes the container stand in for the viewport: a modal dims, traps focus in, and makes inert only what it holds. |
| `OverlayPortalProps` | `{ portalContainer?: Element | null }` on every overlay; wins over any provider. `null` is the body. |
| `useOverlayPortal(explicit?)` | `{ anchor, provide, container, body, ready }`. Render `anchor` in place, pass the React Aria overlay through `provide`, and render it only once `ready`. An overlay you portal yourself goes in `container`, or with none in `body`, that of the document the anchor is drawn in. |
| `useOverlayTarget(props?)` | The same for an overlay primitive (a `Popover`, a toast region) used bare. |
| `useAssignedPortalContainer(explicit?)` | The container an overlay was told to use, or `undefined` when nothing said. |
| `useContainedRoot(explicit?)` | The container a modal treats as its viewport, or null. |
| `useReactAriaPortalTarget(props?)`, `withPortalTarget(props, target)` | React Aria's portal target, and props with it replaced. |
| `nearestPortalHost(el)` | From `@weasel-js/gestures`: the nearest element that can host an overlay, or null. |

- **An overlay rendered before `ready` portals into the body**, then moves on the next render after React Aria has
  made everything outside it inert, itself included.
- **A contained container must be positioned and must not scroll**, or the modal rides its content.

## Locale

`I18nProvider` is React Aria's, re-exported from the copy the kit's fields read: `<I18nProvider locale="de-DE">`
sets every number field under it. Import it from `@weasel-js/ui` or `@weasel-js/ui/field-locale`, never from a `react-aria-components` of your own,
whose locale the fields never see. `useFieldLocale(locale?)` returns the locale a field settles on: `locale`, else
the nearest provider's, else the browser's language, else `en-US`, narrowed to one whose numbers read back as shown.
That covers `NumberField`, `UnitField`, and the number rows of the settings surfaces.

## Labels that shorten to fit

A `FitLabel` holds a label's forms, longest first, and shows the one its nearest `FitScope` picks.

| Export | Signature |
|---|---|
| `FitLabel` | `{ forms: readonly ReactNode[] }`. |
| `labelForms(name, short?)` | `[name, ...short]`, with an empty `name` left out. `name` stays the accessible name whatever shows. |
| `useFitScope(ref, { scale?, overflows?, axis? })` | Fits the labels under `ref`'s element; returns a `FitScopeValue` to hand to `FitScope`. |
| `FitScope` | `{ value: FitScopeValue }`, handing the scope to the labels beneath. |
| `useFitScale()` | The scale stage of the nearest scope that runs one, or null. |

- **Every label steps down one form together** while the element overflows, and one with fewer forms holds its
  last. The element growing past where a step was taken, or a web font loading, brings the full forms back.
- **Only the element is measured**, so its CSS holds it to its room: `overflow: hidden`, `max-inline-size: 100%`,
  and `min-inline-size: min(var(--fit-natural, 0px), 100%)` for a box sized to its content. On a
  flex line, where that floor takes a sibling's room, `data-fit-room` reads `shared`, for
  `flex-basis: var(--fit-natural)` instead. `axis: 'block'` fits a column to its height.
- **Out of forms and still overflowing**, the element carries `data-fit-spent`.
- **A nested scope steps at least as far as the outer one.** Given `scale: { min, property }`, a scope also shrinks
  type: every member prints at the smallest scale any of them needs, floored at `min`, published as `property`.
- **`Bar` and `SegmentedBar` run a scope already**, and so does `KeyBank`.

## Drag and drop

| Export | What it does |
|---|---|
| `useReorderDragList(opts)` | Drag-to-reorder for a list of rows. Returns `ReorderDragHandlers`: `rowProps(id, index)`, `containerProps` (its `ref` is required), `state`, and `nudge(id, index, delta)` for the keyboard. |
| `ReorderItem` | `{ id, label, locked? }`. A locked row is never dragged and never crossed by a drop. |
| `ReorderDragState` | `draggedIds`, `targetIndex` (null where a release would leave them in place), and `ghost`, all null when idle. |
| `DragGhost` | What follows the pointer: `children` on a raised surface at `at`, portaled to the list's nearest themed ancestor. Hidden from assistive tech and the pointer, and inert. |
| `DragGrip` | The two-column dot grip on anything dragged by a handle. `size` defaults to 16. |
| `TreeDropTarget` | `{ parentId, index }`, where a tree drop lands, `index` counted before the drag removes anything. |

| `UseReorderDragListOptions` | Default | Meaning |
|---|---|---|
| `items`, `selectedIds` | | The rows and the current selection. |
| `onReorder(ids, targetIndex)` | | The dragged ids and the drop index, measured against the pre-drag `items`. |
| `onPress(id, mods)` | | A press released without a drag. Given, the click that follows is dropped. |
| `threshold` | The `gestures.dragPx` kit setting | Pixels a press moves before the drag engages. |
| `rowSelector`, `groupSelector` | Every child is a row | Rows among other children, and wrappers whose children are rows. |
| `axis` | `'y'` | `'x'` for a row of tabs. |
| `line` | | A `ReorderLine` measuring rows along a curve instead. |

- **Dragging a selected row drags the whole selection**; any other row drags alone.
- **A drop that leaves a contiguous block where it was** does not call `onReorder`, and a drop is canceled when a
  dragged id leaves `items` mid-drag.
- **The press opens its threshold drag on the container**, not the row, so the drag outlives a row the list
  re-renders away.

## Component families

Each component's own props, slots, and keys are in its doc comment.

### Buttons and toggles

| Component | Purpose |
|---|---|
| `Button` | The standard button, `variant` `solid`, `ghost`, or `link`. `pressed` makes it stay down; `loading` shows a spinner without disabling it. |
| `ActionButton` | One action's button, drawn in the form of where it sits (a bar's cell, a menu row, a form row, a palette's tool). |
| `CycleButton` | One icon button stepping through options; shift-click steps back. |
| `Pressable` | React Aria's, re-exported: makes a non-React-Aria element, such as `Button`, the trigger an overlay's press opens. |
| `Checkbox` | A native checkbox in a `<label>`, with `indeterminate`. |
| `CheckboxGroup` | A list of checkboxes or switches holding the values that are on; Alt-click solos one. |
| `Switch` | An on/off toggle for a setting that takes effect at once. |
| `RadioGroup`, `Radio` | A set of mutually exclusive choices. |
| `SegmentedBar` | A row of buttons in one pill-shaped well; `mode` is `'single'`, `'multiple'`, `'each'`, or `'momentary'`, and `steps` takes a `Sweep`. |
| `ToggleChips` | `SegmentedBar`'s `'multiple'` mode as wrapping chips. |
| `Disclosure`, `DisclosureRow` | The twisty on a collapsible section, holding no state; the row lays it beside content. |

### Text and number inputs, sliders, and jogs

| Component | Purpose |
|---|---|
| `Input`, `TextArea` | Single- and multi-line text, wrapping React Aria's `TextField`. |
| `NumberField` | A number with stepper buttons, wrapping React Aria's. |
| `UnitField` | A number typed as text with a unit; commits on blur, Enter, or a rest, and reverts on Escape. |
| `ComboBox`, `Select` | A filterable single select, and a form select taking `options` or `SelectItem` and `SelectSection` children. |
| `TokenField` | A list edited as a wrapping row of chips. |
| `Slider` | A multi-thumb slider whose thumb list comes back whole through the edit protocol; `scale` maps values non-linearly. |
| `InlineRange` | A compact range for a property row, with no label or output. |
| `OpacityRange` | The opacity slider and its percent readout. |
| `Jog` | A transport for something counted rather than timed. |
| `ZoomControl` | Zoom as a log-scaled slider and an editable percentage. |

### Lists, trees, grids, and the layer list

| Component | Purpose |
|---|---|
| `ItemList` | The row chrome of a flat column of selectable rows; what a row means stays the caller's. |
| `Tree` | A hierarchy of rows that expand and collapse, as a WAI-ARIA `tree`. |
| `LayerList` | A drag-reorderable `Tree` of layers with selection, visibility, locking, renaming, removal, and an add palette, each on when its handler is given. |
| `DataGrid` | A sortable table; `onReorder` adds a drag-handle column, live while unsorted. `renderDetail` gives a row a detail to open; `pressExpands` opens it from anywhere on the row. |
| `DetailList`, `DetailRow` | A read-only list of labeled values, on the same label rail as a property panel. |
| `ListEditor` | One control per entry, with remove and add buttons. |
| `RailList`, `RailListBox` | A rail's entries as buttons, or as a listbox to select from. |
| `HistoryList` | An undo history; picking a row jumps there, unless it is `disabled`. |
| `EffectList` | An ordered list of effect cards, reordered by dragging a card's number or Alt+Up and Alt+Down. |

### Bars, docks, sidebars, tabs, floating panels, and resize handles

| Component | Purpose |
|---|---|
| `Bar` | A run of controls on one line; `Bar.Group`, `Bar.Spacer`, `Bar.Divider`, and `Bar.Item` arrange its cells, and a `label` makes it a `toolbar`. |
| `ToolbarDock` | Toolbars in docks around a workspace, each bar listing the docks it may sit in. A dock with `wrap` carries a row too long for it onto further lines. |
| `Sidebar` | An `<aside>` shell; width and resizing stay the caller's. |
| `SidebarPanel` | A collapsible section for a sidebar; `easeFold` runs each fold on an animator. |
| `Tabs`, `TabList`, `Tab`, `TabPanel` | A tab set wrapping React Aria's. |
| `PageTabs` | Tabs over a document's pages: rename, reorder, and add. |
| `FloatingPanel` | A draggable box that snaps to its offset parent's corners; `useFloatingPlacement` is its placement alone. |
| `ResizeHandle` | A draggable divider for a pane, below. |

### Tool palettes, tool rails, and tool option bars

| Component | Purpose |
|---|---|
| `ToolPalette` | A `ToolRail` of the registered tools, grouped by presentation group, each showing its current key. |
| `ToolRail` | Icon buttons in rule-divided runs, holding no selection. |
| `ToolGroup` | A `role="group"` of `ActionButton`s drawn as a palette's tools. |
| `ToolOptionsBar` | The strip above the workspace for a tool's options; with a `schema` it draws a `PrefsBar`. |
| `ActiveToolOptionsBar` | A `ToolOptionsBar` for a tool's own `ToolDef.options`, written back with `setToolOption`. |

### Settings surfaces

The surfaces that draw one prefs schema each in their own form; how a schema reaches each is
[§12.4](../12-settings/04-one-schema-every-surface.md).

| Component | Purpose |
|---|---|
| `PrefsForm` | A schema-driven form; `layout` is `'columns'`, `'rail'`, or `'list'`. Changes go out through `onChange`. |
| `PrefsDialog` | `Dialog` and `PrefsForm`, applying changes live with no OK or Cancel. |
| `PrefsBar` | A `Bar` drawn from a schema. |
| `PropertyPanel` | A titled panel of property rows, in `sheet()` unless told otherwise. |
| `PropertyGroup`, `Subpanel`, `PropertyList` | A bordered group of rows, a divider in a list, and the grid holding rows. |
| `PropertyField`, `PropertyRow` | A settings row whose control `kind` picks, and the frame for a control no kind covers. |
| `ActionBar` | A `Bar` of one icon button per action in a group. |
| `CommandPalette` | A dialog listing every registered action, filtered by label or tag, running the chosen one. |
| `ActionSettingsPopover` | An action's button that opens its settings form in a popover. |
| `TokenPanel` | Edits a set of design tokens by type. |
| `PrefsSource` | Hands a `PrefsSource` (`@weasel-js/prefs`) to every leaf drawn inside. |

### Overlays

| Component | Purpose |
|---|---|
| `Dialog` | A modal with a header, scrolling body, and footer; held by `open` and `onOpenChange`. |
| `Popover`, `PopoverDialog` | React Aria's popover, placed correctly inside a positioned or scaled box, and the dialog body for one. |
| `Tooltip`, `TooltipTrigger` | A tooltip with an arrow, non-interactive; the trigger opens after `TOOLTIP_DELAY_MS`. |
| `Focusable` | Makes a non-React-Aria element a `TooltipTrigger`'s trigger. |
| `Callout`, `CalloutTrigger` | An anchored callout with an arrow, and React Aria's `DialogTrigger` under the name that opens one. |
| `ToastRegion`, `toast` | The toast stack, mounted once near the root, and the call that raises one (`info` when bare). |

### Menus

The headless menu model is [§11.5](05-menus.md), and opening one from a canvas
[§5.21](../05-input/21-menus-on-a-canvas.md).

| Component | Purpose |
|---|---|
| `ContextMenuHost` | Draws the menu the nearest `ActionsProvider`'s host has open. One per app. |
| `useContextMenu` | An `onContextMenu` handler opening a menu at the pointer, or from Shift+F10 with its first row highlighted. |
| `MenuBar` | A bar of menus across the top of an app, with a desktop menu bar's keys. |
| `MenuButton` | A button opening a list and acting on the row chosen, holding no value. |
| `PathPicker` | Where the reader is in a tree of places, as the path down to it: each name on the way goes there, and the last opens the whole tree as an indented list. |
| `ShortcutSheet` | A dialog of every key bound in the actions scope, read from the live bindings. |
| `KeyCap`, `KeySequence`, `ShortcutKeys` | One key's chip, a shortcut as chips, and a shortcut as a list of actions shows it. |
| `KeyBank`, `KeyDiagram` | Keys whose legends print at one size, and a keyboard drawn from a layout. |
| `KeymapHint` | The keys of the keymap open on the canvas, in a live region. |

### Color and paint editors

| Component | Purpose |
|---|---|
| `ColorField` | A native color input and optional opacity slider, committing once per gesture. |
| `ColorModeControl` | The Auto, Light, and Dark choice. |
| `PaintField`, `PaintEditorPopover` | A whole `Paint` in a control slot, and the popover editing it. |
| `PaintInput` | A paint editor: a kind bar from the paint-kind registry over that kind's body. |
| `GradientEditor`, `GradientHandles` | A gradient's kind and stops, and its geometry as SVG handles over a canvas. |
| `MeshEditor`, `MeshHandles` | A mesh gradient's corner colors, and its geometry as handles. |
| `SwatchGrid`, `SwatchButton` | A palette of swatches that hand the app what was picked, and one swatch. |
| `SwatchStrip` | Recent colors over a preset palette. |
| `RecentColorsProvider` | Turns on recent-color recording for the pickers beneath. |
| `FillStrokeSwatch` | The active fill and stroke as one overlapping pair. |
| `RampSwatch` | A color ramp as a small strip. |
| `PatternPicker` | Tile swatches, a size switch, and a rotation field. |

### Curves, data, and time

| Component | Purpose |
|---|---|
| `CurveEditor` | One editable curve through control points. |
| `LayeredCurveEditor` | A `Plot2D` hosting a stack of curve layers: `FunctionLayer`, `KeyframeLayer`, or `CustomLayer`. |
| `EasingPicker` | A key's easing: named curves, conversion to cubic-bezier points, and a plot. |
| `BandEditor` | A numeric axis split into contiguous bands with draggable seams. |
| `Timeline`, `AnimatedTimeline` | A keyframe editor for tracks, and one bound to a live handle. |
| `Transport`, `AnimatedTransport` | Play, pause, reverse, loop, rate, and scrub, holding no state, and one bound to a live handle. |
| `TimeRuler`, `Ruler` | A ruler over time with a playhead, and a strip of ticks along a scale. |
| `Plot2D` | An SVG plotting surface with grid, axes, and ticks. |
| `ScaleBar` | A rule as long as a round length of the frame it measures. |
| `SpanStrip` | Spans of time on one track with a playhead. |
| `Legend`, `StatRow`, `FpsMeter` | A color key, a row of headline figures, and a frame-rate readout. |

### Text display

| Component | Purpose |
|---|---|
| `Code`, `CodeBlock`, `CodeText` | An inline literal, a highlighted block, and highlighted lines for a container of your own. |
| `InlineMarkdown` | A line of inline markdown drawn as elements. |
| `Badge`, `Powerline` | A small labeled chip, and a chain of them linked by chevrons. |
| `Icon` | The glyph the registry in scope holds for `name`. |
| `Spinner` | A turning arc for work under way. |
| `QuantityText`, `LiveQuantity` | A quantity in `@weasel-js/quantity`'s HTML form, and one that runs on between readings. |

### Other exports

| Component | Purpose |
|---|---|
| `Along`, `CurvedLabel` | Sets the run of the controls inside to a track shape; text laid along it. |
| `RunScope`, `useRun` | The run a control sits in, which `Bar` and `Along` set. |
| `Sequence` | A component repeated over a parameter's steps, every cell live. |
| `IsoTile`, `TileStacks`, `TileShelf`, `useTileTrace` | Isometric tiles in SVG, charts made of them, and a trace the charts share. |

## Rules

| Rule | What it says | Stated in |
|---|---|---|
| Compose with slots | When a layout needs two controls together, look for the slot that lets one hold the other; a missing arrangement is usually a slot on an existing control, not a new control. | `packages/ui/docs/concepts.md`, "Compose before you reach for a special control" |
| Prop names follow the DOM | `'aria-label'`, `disabled`, `readOnly`, `current`, `open`, `invalid`, `required`, `loading`, `indeterminate`; never React Aria's `isOpen` or `isDisabled`. A held value `x` reports through `onXChange`, a selection through `onSelectionChange`. | `docs/conventions.md`, "Component prop names" |
| A thin wrapper takes its element's props | `Button`, `ActionButton`, `CycleButton`, `Disclosure`, and `SwatchButton` take their element's DOM props; a caller's handler runs first, and `preventDefault()` skips the component's. | `docs/conventions.md`, "A primitive over one native element takes that element's props" |
| Drags are actions on a dispatcher | A new way of dragging is an action bound to a gesture on a dispatcher, not a new `pointerdown` handler; `SegmentedBar`'s sweep works this way. | `packages/ui/docs/concepts.md`, "Input: actions on a dispatcher, not pointer handlers" |

Gestures, actions, and bindings are [§5.1](../05-input/01-gestures.md), [§5.3](../05-input/03-actions.md), and
[§5.5](../05-input/05-bindings.md).

## Panels are resizable

```tsx
<ResizeHandle orientation="vertical" invert value={width} min={180} max={480}
  onInput={setWidth} onChange={saveWidth} aria-label="Resize inspector" />
```

`ResizeHandle` is a draggable divider, a separator with `aria-orientation`. It owns no size: the caller holds
`value` and applies it, usually as a CSS custom property on the pane.

| `ResizeHandleProps` | Default | Meaning |
|---|---|---|
| `value` | Required | The pane's size, in pixels. |
| `min`, `max` | Required | Hard bounds. |
| `onInput(next)` | Required | Every drag move and keyboard step, clamped to `[min, max]`. Drive the live size from it. |
| `onChange(next)` | | Once when a drag ends or a key step settles. Persist here. |
| `orientation` | `'vertical'` | Which way the handle runs: a vertical bar between side-by-side panes, dragged horizontally. |
| `invert` | | The pane is on the handle's trailing side, after it along the row (an end sidebar, a bottom drawer). A vertical handle reads its own inline direction, so the same `invert` holds in a right-to-left row, where that side is the left. |
| `onCancel()` | | A drag ended with nothing to keep; `onInput` has just had the starting size back. |
| `step` | `1` | Arrows step by it (Shift by ten), and drags snap to it. |

- **A value snaps to the step, then clamps**: `min` and `max` win over the grid.
- **Arrows step, Home and End jump to the bounds.**
- **A drag given up puts the pane back** to where it began: Escape, a canceled pointer, the window losing focus, or a
  release where it began. `onInput` hears the starting size, then `onCancel`.
- **The handle keeps nothing across reloads.** The caller stores what `onChange` reports and passes it back as
  `value`. `PrefsForm`'s rail layout is the pattern: `railWidth` comes in, and `onRailWidthChange` reports a drag's
  width once for the owner to keep.

## Themes and tokens

Components read the `--wzl-*` custom properties `@weasel-js/theme/tokens.css` declares, and the stance, grade, and
emphasis slots the theme sets; the theme decides how a stance looks, and a stance a theme leaves unset falls back
to the surface's own look. Container-set properties pass values down: `--wzl-field-h` is the height a container
gives its fields, and `--wzl-params-label-width` is the label rail a property panel and a `DetailList` share.
Tokens, themes, and density are [§11.3](03-themes.md).

The kit's own settings, read with `useKitSetting` ([§2.7](../02-foundations/07-shared-react-pieces.md#kit-settings)),
are `uiKitSettingsSchema`: number-field repeat rates, typing settle, the settings surfaces' commit policy, tree
timings, help, toasts, hit targets, and `history.coalesceMs` (`HISTORY_COALESCE_MS`, 800 ms, until an app sets it).

## Read from

`packages/ui/package.json`, `README.md`, `docs/concepts.md`, and `src/index.ts`; `docs/conventions.md` ("Component
prop names", "Edit callbacks", "A primitive over one native element takes that element's props", "Three sizing
axes", "Appearance props", and "Motifs"); and in `packages/ui/src/`, `components/appearance.ts`,
`components/MotifFrame/` (`MotifFrame.tsx`, `types.ts`, `motifs/index.ts`), `components/ControlSize/ControlSize.tsx`,
`components/Disabled/Disabled.tsx`, `packages/ui-logic/src/hold.ts`, `components/Field/Field.tsx` and
`fieldSemantics.tsx`, `useControlEdits.ts`, `useTextDraft.ts`, `components/ActionEdit/useActionEdit.ts`,
`useRovingTabIndex.ts`, `useRowNavigation.ts`, `createDomFocusScope.ts`, `selectionRoving.ts`, `tiling.ts`,
`useRemovedRowFocus.ts`, `overlays/portalHost.tsx`, `useFieldLocale.ts`, `components/FitLabel/FitLabel.tsx` and
`fitScale.ts`, `useReorderDragList.ts`, `dropTarget.ts`, `components/DragGhost/DragGhost.tsx`,
`components/DragGrip/DragGrip.tsx`, `components/ResizeHandle/ResizeHandle.tsx`, `components/Prefs/form/PrefsForm.tsx`,
`kitSettings.ts`, `components/Button/Button.tsx`, and each component directory's `index.ts` and the doc comment on
its main export (2026-12-13).

Not yet covered here, and still to be read from the source: each component's props in full; the settings-surface
internals exported from `components/Prefs` and `components/PanelCells` (commit policy, leaf renderers,
`PrefsRail`, `PrefsPane`, `MapEditor`, `UnionPicker`); `FontOptions`; `RecentColors`' store; `Badge`'s looks;
`Keycaps`' layouts and helpers; `Sequence`'s sweeps; `useAsyncOptions`, `useScrollSpy`, `useIdleSettle`,
`createDomMeasureEnv`, the handle-size tokens, and `dlog`.
