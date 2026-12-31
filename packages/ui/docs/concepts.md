# Building UIs with `@weasel-js/ui`: the concepts

For anyone building an interface on the kit, a person or an agent, who knows React and has not read the kit's rules.
Each section is one idea that changes how you write a component tree. The rules behind each, with their history,
are in [docs/conventions.md](../../../docs/conventions.md).

## Compose before you reach for a special control

The kit gives you small controls with slots, not one control per arrangement. When a layout needs two controls
working together, look for the slot that lets one hold the other. A compound strip is the example: a segmented bar
whose first option opens a smaller bar inside itself is two `SegmentedBar`s, with the inner one in the outer item's
`after` slot.

```tsx
<SegmentedBar aria-label="Scour panel" value={pane} onChange={(v) => v && setPane(v)} items={[
  { value: 'queue', label: 'queue',
    after: pane === 'queue' && (
      <SegmentedBar aria-label="Queue mode" value={mode} onChange={(v) => v && setMode(v)}
        items={[{ value: 'delve' }, { value: 'fix' }]} />
    ) },
  { value: 'history', label: 'history' },
]} />
```

The slot draws beside the segment's button, inside its pill, so no button holds another. Its content stands one
control size smaller. A press in it never selects the segment, and the outer bar's keys and sweep stay out of it. The
condition (`pane === 'queue' &&`) is yours, so the inner bar can just as well stay visible and disabled, or the slot
can hold a count or a menu button instead.

If an arrangement can't be composed, the fix is usually a slot on an existing control, not a new control.

## How a component looks: stance, grade, emphasis and tint

Four props set appearance on every component that takes them. Each is a hint: a component that draws nothing from an
axis still accepts it.

| Prop | Says | Values |
|---|---|---|
| `stance` | the angle it comes from | `clarify`, `aside`, `advanced`, `debug`, `preview`, `confirm`, `cancel` |
| `grade` | how serious, or how good | `info`, `success`, `warn`, `danger` |
| `emphasis` | how loudly it reads | `high`, `low`; unset is normal |
| `tint` | an exact color | an index into the theme's tints, or a `ColorSource` |

The hue is `tint ?? grade ?? stance`, and emphasis sets how loudly it shows. A delete button is `grade="danger"`. The
filled primary button is `stance="confirm"`. `variant` (`solid`, `ghost`, `link`) says only how a component is drawn,
never what it means. There is no `tone`: these four replaced it.

## How big: density, control size and spacing

| Axis | Set with | Moves |
|---|---|---|
| Theme density | `applyTheme(el, theme, { density })`: `compact`, `comfortable`, `roomy` | the pixels behind every token |
| Control size | `size="sm" \| "md"` on a control, or on a container (`Bar`, `ToolGroup`, `ActionBar`), or `<ControlSizeScope>` | which height rank a control stands at |
| Property spacing | `spacing` on a `Properties` container: `tight`, `normal`, `loose` | one panel's gaps and its fields' height |

Size the container, not each control: `<Bar size="sm">` gives every control in it one height, in every density. A
control's own `size` wins over the scope.

## Titled frames: motifs

A motif is how a panel, group or subpanel draws its title and edge: `sheet()`, `rule()`, `divider()`, `stereo()`,
`notch()`, `tab()`, `plaque()`, `well()`, `titlebar()`. Pass one as `motif` on `PropertyPanel`, `PropertyGroup`,
`Subpanel` or `MotifFrame`, or set the defaults below a point with `<DefaultMotif>`. A motif owns geometry. Color
still comes from stance and tint.

## Off, read-only and current

Every control says `disabled`, `readOnly` and `current`, with `disabledReason` and `readOnlyReason` beside them. On a
container they hold everything inside it, as `<Disabled>` and `<ReadOnly>` do. A control held with a reason stays
focusable and says why in its tooltip. Kit props use the DOM's names, never React Aria's: `open`, `invalid` and
`required`, not `isOpen`, `isInvalid` and `isRequired`.

## Values that change: controlled pairs and edit callbacks

A held value `x` reports through `onXChange`, and a selection through `onSelectionChange`. A value edited
continuously (a slider drag, typing) reports three ways: `onInput` while it moves, `onChange` when it commits, and
`onCancel` when it is put back. Undo belongs on `onChange`, so a drag is one step.

## Laying controls along a shape: `Along`

`<Along arc>` fills its box and sets the run of the controls inside it to a track shape: an arc of the inscribed
circle by default, or a `shape` you give. `Slider`, `Bar`, `SegmentedBar`, `Tabs`, `RadioGroup`, the swatch rows and
`Jog` follow the shape, and `CurvedLabel` lays text along it. Two `Along`s over one box put, say, a bar along the top
of a dial and a slider along its bottom.

## One parameter, every step: `Sweep` and `Sequence`

A `Sweep` (`@weasel-js/ui-input`) is a parameter's domain apart from how it is read. A scrubber reads it one value at
a time (`at(u)`), and a sequence reads every step at once (`walk()`). `<Sequence sweep>` repeats a component over the
steps, each cell live, and `across` makes a grid of two parameters. A `SegmentedBar` takes `steps` in place of
`items` to put one segment per step.

## Input: actions on a dispatcher, not pointer handlers

A new way of dragging is almost never a new pointer handler. It is an action bound to a gesture on a gesture
dispatcher, which already settles which surface hears a press and which binding wins. A control's own drag is a
`ControlDrag` passed to `useControlDrags` (`@weasel-js/routing/react`), with `editRun` driving its edit;
`SegmentedBar`'s sweep and `ItemList`'s cuts work this way. Read [docs/taxonomy.md](../../../docs/taxonomy.md) ("Interaction") before writing a `pointerdown`.

A handler your caller places, such as the `onPointerDown` of a row's grip, starts its drag with the function
`useControlDrags` answers. A drag that has to come before those of the controls inside it, as `Bar`'s Cmd-drag does,
takes `phase: 'capture'`.

Three of the kit's own drags stay off the driver. Don't copy them for a new control.

| Drag | Why it has a session of its own |
|---|---|
| A native range or color input (`InlineRange`, `ColorChip`) | The browser runs the drag and the picker. They use the edit only |
| `Properties/number/sliderStops.ts` | It watches a native range's drag and starts none |
| `ToolPalette/useToolCarry.tsx` | A carry crosses surfaces, and `startCarry` owns it |

