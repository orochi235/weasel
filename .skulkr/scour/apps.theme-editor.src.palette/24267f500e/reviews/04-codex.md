## Achromatic pins can be blamed for failing the hue gate
- where: apps/theme-editor/src/palette/unmetGates.ts:49 (closestPins)
- scenario: Pin two neutral grays such as `#888888` and `#aaaaaa` through the hex picker and raise the minimum distance until it fails. The explanation can blame the grays' nearly identical noise-derived hues for making the requested separation impossible, even though the generator excludes both from the hue gate and the measured hue gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hue comparison includes swatches below the engine's chroma threshold
- confidence: sure

## Hue failure text can display equal actual and required gaps
- where: apps/theme-editor/src/palette/unmetGates.ts:27 (unmetGates)
- scenario: The shipped Eight preset requests 45° and byte-quantized swatches can miss by a fraction of a degree. A 44.8° gap fails the comparison but the explanation says it reaches 45° of the 45° requested. The pinned-pair explanation rounds the same way.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent rounding conceals the shortfall
- confidence: sure

## The both-surfaces preset checks only the light surface
- where: apps/theme-editor/src/presets.ts:43 (SHIPPED)
- scenario: Apply Readable on both surfaces. PaletteLab passes only the light surface to the generator, so a passing result confirms contrast and distance on light while the dark pane merely previews the same swatches. The preset promises readability on both surfaces but can accept swatches that fail its requested gates on dark.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx, packages/theme/src/engine/color/generate.ts, packages/theme/src/engine/color/hueSearch.ts
- size: design
- cause: a two-surface promise is represented by one gated surface
- confidence: sure

## Reset is offered for an inherited component pin the editor cannot remove
- where: apps/theme-editor/src/theme/entries.ts:39 (layerEntries)
- scenario: Open a child theme whose parent pins a generated component token, such as tb-height, without a child pin for it. The Components row offers Reset because provenance has a generated value and a pin. TokenLayer tries to remove the pin from the child's own definition and the value stays put. Only a pin the child can remove should enable this reset.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: effective pin provenance is used as local edit ownership
- confidence: sure

## An empty mode axis leaves the workbench without its required primary view
- where: apps/theme-editor/src/theme/draft.ts:29 (deriveDraft)
- scenario: Open a theme definition with `axes: { mode: { default: 'dark', values: {} } }`. This typechecks, and the engine handles a mode without values by producing an axis issue. The workbench helper skips every derivation and returns a successful draft with undefined primary. ThemeWorkbench then dereferences primary.result outside its derivation error handler. A fallback view should carry the axis issue to the editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an empty declared axis bypasses the fallback view
- confidence: sure

## Files read

apps/theme-editor/src/palette/copicColors.ts
apps/theme-editor/src/palette/crayons.ts
apps/theme-editor/src/palette/legoColors.ts
apps/theme-editor/src/palette/unmetGates.ts
apps/theme-editor/src/presets.ts
apps/theme-editor/src/theme/api.ts
apps/theme-editor/src/theme/draft.ts
apps/theme-editor/src/theme/draftStorage.ts
apps/theme-editor/src/theme/entries.ts

<!-- done: 5 findings, files read: 9 -->
