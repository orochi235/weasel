## An explicitly undefined comb color bypasses the canvas theme
- where: packages/path-tools/src/comb/comb.ts:62 (createCombExtension)
- scenario: Supply an options callback returning { color: override } where override is a string or undefined. When the host clears the override and its comb theme differs from the built-in fallback, the comb uses the built-in color. It should return to the canvas theme, as it does when the callback omits the color property.
- evidence: read
- severity: low
- size: line
- cause: option spread overwrites resolved theme color with undefined
- confidence: sure

## Repeat Along accepts the documented infinite spacing but drops it
- where: packages/path-tools/src/actionParamSchema.ts:60 (ActionParamSchema.repeatAlong)
- scenario: Bind Repeat Along with { spacing: Infinity } to place one copy on an open spine. RepeatAlongPathOptions explicitly documents this value and the action schema accepts it. effectSettings routes spacing through the finite-number filter, so the action produces the default five copies instead. On a sufficiently large closed spine it likewise produces copies where the documented setting calls for none.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/params.ts
- size: line
- cause: finite-number filter discards a documented spacing value
- confidence: sure

## Edit Path Effect accepts settings for the wrong effect kind
- where: packages/path-tools/src/actionParamSchema.ts:36 (EditPathEffectParams)
- scenario: A typed menu invocation with { kind: 'repeatAlong', steps: 8 } passes the schema. A selected Repeat Along effect satisfies the action's enabled check, but invoking it silently changes nothing because steps belongs to Tween. When kind is supplied the schema should restrict settings to that kind.
- evidence: read
- severity: low
- size: design
- cause: settings intersection with an independent kind field
- confidence: sure

## Broken links are omitted from independently framed canvas views
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:87 (linkMarksLayer)
- scenario: Add an inset CanvasView with its own camera over a pair of paths with a broken link. The inset renders the paths through its camera, but the link layer returns no commands whenever the view envelope carries an ID. The root pass can only locate the mark using the root camera, so it cannot show the broken link at the inset's displayed anchor.
- evidence: read
- severity: medium
- size: function
- cause: overlay limited to root camera
- confidence: sure

## Files read

packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/chromeColors.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 4 findings, files read: 8 -->
