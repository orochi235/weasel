## Editing a font token's `{reference}` stores it as a one-item font list, so the reference becomes a literal family name
- where: apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)
- scenario: weasel's component `panel-title-font` is `{ value: '{font-display}', type: 'fontFamily' }`. In Components, change its text to `{font-mono}`. `tokenValueFromText('fontFamily', '{font-mono}', '{font-display}')` calls `parseTokenValue('fontFamily', …)`, whose `readFontStack` always answers a list, so the pin is written as `['{font-mono}']`. `refTarget` answers null for a list, so nothing resolves it and `fontStack` emits the quoted family `'{font-mono}'`. It should store the string `'{font-mono}'`, an alias. The same happens in the semantic drawer's Value field (a literal of type fontFamily) and in PinRepair, where repairing a dangling font reference "fixes" it by turning it into a font of that name.
- evidence: read
- severity: high
- fix: apps/theme-editor/src/theme/model.ts, packages/theme/src/model/dtcg/value.ts
- size: line
- cause: a whole-value alias is not recognised before splitting text as a font stack
- confidence: sure

## Typed text is normalised on every keystroke, so a trailing space or a font stack's comma cannot be typed into a pin
- where: apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)
- scenario: TokenLayer converts each keystroke through `tokenValueFromText`, and TokenPanel's text input is controlled by the stored value (TokenControl.tsx TextEditor has no local text). `parseTokenValue` trims, so typing `0 1px 2px` into a shadow or string pin turns `0 ` back into `0` and the next key gives `01px`. For a font stack, typing `Inter,` parses to `['Inter']` and the field reads `Inter` again, so a second family can never be typed; `Open Sans` typed by key becomes `OpenSans`. Only pasting works. Half-typed text should survive until the edit settles, as PinRepair's local text already arranges for the same conversion.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/TokenLayer.tsx, packages/ui/src/components/TokenPanel/TokenControl.tsx, apps/theme-editor/src/theme/model.ts
- size: function
- cause: lossy text-to-value conversion round-tripped per keystroke
- confidence: likely

## `readsOf` misses literal aliases and group-qualified references, so the drawer offers a target that closes a cycle
- where: apps/theme-editor/src/theme/semantics.ts:56 (readsOf, used by reaches and ruleTargets)
- scenario: semantics `a: { value: '#111111', type: 'color' }` and `b: { value: '{a}', type: 'color' }`. Editing `a`, `ruleTargets('a', …)` lists `b` in `refs` and `surfaces`, because a literal rule's `value` is never read. With no ramp, picking Reference makes `defaultRule` write `a: { ref: 'b' }`, and derive throws "Reference cycle". Picking Contrast, or an Offset where `a` was on a ramp step, starts on `b` the same way. `b: { ref: 'color.a' }` is missed too: `readsOf` pushes `'color.a'` raw, while the engine resolves the alias to `a` (`stepOf` is tested for that spelling). The function's own promise is that a semantic reading `name` is left out of every list.
- evidence: read
- severity: medium
- size: function
- cause: only `ref`/`from`/`against` are read from a rule; the literal `value` is skipped and names are not passed through refTarget
- confidence: sure

## `readsOf` does not follow a step, offset or contrast rule to the ramp steps it reads, so a pinned ramp step hides a cycle
- where: apps/theme-editor/src/theme/semantics.ts:53 (readsOf)
- scenario: pin `gray-500` is `{ value: '{fg}', type: 'color' }`, and semantic `panel` is `{ ramp: 'gray', step: '500' }`. `panel` therefore reads `gray-500`, then `fg`. Editing `fg`, `readsOf(chain, 'panel')` returns nothing, so `panel` is offered as a reference, surface or offset source, and choosing it makes derive throw a cycle. `deps.ts` adds these ramp-step edges for the same question.
- evidence: read
- severity: low
- size: function
- cause: ramp-step edges missing from the reads graph
- confidence: sure

## `stepOf` stops at a ramp step pinned to an alias, where the engine follows the alias
- where: apps/theme-editor/src/theme/model.ts:336 (stepOf)
- scenario: pin `gray-800` to `{gray-700}`; `surface` refs `gray-800`. `stepOf('surface')` answers `gray-800`, because the pinned token's provenance layer is still `ramps`. The engine's `positionAt` says a step pinned to an alias moves to wherever the alias ends (`gray-700`) and counts offsets from there, so the Semantics table names the wrong step. Pinned to an alias of something that is not a ramp step (`{brand-ink}`, a literal), `stepOf` still answers a step, so `ruleTargets.offsetFrom` offers `surface` and Offset is enabled; derive then reports `"surface" does not end on a ramp step` and produces no token. The doc says it returns the step the reference chain ends on.
- evidence: read
- severity: medium
- size: line
- cause: provenance layer checked before the pinned token's own reference
- confidence: sure

## Switching a step, offset or contrast rule to Literal drops its color type, leaving an untyped token the drawer cannot type
- where: apps/theme-editor/src/theme/semantics.ts:142 (defaultRule, case 'literal')
- scenario: weasel's `secondary-fg` is `{ ramp, contrast }` with no `type`, as a ramp rule normally is, since landing on a step makes it a color. Pick Literal in the drawer: `defaultRule` copies `type` only when written, giving `{ value: '' }`. Typing `#ff0000` leaves `{ value: '#ff0000' }`, which derive types `unknown` and reports as "secondary-fg needs a type". The drawer has no type field, so the issue cannot be cleared there. The literal should carry `type: 'color'` when the rule it replaces landed on a ramp step.
- evidence: read
- severity: medium
- size: line
- cause: a ramp rule's implicit color type is not made explicit when leaving the ramp
- confidence: sure

## `themeNameProblem` accepts `list`, a name the theme store refuses to save
- where: apps/theme-editor/src/theme/starter.ts:5 (themeNameProblem)
- scenario: New theme, name `list`. `themeNameProblem('list', …)` answers null, so the theme is created and edited as a draft. Save then always fails with `"list" is not a theme name`, because `isStorableThemeName` reserves `list` for the listing route, and the editor offers no rename, so the work can only be exported. The dialog should refuse the name up front.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/starter.ts, packages/theme/src/index.ts (if `isStorableThemeName` needs exporting)
- size: line
- cause: the name rule is written twice and the copies differ
- confidence: sure

## Adopting a generated ramp also drops the pin on a semantic, component or scale step that replaced one of its steps
- where: apps/theme-editor/src/theme/model.ts:300 (adoptGenerated)
- scenario: a child of weasel has semantic `gray-500` replacing the inherited ramp step, and its own pin on `gray-500` over that semantic. `rampView` leaves that step out of the ramp ("not part of this ramp"), yet `adoptGenerated(def, lookup, 'gray')` removes the pin on every declared step name, `gray-500` included. The ramp shows "Adopt generated" enabled with no own pin on any step it lists, and pressing it deletes an unrelated semantic's pin and changes no ramp color.
- evidence: read
- severity: low
- size: function
- cause: steps matched by token name without asking which entry produces the token
- confidence: sure

## `scaleTable` shows a token that replaced a scale step as the scale's own value
- where: apps/theme-editor/src/theme/scales.ts:32 (scaleTable)
- scenario: a child theme extends one with scale `space` and declares semantic `space-md: { value: '99px', type: 'dimension' }`. derive produces `space-md` from the semantic, but the Scales page still lists `space-md` as 99px in the `space` ladder, and changing the scale's base never moves it. `rampView` drops such a step, and the rail's scale count (`layerNames`, which filters by provenance layer) does not count it, so the page and its count disagree.
- evidence: read
- severity: low
- size: line
- cause: the token is read by name with no provenance check
- confidence: sure

## A contrast just under its minimum is described as meeting it
- where: apps/theme-editor/src/theme/issues.ts:15 (describeIssue, check-failed; also contrast-unmet at line 13)
- scenario: a check with minimum 4.5 measures 4.497. The issue reads "fg reaches 4.50:1 against surface, under 4.5:1", which contradicts itself, since `toFixed(2)` rounds a failing ratio up to the minimum. The ratio should round down, or show more digits when rounding reaches the minimum.
- evidence: read
- severity: low
- size: line
- cause: a failing ratio is rounded to nearest
- confidence: sure

## A ramp step pinned to a translucent or non-hex color gets a NaN lightness, which the ramp table prints
- where: apps/theme-editor/src/theme/ramps.ts:43 (lightnessOf, into StepView.L and RampView.dL)
- scenario: pin `gray-500` to `rgba(0, 0, 0, 0.5)` or `oklch(0.6 0 0)`, both valid color pins. `lightnessOf` answers NaN, `StepView.L` and both neighbouring `dL` are NaN while typed as plain `number`, and the ramp table prints "NaN" in three cells. `spreadOf` filters them out, so the gap is known to be unmeasurable there. The type should say the lightness can be absent, as `ContrastCheck.ratio` does with null.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: NaN used as the unmeasured value in a field typed number
- confidence: sure

## Files read
apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 11 findings, files read: 6 -->
