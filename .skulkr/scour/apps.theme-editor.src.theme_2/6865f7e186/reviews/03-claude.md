## Typing a comma or a space at the end of a token's text is swallowed, since each keystroke is parsed and written back normalized
- where: apps/theme-editor/src/theme/model.ts:139 (tokenValueFromText)
- scenario: on Pins or Components, focus `font-ui` (`['Oswald']`) and type `, Inter`. `TextEditor` in TokenControl is a controlled `Input` with no local text, so every keystroke goes through `tokenValueFromText`. `Oswald,` parses to `['Oswald']`, which serializes back as `Oswald`, so the comma disappears and a second family can only be pasted. Any other text value has the same problem with spaces: `parseTokenValue` trims, so typing `0 1px 2px` for a shadow, or `Helvetica Neue`, loses each space as it is typed. The half-typed text should stay until it can be stored without changing it.
- evidence: read
- severity: high
- fix: apps/theme-editor/src/TokenLayer.tsx, packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: function
- cause: lossy parse on every keystroke of a controlled field
- confidence: likely

## A reference typed into a font token is stored as a font family named `{font-body}`
- where: apps/theme-editor/src/theme/model.ts:139 (tokenValueFromText)
- scenario: a pin or literal rule of type `fontFamily` is edited to `{font-body}`. `parseTokenValue('fontFamily', '{font-body}')` returns the list `['{font-body}']`. `refTarget` follows only strings, so the token is no alias and emits the quoted family `'{font-body}'`, and the text falls back to the browser's default font. Editing an existing string alias `{font-ui}` to `{font-mono}` breaks it the same way. A whole-text `{…}` should stay a string.
- evidence: read
- severity: high
- fix: apps/theme-editor/src/theme/model.ts or packages/theme/src/model/dtcg/value.ts
- size: line
- cause: alias text parsed as a font stack
- confidence: sure

## The cycle guard ignores a literal rule whose value is an alias
- where: apps/theme-editor/src/theme/semantics.ts:55 (readsOf)
- scenario: semantics `a: { ramp: 'gray', step: '500' }` and `b: { value: '{a}' }`. `readsOf` collects `ref`, `from` and `contrast.against` from a semantic rule, never `value`, so `reaches(b, a)` is false. Editing `a`, `b` is offered in `offsetFrom`, `surfaces` and `refs`. Choosing Offset with `b` listed first writes `a: { from: 'b' }`, and derive throws `Semantic cycle`. `ruleTargets` promises that a semantic reading `name` is left out of every list. The engine's own `deps.ts` does treat a literal alias as an edge.
- evidence: read
- severity: medium
- size: line
- cause: missing edge for literal alias values
- confidence: sure

## The cycle guard ignores the ramp steps a step or contrast rule lands on, which a pin can alias back
- where: apps/theme-editor/src/theme/semantics.ts:55 (readsOf)
- scenario: pin `gray-500: '{a}'` and semantic `b: { ramp: 'gray', step: '500' }`. `b` reads `gray-500`, which reads `a`, but `readsOf` adds no edge for a `step` or `contrast` rule's ramp steps. Editing `a`, `b` is offered as an offset or contrast target, and as a reference when no ramp has a step. The new rule closes `a → b → gray-500 → a`, and derive throws.
- evidence: read
- severity: low
- size: function
- cause: missing edge from a rule to its ramp steps
- confidence: sure

## The cycle guard compares a group-qualified `ref` unstripped, so it misses the cycle
- where: apps/theme-editor/src/theme/semantics.ts:56 (readsOf)
- scenario: `b: { ref: 'color.a' }`, a spelling the runtime resolves to `a` and `stepOf` supports with a test. `readsOf` pushes `'color.a'`, which never equals `a` and names no entry, so the walk ends there. Editing `a`, `b` is offered, and a rule on it makes derive throw a cycle. The pin and component branch just below goes through `refTarget`, which strips the group; the rule branch does not.
- evidence: read
- severity: low
- size: line
- cause: reference name not normalized through refTarget
- confidence: sure

## `stepOf` stops at a ramp step that is pinned to an alias, where derive follows the alias
- where: apps/theme-editor/src/theme/model.ts:336 (stepOf)
- scenario: `gray-500` is pinned to `{accent-base}` and `fg` is `{ ramp: 'gray', step: '500' }`. A pinned step keeps provenance layer `ramps`, so `stepOf('fg')` returns `gray-500`, while the reference chain ends on `accent-base`. The Semantics table shows the wrong step for the color drawn. If the pin's alias ends on a literal instead, `ruleTargets.offsetFrom` still offers `fg`, and an offset from it is reported by derive as `"fg" does not end on a ramp step`. The engine's `positionAt` states the rule: a step pinned to a literal keeps its position, one pinned to an alias moves to wherever the alias ends.
- evidence: read
- severity: medium
- size: function
- cause: layer checked before following a pinned alias
- confidence: sure

## Switching a ramp-step rule to Literal makes an untyped token that the drawer has no field to type
- where: apps/theme-editor/src/theme/semantics.ts:143 (defaultRule)
- scenario: `fg: { ramp: 'gray', step: '100' }`, with no `type` since a step rule is always a color. Picking Literal returns `{ value: '' }`. Derive then types the token `unknown` and raises `untyped`, shown as "fg needs a type", even after a hex is entered. The drawer has no type field, so it can only be cleared by editing the file. Offset and contrast rules, and a `ref` whose type was inferred, do the same. The new literal should carry the type the old rule produced (`color` for a ramp rule).
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: function
- cause: implicit type dropped when the rule kind changes
- confidence: sure

## Switching a non-color rule to Reference keeps its type on a reference to a ramp color
- where: apps/theme-editor/src/theme/semantics.ts:142 (defaultRule)
- scenario: `gap: { value: '8px', type: 'dimension' }` switched to Reference returns `{ type: 'dimension', ref: 'gray-50' }`. Derive takes the rule's own `type` first, so a hex color is emitted as a `dimension` token with no issue raised. Changing the reference to another token keeps the stale type too. The function drops a non-color type for step, offset and contrast because a ramp step is a color, but `ref` starts on the same ramp step with `common`.
- evidence: read
- severity: low
- size: line
- cause: `ref` uses `common` where its target is a ramp step
- confidence: sure

## Offset is offered, and starts on offset 1, from a semantic on a one-step ramp, where derive rejects it
- where: apps/theme-editor/src/theme/semantics.ts:138 (defaultRule)
- scenario: a ramp with `steps: ['base']` and a semantic on it as the first `offsetFrom` target. `defaultRule('offset')` writes `offset: 1, dir: 'away'`. Derive computes target 1 past the last index 0 and reports `offset 1 runs off ramp`, so the rule the editor chose starts out invalid. `ruleKindProblem` says it can be written; it should start at offset 0 there.
- evidence: read
- severity: low
- size: line
- cause: fixed default offset not checked against the ramp's length
- confidence: sure

## The Semantics page owns and reverts a pin by name, dropping branches of modes and densities it does not show
- where: apps/theme-editor/src/theme/semantics.ts:237 (semanticRows)
- scenario: the draft pins `fg` as `{ by: 'density', compact: '#fff' }` and the workbench shows the regular density. `ownPin` is `Object.hasOwn(draft.pins, name)`, so the row offers Revert although no pin applies in any cell. Pressing it calls `removePin` and deletes the compact pin, which is not on screen. The same happens to any hidden branch of a pin varying by several axes. If an inherited pin fills the shown density, the row also reads as the draft's own instead of `inherited`. Ramps, Components and Pins use `ownPinAt` and `clearPinAt`, which 5ec709e198 says apply everywhere.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: pin ownership asked by name rather than at the shown selections
- confidence: sure

## With an axis that lists no values, ramps show no steps although derive produced them
- where: apps/theme-editor/src/theme/ramps.ts:70 (stepsWhere)
- scenario: `axes: { mode: { default: 'dark', values: {} } }` with an ordinary ramp, a state `deriveDraft` handles by deriving once. Derive gives every step token at `{ mode: 'dark' }`. `stepsWhere` finds no value entry for `dark`, keeps the empty axis, and `enumerateAxisChoices` returns no selections, so it answers `[]`. `rampView` is then empty, every rule kind that needs a ramp is disabled, and `gateConstraintsAt` gets `count: 0`. Its doc says that at a full selection it gives the steps derive gives there. `ownTokenNames` (model.ts:44) and `scaleTable` lose the same steps through `declaredSteps`, so the rail counts 0.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts, apps/theme-editor/src/theme/model.ts, packages/theme/src/engine/steps.ts
- size: function
- cause: product over an empty axis has no selections
- confidence: sure

## With an axis that lists no values, a neutral anchor hides the hue and peak sliders that still take effect
- where: apps/theme-editor/src/theme/ramps.ts:153 (anchorSetsHueAndPeakEverywhere)
- scenario: the same valueless axis, and a lightness ramp anchored to `#ffffff`. `enumerateAxisChoices` returns `[]`, so `.every` is vacuously true. The editor hides Hue and Chroma peak and says they come from the anchor, while the one selection derived takes both from the ramp.
- evidence: read
- severity: low
- size: line
- cause: vacuous `every` over no selections
- confidence: sure

## A scale's table shows a token that another entry produced as though the scale made it
- where: apps/theme-editor/src/theme/scales.ts:33 (scaleTable)
- scenario: a theme inherits scale `space` and defines a semantic or component `space-md: 20px`. The child's entry replaces the inherited step, so derive's `space-md` has provenance `components`. `scaleTable` never reads provenance and prints 20px in the `space` ladder, where no scale parameter can change it. `layerNames('scales')` leaves the token out, so the rail's count disagrees with the page. `rampView` drops exactly this case ("it is not part of this ramp").
- evidence: read
- severity: low
- size: line
- cause: provenance not checked, unlike rampView
- confidence: sure

## A ramp step pinned to a translucent or non-hex color shows its lightness as `NaN`
- where: apps/theme-editor/src/theme/ramps.ts:42 (lightnessOf)
- scenario: pin `gray-500` to `rgb(120 120 120)`, `oklch(0.5 0 0)` or `#80808080`, all accepted pin values. `solidHex` gives undefined, so `StepView.L` and both neighboring `dL` entries are NaN, and the Ramps page prints `NaN` in the L and ΔL rows. The spread silently leaves out both gaps. The type says `number`; an unmeasurable lightness should be a stated absence, as `ContrastCheck.ratio` is `null`.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/ramps.ts, apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: NaN used as "not measurable" and printed
- confidence: sure

## A contrast that just misses is described as reaching the minimum it is under
- where: apps/theme-editor/src/theme/issues.ts:15 (describeIssue)
- scenario: a `check` of 4.5 with a measured ratio of 4.497 reads "fg reaches 4.50:1 against surface, under 4.5:1". `contrast-unmet` on line 13 has the same rounding: "no step reaches 4.5:1 …; using gray-500 at 4.50:1". A failing ratio should round down, or show enough digits to differ from the minimum.
- evidence: read
- severity: low
- size: line
- cause: rounding to nearest across the threshold
- confidence: sure

## Files read
apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 15 findings, files read: 6 -->
