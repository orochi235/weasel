## The story reports slider previews and canceled edits as commits
- where: packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:66 (Editable)
- scenario: Supply an onChange action and drag a spacing thumb, then press Escape. The story calls the action throughout the drag and again when restoring the original value. It should report no commits for the canceled drag. A supplied onInput action is also overwritten by the story's own handler.
- evidence: read
- severity: medium
- size: function
- cause: shared preview and commit handler
- confidence: sure

## Focus inside a scale never locks its section
- where: packages/ui/src/components/TokenPanel/TokenPanel.tsx:236 (Section)
- scenario: Categorize size tokens by whether they have overrides, focus a scale thumb, and echo a drag preview that creates its first override. The scale is unmarked, so useStillSections does not capture the focused group. The thumb moves sections or becomes an individual row, tearing down the drag. The focused scale should keep its section through the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: line
- cause: missing group marker on scales
- confidence: sure

## Generated groups lose their rule controls when their steps have no scalar values
- where: packages/ui/src/components/TokenPanel/items.ts:34 (itemsOf)
- scenario: Supply a scale for two dimension tokens whose values are both unset (empty strings, as supported by TokenPanel), and provide onScaleChange. The generator is never recognized and both entries render as standalone rows. The documented scale base and rule controls are missing, even though they could regenerate those entries.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/Scale.tsx
- size: function
- cause: generator detection requires an already parseable amount
- confidence: sure

## Refitting an all-negative scale to factors flattens the steps
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:108 (refitScale)
- scenario: A negative-offset scale with base -8, step 4, and amounts [-8, -4, 0] switches from step to factors. The new rule generates [-8, -8, -8], discarding the existing spacing and moving the zero. The factors rule can keep the values with a positive base of 8 and factors [-1, -0.5, 0].
- evidence: read
- severity: medium
- size: function
- cause: fallback replaces every factor with one
- confidence: sure

## Shadow inference accepts negative blur radii
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:212 (isShadow)
- scenario: Infer the type of `0 2px -4px black` during token import. The third length is a negative blur radius, which CSS rejects, but the length count and ordering checks classify the string as a shadow. A negative offset or spread should still be allowed.
- evidence: read
- severity: low
- size: function
- cause: length validation ignores the blur position
- confidence: sure

## Shadow inference misses lengths written with calc
- where: packages/ui/src/components/TokenPanel/tokenTypes.ts:204 (shadowPartOf)
- scenario: Infer the type of `0 2px calc(2px + 2px) black`. This valid shadow falls back to string because the parenthesized blur length survives tokenization but is never recognized as a length.
- evidence: read
- severity: low
- size: function
- cause: shadow length recognition only handles literals
- confidence: sure

## Rounding a dragged factor can send a thumb past the track end
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:115 (placed)
- scenario: Give a generated scale base 1000 and factors [0.0001, 0.0001, 0.0001], with all three tokens at 0.1px. The track ends at 0.15px. Drag an end thumb to that endpoint. The rounded factor is 0.0002, which regenerates 0.2px. With an echoed preview the range expands during the drag, and releasing at the old endpoint can commit a value beyond it. The factor should preserve the reachable amount represented by the pointer.
- evidence: read
- severity: medium
- size: function
- cause: factor rounding can move the generated amount outside the amount grid
- confidence: sure

## Canceling a rule-only preview can leave token overrides behind
- where: packages/ui/src/components/TokenPanel/useScaleEdits.ts:152 (preview)
- scenario: Start with default-generated spacing tokens and provide onScaleInput that echoes the new rule by regenerating its steps as overrides, as the hook anticipates. Omit the optional onInput and cancel a factor drag. The hook sends the starting rule back, which regenerates the starting values as overrides, but skips the only callback that would restore their original unset override state. The values look restored while the Reset state changes after cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: independently optional previews cannot carry the complete rule rollback
- confidence: sure

## Canvas conversion can turn a faint wide-gamut color pick opaque
- where: packages/ui/src/components/TokenPanel/color.ts:33 (painted)
- scenario: In a browser that serializes display-p3 colors in their original space, edit `color(display-p3 1 0 0 / 0.001)` using the native picker. Canvas uses an 8-bit alpha channel, so the readback reports zero alpha for a nonzero color. keepAlpha then returns an opaque pick and bypasses its explicit fractional-alpha fallback.
- evidence: read
- severity: low
- size: function
- cause: alpha is quantized before deciding whether the original color is transparent
- confidence: likely

## Files read

packages/ui/src/components/TokenPanel/TokenPanel.stories.module.css
packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx
packages/ui/src/components/TokenPanel/TokenPanel.tsx
packages/ui/src/components/TokenPanel/amountGrid.ts
packages/ui/src/components/TokenPanel/color.ts
packages/ui/src/components/TokenPanel/index.ts
packages/ui/src/components/TokenPanel/items.ts
packages/ui/src/components/TokenPanel/parts.tsx
packages/ui/src/components/TokenPanel/tokenTypes.ts
packages/ui/src/components/TokenPanel/useScaleEdits.ts
packages/ui/src/components/TokenPanel/useStillSections.ts

<!-- done: 9 findings, files read: 11 -->
