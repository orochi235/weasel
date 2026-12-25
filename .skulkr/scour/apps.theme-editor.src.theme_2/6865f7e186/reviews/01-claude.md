## Typing a `{token}` reference into a fontFamily token stores a one-item list, so the reference is dead
- where: apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)
- scenario: weasel's component `panel-title-font` is `{ value: '{font-display}', type: 'fontFamily' }`. On the Components page, edit its text to `{font-mono}`. `tokenValueFromText('fontFamily', '{font-mono}', '{font-display}')` reaches `parseTokenValue('fontFamily', …)`, which returns `['{font-mono}']`. `refTarget` only reads strings, so the pin is no longer an alias: it resolves to the quoted family `'{font-mono}'`, a font that does not exist, and no issue is raised. PinRepair (a pin declared `fontFamily`) and the semantic drawer's Value field take the same path, so repairing a dangling font reference "succeeds" with a broken font. Text that is a whole `{…}` reference should be stored as that string whatever the type.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/model.ts, or packages/theme/src/model/dtcg/value.ts (parseTokenValue)
- size: line
- cause: alias text parsed as a font stack
- confidence: sure

## `themeNameProblem` accepts `list`, a name the theme store can never save
- where: apps/theme-editor/src/theme/starter.ts:5 (themeNameProblem)
- scenario: New theme → `list`. It matches the regex and is not taken, so the draft is created and edited; every Save then answers `"list" is not a theme name`, because `isStorableThemeName` (packages/theme/src/model/store.ts:41) also refuses `list`, the listing route. The name cannot be changed afterwards. The dialog should refuse it, by asking `isStorableThemeName`.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/starter.ts, packages/theme/src/engine.ts if the predicate is not exported there
- size: line
- cause: the name rule is duplicated and has drifted
- confidence: sure

## `readsOf` misses literal aliases, ramp steps and group-qualified refs, so the drawer offers targets that close a cycle
- where: apps/theme-editor/src/theme/semantics.ts:61 (readsOf)
- scenario: semantics `{ a: { value: '#111111', type: 'color' }, b: { value: '{a}', type: 'color' } }`. Editing `a`, `ruleTargets` should leave `b` out, but `readsOf` looks only at `ref`, `from` and `contrast.against` in a semantic rule, never at a literal `value` that is an alias (which derive follows). `b` is listed in `surfaces`, `refs`, and `offsetFrom` when it ends on a step. Picking Contrast or Offset for `a` starts the rule on `b`, and derive throws a semantic cycle, so the whole draft stops deriving. The same happens with `b: { ref: 'color.a' }` (a group-qualified ref, which model.test.ts shows is supported: `'color.a'` is pushed, never `'a'`), and with a step or contrast rule on a ramp step whose pin is `{a}` (`${ramp}-${step}` is never pushed).
- evidence: read
- severity: medium
- size: function
- cause: the read graph omits edges that derive follows
- confidence: sure

## A new Step, Contrast or Reference rule can start on a ramp step pinned to the edited semantic, closing a cycle
- where: apps/theme-editor/src/theme/semantics.ts:151 (defaultRule), with ruleKindProblem at :118
- scenario: pins `{ 'gray-50': '{paper}' }` and semantic `paper: { value: '#ffffff', type: 'color' }`. In the drawer for `paper`, pick Step (or Reference). The new rule is `{ ramp: 'gray', step: '50' }` (or `ref: 'gray-50'`), the ramp's first step, which reads `paper`. derive throws a reference cycle. `ruleTargets` filters semantics that reach the edited one, but the ramps passed to `defaultRule` and `ruleKindOptions` get no such filter.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/semantics.ts, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: function
- cause: the cycle check covers semantics but not ramp steps
- confidence: sure

## `stepOf` stops at the first ramp step even when that step is pinned to an alias, disagreeing with derive
- where: apps/theme-editor/src/theme/model.ts:331 (stepOf)
- scenario: semantic `fill: { ramp: 'accent', step: 'base' }` with pin `accent-base: '{paper}'`, where `paper` is a literal `#ffffff`. A pinned ramp step keeps `provenance.layer === 'ramps'`, so `stepOf('fill')` returns `accent-base` at once, though the chain ends on a literal and the doc says undefined there. derive's `positionAt` follows the pin ("one pinned to an alias moves to wherever the alias ends"). So `ruleTargets.offsetFrom` offers `fill`, and an Offset rule started on it is refused with `"fill" does not end on a ramp step`. With the pin `{gray-500}`, the table shows step `accent-base` while an offset from `fill` counts from `gray-500`.
- evidence: read
- severity: medium
- size: line
- cause: the ramp-layer check runs before the step's alias pin is followed
- confidence: sure

## Switching an untyped Step, Offset or Contrast rule to Literal drops its color type and leaves an issue the drawer cannot fix
- where: apps/theme-editor/src/theme/semantics.ts:158 (defaultRule, `literal`)
- scenario: a semantic `{ ramp: 'gray', step: '500' }` (type omitted, as `RampRuleCommon` allows, and as `defaultRule` itself writes when it starts from an untyped or non-color rule). Pick Literal: the result is `{ value: '' }` with no type. Whatever color is then typed, derive reports `untyped` ("… needs a type") and the token has type `unknown`. SemanticDrawer has no type field, so it can only be fixed by editing the file. A rule that lands on a ramp step is a color by definition, so the literal should carry `type: 'color'`. A `ref` rule with no type loses its inferred type the same way.
- evidence: read
- severity: medium
- size: function
- cause: the rule's implied type is not carried over
- confidence: sure

## Starting a Reference keeps a non-color type while pointing at a ramp color
- where: apps/theme-editor/src/theme/semantics.ts:156 (defaultRule, `ref`)
- scenario: a semantic `{ value: '8px', type: 'dimension' }` in a theme with ramps; pick Reference. The new rule is `{ type: 'dimension', ref: 'gray-50' }`: a dimension token whose value is a hex color. derive takes the rule's own type and reports nothing. The function drops a non-color type for the three kinds that land on a ramp step (`onRamp`), but this branch also lands on one and spreads `common`. It should start on a target of the same type, or drop the type when it lands on a ramp step.
- evidence: read
- severity: low
- size: line
- cause: the `ref` default lands on a ramp step but keeps the old type
- confidence: likely

## `surfaces` and the contrast cells read a failed token's inherited color, so the drawer offers and passes what derive refuses
- where: apps/theme-editor/src/theme/semantics.ts:109 (ruleTargets, surfaces), and :215 (semanticRows, `other`)
- scenario: a draft extending weasel holds its own `surface-sunken: { ramp: 'gray', step: '55' }`, a step the ramp lacks. derive produces no token, the baked theme leaves it out, and `resolved['--wzl-surface-sunken']` falls through to weasel's color. `surfaces` tests only `resolved`, so it lists `surface-sunken` as solid; a Contrast rule started on it fails with "contrast needs solid colors on both sides". `refs` tests `v.result.tokens` and correctly leaves it out. In `semanticRows`, a check against `surface-sunken` likewise shows a measured ratio, possibly "pass", while derive's own check skips it as unmeasurable.
- evidence: read
- severity: low
- size: line
- cause: the resolved theme's fallback is taken for a derived token
- confidence: sure

## With no `weasel` in the theme list, every new theme is dead on creation, and one named `weasel` extends itself
- where: apps/theme-editor/src/theme/starter.ts:15 (starterDefinition)
- scenario: ThemeEditor's NoThemes screen (empty or misconfigured themes directory) says "Name one to start it as a draft". `starterDefinition('harbor')` always extends `weasel`, but the workbench's lookup holds only the listed themes, so derive throws `Theme "harbor" extends "weasel", which is not defined` and the editor opens on the does-not-derive screen, whose only way out is discarding. Naming the theme `weasel` passes `themeNameProblem` (nothing exists) and gives `{ name: 'weasel', extends: 'weasel' }`, which throws `extends cycle at theme "weasel"`.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/starter.ts, apps/theme-editor/src/ThemeEditor.tsx
- size: function
- cause: hard-coded parent that may be missing or be the theme itself
- confidence: sure

## `scaleTable` lists a step another layer replaced as if the scale made it
- where: apps/theme-editor/src/theme/scales.ts:32 (scaleTable)
- scenario: a child theme extends one with scale `space` and defines a component `space-md: { value: '99px', type: 'dimension' }`. derive leaves the scale's `md` unproduced and `space-md` comes from `components`. The Scales page still lists `space-md` with 99px in the `space` ladder and scales its bars by it, though the scale's parameters do not affect it. `rampView` checks provenance and drops such a step ("it is not part of this ramp"), and `layerNames` counts it under Components only, so the rail and the page disagree.
- evidence: read
- severity: low
- size: line
- cause: no provenance check, unlike rampView
- confidence: sure

## With an axis that has no values, a ramp or scale shows no steps though derive produces them
- where: apps/theme-editor/src/theme/ramps.ts:61 (stepsWhere), and :147 (anchorSetsHueAndPeakEverywhere)
- scenario: `axes: { mode: { default: 'dark', values: {} } }`, a state `deriveDraft` deliberately supports ("derives once … so its issue reaches the editor"). derive settles each entry at the default and produces every ramp step, but `alwaysDeclaredSteps` enumerates the axes' combinations, finds none, and returns `[]`. `rampView` has no steps and `gateConstraintsAt` gives `count: 0`, against the doc's "at a full selection these are the steps `derive` gives there". `ownTokenNames` and `scaleTable` (through `declaredSteps`) are empty for the same reason, so the rail counts 0 ramps. `anchorSetsHueAndPeakEverywhere` is vacuously true, so a ramp with only a neutral anchor hides its Hue and Chroma peak sliders.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/steps.ts, apps/theme-editor/src/theme/ramps.ts
- size: function
- cause: enumerating an empty axis yields no selections
- confidence: sure

## A contrast failure just under its minimum is described as reaching it
- where: apps/theme-editor/src/theme/issues.ts:14 (describeIssue)
- scenario: a check with `contrast: 4.5` measures 4.497. derive reports `check-failed`, and the message reads "fg reaches 4.50:1 against surface, under 4.5:1", which contradicts itself. `contrast-unmet` has the same rounding: "no step reaches 4.5:1 …; using 500 at 4.50:1". A failing ratio should be rounded down, or shown with enough digits to read below its minimum.
- evidence: read
- severity: low
- size: line
- cause: a failing ratio is rounded to nearest
- confidence: sure

## An entry varying by an undeclared axis is described as "has no value for tone="
- where: apps/theme-editor/src/theme/issues.ts:6 (describeIssue, missing-axis-value)
- scenario: a pin or rule `{ by: 'tone', warm: … }` in a theme with no `tone` axis. `pick` reports `value: ''` when the selection does not name the axis, so the issue list reads "pins.x has no value for tone=", with nothing after the equals sign and no hint that the theme lacks the axis. An empty value should be described as an axis the theme does not declare.
- evidence: read
- severity: low
- size: line
- cause: the empty value standing for an undeclared axis is not handled
- confidence: sure

## Files read
apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 13 findings, files read: 6 -->
