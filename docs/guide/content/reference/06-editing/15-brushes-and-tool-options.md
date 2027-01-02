---
packages: [brush, cursor, routing, path-tools, rig]
---

# 6.15 Brushes and tool options

A **brush** is a tool that acts on a round area of the canvas under the pointer as it drags. Its **brush size**
is an ordinary tool option: the number leaf its `ToolOptionsSpec.size` names, a radius in screen pixels in every
brush weasel ships. `[` and `]` step it, and so does Shift+wheel. Each tool keeps its own size unless its options
share it under a key, and `@weasel-js/brush` supplies the key and the share that give several brushes one size.
While a brush is the tool, its cursor is a ring as wide as the brush, `brushRing` from `@weasel-js/cursor`.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/brush` | `BRUSH_SIZE_PX` and `shareBrushSize`. Its only dependency is `@weasel-js/routing`, for the `ToolOptionsSpec` and `ToolOptionShare` types. Tier `other`. | None. |
| `@weasel-js/cursor` | `brushRing` and `BrushRingUnit`, beside the rest of the cursor package. Core's root does not re-export them. Tier `base`. | None. |

The brush tools themselves come from `@weasel-js/path-tools` (Sand, Knead) and `@weasel-js/rig` (Weight); their
hooks are React, and both packages take React as a required peer.

Tools, `ToolDef`, declaring options, where their values are kept, the tuning that hands them to actions, and the
step actions in full are [§5.12](../05-input/12-tools.md#tool-options). Cursors, and how a painted cursor is
drawn, are [§5.17](../05-input/17-cursors.md#painted-cursors). Key and wheel gestures and their bindings are
[§5.5](../05-input/05-bindings.md); keymaps, [§5.11](../05-input/11-keymaps.md). The shape tools' shared style
options, which are not brushes, are [§6.6](06-making-shapes.md). Sand and Knead in full are
[§6.8](08-paths.md#shaping-tools); the weight tool in full, [§6.14](14-rigging.md#the-weight-tool).

## The brush size

A tool names its size in its options: `size: { option, times?, plus? }`, a `ToolOptionStep` whose `option` is a
key of the options' `prefs`. The shipped brushes all declare the same leaf, `radiusPx`:

| Field of the `radiusPx` leaf | Value in every shipped brush |
|---|---|
| `name` | `'Size'` |
| `min`, `max` | 2, 400 |
| `step` | 1 |
| `unit` | `PX_UNIT` (`{ scale: 1, suffix: 'px' }`, from `@weasel-js/prefs-schema`) |
| `control` | `'slider'` |
| `default` | The tool's own: 12, 40, or 24 ([the brush tools](#the-brush-tools)). |

The same prefs group is the action's `params`, so the options row, the tuning, and the last-operation panel after
a stroke all show one setting.

Each brush action reads the radius again on every pointer move, so a size stepped mid-stroke reaches the brush at
the next move. Each also guards what it reads: Sand falls back to its default for anything but a positive number,
Weight for anything but a finite positive one, and Knead takes its default for a non-finite one and holds the
result to at least 1.

## Stepping it

`defineTool` appends the step actions and their bindings for any tool whose `size` (and `strength`) names a number
leaf. They are `toolOptionSteps`' ([§5.12](../05-input/12-tools.md#step-actions)), summarized here:

| Input | Action | Moves |
|---|---|---|
| `]`, `[` | `<id>.grow`, `<id>.shrink` | `size` up, down |
| Shift+`]`, Shift+`[` | `<id>.raise`, `<id>.lower` | `strength` up, down |
| Shift+wheel | `<id>.wheelSize` | `size`: wheel up grows, wheel down shrinks; reads `deltaX` when `deltaY` is 0 |

- **By how much.** A step multiplies or divides by `times`; without `times` it adds or takes away `plus`, else the
  leaf's `step`, else 1. The result is rounded to the leaf's `step`, and a step that rounds back to where it began
  moves on to the next grid point. It is clamped to the leaf's bounds. Every shipped brush steps its size by
  `times: 1.25` on a leaf of `step: 1`.
- **The wheel.** The first event of a burst steps once; after that, one step per `WHEEL_SIZE_STEP_PX` (60) px of
  travel, at most `WHEEL_SIZE_MAX_STEPS` (1000) per event. A rest of `WHEEL_SIZE_BURST_MS` (150) ms, or a turn the
  other way, starts a new burst.
- **Only the live tool.** Each action is `NotApplicable` unless its tool is the live one, the tool held on its
  hotkey or else the active one, and each binding `yields`, so the key or wheel goes on to the next candidate
  otherwise. They require the `activeTool` and `toolOptionValues` deps.
- **At a bound.** A step its bounds stop writes nothing, so a shared size this tool reads clamped stays what
  another tool set it to.

## Sharing one size

An option's value is kept under its tool's id unless `ToolOptionsSpec.share` maps it to a shared key; then every
tool naming that key reads and writes one value, kept under the owner `SHARED_TOOL_OPTIONS` (`'shared'`). Each
brush hook takes a `share` option, laid over its options' own with `shareToolOptions`. A key of `null` in a
share keeps that option the tool's own, overriding a share its def names.

| Export | Shape | Meaning |
|---|---|---|
| `BRUSH_SIZE_PX` | `'brushSizePx'` | The shared key for a brush size measured in screen pixels. |
| `shareBrushSize(options, key?)` | `(options: Pick<ToolOptionsSpec, 'size'> & Partial<Pick<ToolOptionsSpec, 'prefs'>>, key: string = BRUSH_SIZE_PX) => ToolOptionShare` | The share keeping the option `options.size` names under `key`: `{ [option]: key }`. Hand it to each brush hook's `share`. |

```ts
import { shareBrushSize } from '@weasel-js/brush';

const knead = useKneadTool({ share: shareBrushSize(KNEAD_TOOL_OPTIONS) }); // { radiusPx: 'brushSizePx' }
const sand = useSandTool({ share: shareBrushSize(SAND_TOOL_OPTIONS) });
```

The rules of `shareBrushSize`:

- **Stable.** The same option and key always return the same frozen object, so it can be called in a render; the
  hooks ask for a `share` that is stable across renders.
- **No size, no share.** For options naming no `size`, it returns an empty frozen share.
- **Throws** for an empty `key`, and, under `BRUSH_SIZE_PX` only, for a size whose leaf is not a number, names a
  `measure`, or has a `unit` other than plain px: a `toDisplay` function, a `suffix` other than `'px'`, a `scale`
  other than 1, or a nonzero `offset`. A number leaf with no `unit` and no `measure` passes, and so does a size
  whose leaf `options.prefs` does not carry. A brush sized in world units passes a key of its own, since one value
  read as px by one tool and as world units by another would be a different brush in each.
- **Held to each tool's bounds.** Each tool reads the shared value repaired to its own leaf, clamped to its own
  `min` and `max`. Only the size is shared; every other option stays the tool's own.

Where a host keeps the values in a prefs store, `toolOptionsPrefs` builds one `shared` group holding each shared
key once, a number declared differently by two tools widened to take both, and throws where tools give one shared
key different kinds ([§5.12](../05-input/12-tools.md#tool-options)).

## The ring cursor

`brushRing(radius: number, unit: BrushRingUnit = 'px'): CursorSpec` is the `brush` glyph, a stroked circle,
sized so the circle's radius is `radius`. `BrushRingUnit` is `'px' | 'world'`.

| `unit` | Answers | Drawn |
|---|---|---|
| `'px'` (default) | `{ glyph: 'brush', size, fallback: 'crosshair' }`, `size` being `radius × 24 / 9.9`, unrounded and at least 1 (the glyph's box is 24 and its ring's radius 9.9) | Baked into a CSS cursor up to `CURSOR_MAX_CSS_PX` (128) px, which a radius of about 53 px reaches; painted on the canvas past that. |
| `'world'` | `{ glyph: 'brush', worldRadius: radius, fallback: 'crosshair' }` | Painted, and resized with the zoom. |

- **Zero** is a one-pixel ring in either unit: a `'world'` radius of 0 takes the px path.
- **Throws** a `RangeError` for a radius of `Infinity` or `-Infinity`, and for a finite one whose drawn size
  overflows to infinity, in px or at a zoom of 1.
- **Negative or NaN** is not refused: its size is not a positive number, which the cursor resolver draws at the
  glyph's default size of 24 px, a ring of radius 9.9 px.

A brush shows the ring from its action, not its tool. The action declares `cursor: (params) => brushRing(radius)`,
which the hover shows wherever a drag would start that action, asked with the params the binding would start it
with, the tool's options included; its ongoing handle returns `cursor: () => brushRing(radius)` with the stroke's
current radius. The tool's own `cursor` is what shows elsewhere. Every shipped brush passes a radius in px.

## The brush tools

| Tool | Hook (package) | Actions its options tune | Size (default) | Strength option (default, bounds, step) | Key | Tool cursor |
|---|---|---|---|---|---|---|
| Sand | `useSandTool({ share? })` (path-tools) | `sand` | `radiusPx` (12, `SAND_RADIUS_PX`) | `tolerance` (1; 0.1 to 20, `times: 1.25`) | none | none |
| Knead | `useKneadTool({ keybinding?, share? })` (path-tools) | `knead` | `radiusPx` (40, `DEFAULT_KNEAD_RADIUS_PX`) | `strength` (0.6, `DEFAULT_KNEAD_STRENGTH`; 0.05 to 1, `plus: 0.1`) | U | `'crosshair'` |
| Weight | `useWeightTool(options)` (rig) | `weight.paint`, `weight.dab` | `radiusPx` (24, `DEFAULT_WEIGHT_RADIUS_PX`) | none, so no Shift+`[` or Shift+`]` step | W | `'crosshair'` |

Their options are exported whole: `SAND_TOOL_OPTIONS` (prefs `SAND_PARAMS`), `KNEAD_TOOL_OPTIONS` (prefs
`KNEAD_PARAMS`), and `WEIGHT_TOOL_OPTIONS` (prefs `WEIGHT_BRUSH_PARAMS`). Each is what `shareBrushSize` takes.

- Sand's `strength` step moves its `tolerance`: how far, in world units, the refit outline may stray from the
  anchors it replaces.
- Weight's options tune both its drag (`weight.paint`) and its click (`weight.dab`), so a click's dab is the
  brush's size too.
- Every hook builds its tool in a `useMemo` keyed on `share` (and the other options), so a new `share` object each
  render rebuilds the tool each render.

## Read from

`packages/brush/package.json`, `packages/brush/README.md`, `packages/brush/src/index.ts`, and
`packages/brush/src/brushSize.ts`; `packages/cursor/package.json`, and in `packages/cursor/src/`, `brushRing.ts`,
`index.ts`, `resolve.ts` (`resolveCursor`'s handling of `size` and `worldRadius`), `types.ts`
(`CURSOR_MAX_CSS_PX`), and `glyphs.ts` (the `brush` glyph); in `packages/routing/src/tools/`, `toolOptions.ts`,
`toolOptionSteps.ts`, `wheelSteps.ts`, `defineTool.ts`, and `toolOptionPrefs.ts` (its throws); `packages/prefs/prefs-kernel/src/unit.ts` (`PX_UNIT`);
`packages/path-tools/src/sand/useSandTool.ts` and `sand.ts`, `packages/path-tools/src/knead/useKneadTool.ts` and
`knead.ts`, and `packages/path-tools/src/pathCommands/simplifyOffset.ts` (`SIMPLIFY_PATH_PARAMS`);
`packages/rig/src/weight/useWeightTool.ts` and `weightActions.ts`; and `apps/site/demos/SharedBrushSizeDemo.tsx`
(2026-12-13).
