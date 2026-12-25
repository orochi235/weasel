## Typing a `{token}` reference over a font-family value stores a one-item list, so the reference is lost
- where: apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)
- scenario: weasel's component `panel-title-font` is `{font-display}`, type `fontFamily`. Edit its field to `{font-mono}`. `parseTokenValue('fontFamily', '{font-mono}')` returns `['{font-mono}']`; `refTarget` answers null for any non-string, so the pin is no alias and resolves to a font literally named `'{font-mono}'`. Same in PinRepair, where fixing a dangling font reference turns it into a quoted name instead. Should store the string `{font-mono}`, as every other type does.
- evidence: read
- severity: high
- fix: apps/theme-editor/src/theme/model.ts, packages/theme/src/model/dtcg/value.ts
- size: function
- cause: a reference is parsed as a font stack
- confidence: sure

## Text typed live into a token field loses each trailing space and comma, so multi-part values cannot be typed
- where: apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)
- scenario: `TokenPanel`'s text field is controlled and calls `onChange` on every keystroke; `TokenLayer` stores `tokenValueFromText(...)` and feeds its serialization back. With `font-ui` = `Inter`, typing `, Arial` first sends `Inter,`, which parses to `['Inter']` and redraws as `Inter`, so the comma vanishes; typing `Helvetica Neue` loses the space (`Helvetica ` is trimmed). `panel-pad` typed as `14px 16px` loses its space the same way. Only pasting works. PinRepair keeps its typing local for this kind of reason; the token pages do not.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/TokenLayer.tsx, packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: function
- cause: lossy parse round-tripped on every keystroke
- confidence: likely

## `stepOf` stops at a ramp step pinned to an alias, where the engine follows the alias
- where: apps/theme-editor/src/theme/model.ts:336 (stepOf)
- scenario: pin `gray-500` to `{accent-base}` and take a semantic `{ ref: 'gray-500' }`. A pinned step keeps provenance layer `ramps`, so `stepOf` returns `gray-500`; the engine's `positionAt` follows the pin and counts an offset from `accent-base`. The Semantics table names the wrong step. With the pin aliasing a token that ends on a literal (`{danger-base}`), `ruleTargets.offsetFrom` offers the semantic and `defaultRule('offset')` starts on it, and derive then reports `does not end on a ramp step` and makes no token.
- evidence: read
- severity: medium
- size: line
- cause: checks provenance layer before following a pin's alias
- confidence: sure

## `ruleTargets` offers semantics that lead back to the edited one through a literal alias, a grouped reference or a pinned ramp step
- where: apps/theme-editor/src/theme/semantics.ts:53 (readsOf)
- scenario: semantics `a: { value: '#111', type: 'color' }` and `b: { value: '{a}', type: 'color' }`. `readsOf('b')` collects `ref`, `from` and `contrast.against` but not a literal rule's `{a}`, so editing `a` offers `b` in `refs` and `surfaces`; in a theme with no ramp, switching `a` to Reference writes `{ ref: 'b' }` and derive throws a reference cycle. Also missed: `b: { ref: 'color.a' }`, a group-qualified name derive accepts (`readsOf` pushes `color.a`, never equal to `a`), and `b: { ramp: 'gray', step: '100' }` where `gray-100` is pinned to `{a}`, since step rules (and the ramp colors a contrast rule measures) contribute no reads. The function promises to leave out every semantic whose naming would close a cycle.
- evidence: read
- severity: medium
- size: function
- cause: incomplete dependency edges
- confidence: sure

## Switching an untyped ramp rule to Literal makes a token with no type, and the drawer has no way to give it one
- where: apps/theme-editor/src/theme/semantics.ts:145 (defaultRule, case 'literal')
- scenario: weasel's `secondary-fg` is a contrast rule with no `type`, as ramp rules may be, because they always make a color. Pick Rule → Literal: `defaultRule` returns `{ description, value: '' }` with no type. Typing `#ff8800` then derives type `unknown` and raises `secondary-fg needs a type`, and `SemanticDrawer` has no type field. Leaving a step, offset or contrast rule should carry `type: 'color'`.
- evidence: read
- severity: medium
- size: function
- cause: a ramp rule's implied color type is dropped
- confidence: sure

## Switching a non-color semantic to Reference types a ramp color as its old type
- where: apps/theme-editor/src/theme/semantics.ts:143 (defaultRule, case 'ref')
- scenario: a semantic `{ value: '8px', type: 'dimension' }` switched to Reference in a theme with ramps becomes `{ type: 'dimension', ref: 'gray-50' }`: a color published as a dimension, with no issue raised and no type field in the drawer to correct it. The step, offset and contrast cases drop a type other than color for this reason; the reference case also starts on a ramp step but uses `common`.
- evidence: read
- severity: low
- size: line
- cause: type kept across a rule that lands on a ramp step
- confidence: sure

## A new theme's `accent-strong` is darker than its `accent-base`, leaving accent text about 2.5:1 on the dark surface
- where: apps/theme-editor/src/theme/starter.ts:26 (starterDefinition)
- scenario: create any theme and view it in the default dark mode. The accent walks lightness 0.252 to 0.471, but the anchored base, `#0b6e8a`, sits near L 0.51, so `strong` (0.471) falls below `base`. Weasel's own pins hide this range (dark `accent-strong` is the light `#8c94ee`), but the starter's own ramp stops those pins applying. weasel's `accent-fg` (dark), `accent-hover`, `focus-ring` and `curve-color` all read `accent-strong`, so accent text on `surface` (gray-800, about L 0.21) lands near 2.5:1 and hover goes darker instead of brighter. `strong` should end lighter than the brand seed.
- evidence: read
- severity: medium
- size: line
- cause: lightness range copied from a ramp whose steps weasel pins
- confidence: likely

## The scale table lists a step that a semantic or component replaced, with the replacement's value
- where: apps/theme-editor/src/theme/scales.ts:33 (scaleTable)
- scenario: a child of weasel declares the semantic `space-4: { value: '99px', type: 'dimension' }`. Derive leaves the scale's step unproduced and the token's provenance layer is `semantics`, but `scaleTable` only checks that a token of that name exists, so the `space` table shows `space-4` as 99px, and its bar sets the table's width. `rampView` leaves out such a step, and `layerNames('scales')` does not count it, so the rail's count and the page disagree.
- evidence: read
- severity: low
- size: line
- cause: provenance layer not checked
- confidence: sure

## A near-miss contrast issue reads as contradicting itself
- where: apps/theme-editor/src/theme/issues.ts:15 (describeIssue, 'check-failed'; also 'contrast-unmet' at line 13)
- scenario: a check of 4.5 measures 4.497. The message is `fg reaches 4.50:1 against surface, under 4.5:1`; the unmet rule likewise says no step reaches 4.5:1 and it is `using 500 at 4.50:1`. The ratio should be rounded down, or shown to enough digits to differ from the minimum.
- evidence: read
- severity: low
- size: line
- cause: a failing ratio is rounded up to its threshold
- confidence: sure

## A value varying by an undeclared axis is described as missing an empty value
- where: apps/theme-editor/src/theme/issues.ts:6 (describeIssue, 'missing-axis-value')
- scenario: a semantic `{ by: 'contrast', high: … }` in a theme with no `contrast` axis. `pick` reports `value: ''` when the selection has no such axis, so the editor says `semantics.fg has no value for contrast=`, which names neither the fault (the axis is not declared) nor a value to add.
- evidence: read
- severity: low
- size: line
- cause: empty value for an undeclared axis not handled
- confidence: sure

## Clearing or editing a pin at a branch with an undeclared axis discards its other, working branches
- where: apps/theme-editor/src/theme/model.ts:227 (clearPinAt)
- scenario: pin `fg` is `{ by: 'mode', light: '#111', dark: { by: 'contrast', high: '#fff' } }` and the theme has no `contrast` axis. The pin applies in light mode. At dark, `reachableAt` is false because it judges only the path at this selection, so `clearPinAt` removes the whole pin, `light` included, though its comment limits that to a pin no selection reaches. `TokenLayer` reads the same answer when a value is typed at dark, and writes `{ by: 'mode', dark: … }` with `light` gone. Only the unreachable branch should go.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/model.ts, apps/theme-editor/src/TokenLayer.tsx
- size: function
- cause: reachability at one selection taken for reachability at all
- confidence: sure

## A ramp step pinned to an opaque color not written as hex shows `NaN` for its lightness and both gaps
- where: apps/theme-editor/src/theme/ramps.ts:42 (lightnessOf)
- scenario: pin `gray-50` to `white` or `rgb(245, 245, 246)`, both valid color tokens that the swatch draws. `solidHex` reads only hex, so `lightnessOf` gives NaN; `RampsLayer` prints `NaN` under L and ΔL, and `spreadOf` silently leaves the gaps out, reporting a spread for a ramp it did not fully measure.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: hex-only color reading
- confidence: sure

## Files read

apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 12 findings, files read: 6 -->
