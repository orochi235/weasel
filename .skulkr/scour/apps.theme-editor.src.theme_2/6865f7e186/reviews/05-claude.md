## Typing a `{token}` reference into a fontFamily token stores a one-item list, so the reference is lost
- where: apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)
- scenario: edit `font-ui` (type `fontFamily`) in Pins or Components, or a fontFamily literal semantic, to `{font-mono}`. `parseTokenValue('fontFamily', '{font-mono}')` returns `['{font-mono}']`. `refTarget` reads only strings, so derive and `resolveTokens` see no alias, and the CSS value becomes the quoted family `'{font-mono}'`. It should store the string `'{font-mono}'`, as every other type does. A component whose value is already `{font-ui}` breaks the same way on any edit, since its type is inferred as fontFamily.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/model.ts, packages/theme/src/model/dtcg/value.ts
- size: line
- cause: whole-text alias not recognized before the font stack is split
- confidence: sure

## Switching a semantic to Literal from a rule with no written type leaves a token that "needs a type", with no field to give one
- where: apps/theme-editor/src/theme/semantics.ts:143 (defaultRule)
- scenario: the current rule is `{ ramp: 'gray', step: '800' }` or `{ ref: 'gray-800' }`, whose color type is implied or inferred. Picking Literal gives `{ value: '' }`. Typing `#123456` leaves the token type `unknown`, so derive raises `untyped` ("X needs a type"), and the drawer has no type field. A rule that landed on a ramp step is a color, so the literal should start with `type: 'color'`; from a ref it should start with the inferred type.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: function
- cause: only an explicit `type` is carried over; the implied one is dropped
- confidence: sure

## The cycle guard misses literal aliases and group-qualified refs, so the picker offers a target that makes derive throw
- where: apps/theme-editor/src/theme/semantics.ts:56 (readsOf)
- scenario: semantics `a: { value: '{b}' }` and `b: { value: '#111111', type: 'color' }`. Derive treats a literal `{b}` as a reference, but `readsOf` has no `'value' in r` case, so `reaches(chain, 'a', 'b')` is false and `a` is offered for `b` in `refs` and `surfaces`. Starting a contrast rule on it, or a reference in a theme with no ramp, writes a rule on `b` that reads `a`, and `derive` throws a reference cycle. `a: { ref: 'color.b' }` is missed too: the raw `color.b` is pushed, while the engine drops the group.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: read edges incomplete and not normalized through refTarget
- confidence: sure

## The cycle guard ignores the ramp steps a rule reads, so a step pinned to a semantic closes a cycle
- where: apps/theme-editor/src/theme/semantics.ts:53 (readsOf; defaultRule at 122 has the same gap)
- scenario: ramp gray's first step is pinned as `gray-50: '{surface}'`. Editing `surface` and picking Step, or Reference, starts on `gray-50`, so surface → gray-50 → surface and derive throws. Likewise `card: { ramp: 'gray', step: '50' }` is offered as a target for `surface`, because `readsOf` emits nothing for `step` rules. A contrast rule reads every step of its ramp through pins, and that is not emitted either.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: rule → ramp-step edges missing from the graph, and default steps not checked against it
- confidence: sure

## A semantic that derive could not produce is still offered as a surface and measured, using the parent theme's color
- where: apps/theme-editor/src/theme/semantics.ts:92 (ruleTargets `surfaces`; semanticRows at 207 does the same)
- scenario: a child of weasel sets `surface` to a rule that fails (`{ ramp: 'gray', step: 'nope' }`). Derive has no `surface` token, but the baked child leaves the name out, so `resolved['--wzl-surface']` is weasel's color. A theme extending nothing gets the built-in token the same way. `surfaces` tests only `resolved`, so it offers `surface`, and a contrast rule on it derives nothing ("contrast needs solid colors on both sides"). A row whose `check` is against `surface` shows a ratio, and can show a pass, where the engine skipped the check. `refs` tests `result.tokens`, so the lists disagree; the row should count the check as unmeasured.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts
- size: function
- cause: reads the runtime's fallback value without asking whether derive produced the token
- confidence: sure

## `stepOf` stops at a ramp step pinned to an alias, where the engine follows the alias
- where: apps/theme-editor/src/theme/model.ts:332 (stepOf)
- scenario: `gray-500` is pinned to `{accent-base}` and semantic `x` is `{ ref: 'gray-500' }`. `stepOf('x')` returns `gray-500` because its provenance layer is still `ramps`. The engine's `positionAt` follows the pin, so an offset from `x` counts from `accent-base`. If the step is pinned to an alias that ends on a literal, `ruleTargets.offsetFrom` still offers `x`, and the new offset rule fails with `"x" does not end on a ramp step`. The step shown for the semantic is also not the one its chain ends on.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/model.ts
- size: function
- cause: provenance layer checked before the pinned value's own alias
- confidence: sure

## The Semantics page throws on a malformed rule that derive reports as an issue
- where: apps/theme-editor/src/theme/semantics.ts:185 (wantedAt; also readsOf at 58 and ruleSummary at model.ts:318)
- scenario: a theme file holds `{ "ramp": "gray", "contrast": { "min": 4.5 } }` with `against` forgotten, or a `check` with no `against`. Derive reports `invalid` and carries on, so the workbench opens. Selecting Semantics calls `picked.contrast.against.map` on undefined and throws while rendering, so the page that should show the issue cannot open. A rule that is not an object throws at `'ref' in r` in `ruleSummary`.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/theme/model.ts
- size: function
- cause: editor reads rules without the engine's ruleProblem/checkProblem gate
- confidence: likely

## Unpinning at one selection deletes the pin's valid leaves at every other one when a branch varies by an undeclared axis
- where: apps/theme-editor/src/theme/model.ts:224 (clearPinAt; fillPin at 244 has the same all-or-nothing test)
- scenario: pin `{ by: 'mode', light: '#ffffff', dark: { by: 'contrast', high: '#000000' } }` in a theme with no `contrast` axis. At `mode=dark`, `reachableAt` is false, so `clearPinAt` removes the whole pin, and the light leaf that does apply goes with it. The doc allows removing whole only a pin "that no selection reaches"; only the dead `dark` branch should go. `fillPin` likewise throws away the valid `light` leaf, because `declaredIn` fails on any nested undeclared axis.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/model.ts, apps/theme-editor/src/TokenLayer.tsx
- size: function
- cause: unreachable at this selection treated as unreachable at all of them
- confidence: sure

## With an axis that lists no values, every ramp shows no steps although derive produced them
- where: apps/theme-editor/src/theme/ramps.ts:62 (stepsWhere; ownTokenNames at model.ts:41, scaleTable at scales.ts:18 and anchorSetsHueAndPeakEverywhere at ramps.ts:151 fail the same way)
- scenario: `axes: { mode: { default: 'dark', values: {} } }`, a state `deriveDraft` handles on purpose by deriving once. Derive gives every `gray-*` token, but `stepsWhere` enumerates zero selections and returns `[]`, so `rampView` has no steps. `ownTokenNames` and the rail count no ramp or scale tokens, and the scale table is empty. `anchorSetsHueAndPeakEverywhere` runs `every` over no selections, so any `anchor`, even `{}` or a neutral one, hides the hue and peak sliders. The doc on `stepsWhere` promises the steps derive gives at a full selection.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts, apps/theme-editor/src/theme/model.ts, apps/theme-editor/src/theme/scales.ts, packages/theme/src/engine/steps.ts
- size: function
- cause: a valueless axis enumerates to no selections
- confidence: sure

## The scale table shows a semantic or component that replaced a step as the scale's own value
- where: apps/theme-editor/src/theme/scales.ts:34 (scaleTable)
- scenario: a child theme declares component `space-md: '13px'` over weasel's `space` scale. Derive drops the scale's step and produces `space-md` in the `components` layer, but the Scales page still lists `space-md` as 13px in the scale. `rampView` leaves out a step another layer produced, and `layerNames('scales')` does not count it, so the page and its count disagree.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts
- size: line
- cause: provenance not checked, unlike rampView
- confidence: likely

## A near-miss contrast issue reads "4.50:1, under 4.5:1"
- where: apps/theme-editor/src/theme/issues.ts:13 (describeIssue)
- scenario: a check with minimum 4.5 measures 4.497. The message reads "fg reaches 4.50:1 against surface, under 4.5:1", which contradicts itself. The `contrast-unmet` message does the same ("no step reaches 4.5:1 …; using 500 at 4.50:1"). A failing ratio should be rounded down or shown with more digits.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/issues.ts
- size: line
- cause: failing ratio rounded to nearest, up to its minimum
- confidence: sure

## A list value on a `number` token becomes a string when edited
- where: apps/theme-editor/src/theme/model.ts:137 (tokenValueFromText)
- scenario: a token `{ type: 'number', value: [1, 2] }`, which `TokenValue` accepts, is shown as `1, 2`. Editing it to `1, 3` takes the `type === 'number'` branch before the list one, `asNumber` fails, and the string `'1, 3'` is stored. The doc says a list stays a list in the spelling `textTypeOf` gives it.
- evidence: read
- severity: low
- size: line
- cause: type tested before the previous value's shape
- confidence: sure

## Files read
apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 12 findings, files read: 6 -->
