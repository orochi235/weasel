# Findings: ui.components.Properties.part2

## A read-only number field's attached unit (`°`, `%`) hangs outside its row's edge in an inline row
- where: packages/ui/src/components/Properties/PropertyReadout.tsx:78 (NumberText)
- scenario: `<PropertyField kind="number" readOnly unit="%" layout="inline" …>` (or any readOnly angle in an inline row). `NumberText` wraps the text in `.unitHost` and the glyph is `.unitAttached`, `position: absolute; inset-inline-start: 100%` — it takes no room. The editable field reserves room for it (`.fieldUnitGroup.unitHost input` widens its end padding) and the slider readout has the row's readout reserve, but the `<output>` reserves nothing. An inline row is `justify-content: space-between`, so the output sits flush with the row's end and the `%` is drawn past the row's end edge: into the grid's column gap, over the neighboring cell, or clipped by the panel. Should reserve the glyph's width (e.g. end padding on the output when it hosts an attached unit), as the boxed field does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyReadout.module.css, packages/ui/src/components/Properties/unitAttach.css
- size: line
- cause: out-of-flow unit with no reserved room in the readout
- confidence: likely

## A read-only field draws a word unit another way than the editable field does
- where: packages/ui/src/components/Properties/PropertyReadout.tsx:79 (NumberText)
- scenario: a non-attaching string unit is drawn as `unitSymbol(p.unit).text` in a plain span, while the editable field and slider readout draw the same unit through `UnitSuffix` → `<QuantityText unit=…>` (unitSuffix.tsx), whose doc says it is "a field's or a readout's unit". Two pathways answer how a unit is drawn; a unit whose catalog form `QuantityText` renders with markup (an exponent such as `m2`, `px/s2`) reads differently once the field is switched to `readOnly`, contrary to the component's promise that "the words are the ones the control would show".
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyReadout.tsx
- size: line
- cause: unit rendering duplicated instead of reusing UnitSuffix
- confidence: likely

## Files read
packages/ui/src/components/Properties/PropertyPanel.tsx
packages/ui/src/components/Properties/PropertyReadout.module.css
packages/ui/src/components/Properties/PropertyReadout.stories.tsx
packages/ui/src/components/Properties/PropertyReadout.tsx
packages/ui/src/components/Properties/PropertyRow.auto.css
packages/ui/src/components/Properties/PropertyRow.css
packages/ui/src/components/Properties/PropertyRow.fit.css
packages/ui/src/components/Properties/PropertyRow.inline.css
packages/ui/src/components/Properties/PropertyRow.message.css
packages/ui/src/components/Properties/PropertyRow.stories.module.css
packages/ui/src/components/Properties/PropertyRow.stories.tsx
packages/ui/src/components/Properties/PropertyRow.tsx
packages/ui/src/components/Properties/PropertyRow.variants.css
packages/ui/src/components/Properties/ResetControl.css
packages/ui/src/components/Properties/ResetControl.tsx
packages/ui/src/components/Properties/RowScope.stories.tsx
packages/ui/src/components/Properties/Subpanel.css
packages/ui/src/components/Properties/Subpanel.stance.css
packages/ui/src/components/Properties/Subpanel.stories.module.css
packages/ui/src/components/Properties/Subpanel.stories.tsx
packages/ui/src/components/Properties/Subpanel.tsx
packages/ui/src/components/Properties/collapse.ts
packages/ui/src/components/Properties/family.css
packages/ui/src/components/Properties/fieldControls.tsx
packages/ui/src/components/Properties/fieldTypes.ts
packages/ui/src/components/Properties/index.ts
packages/ui/src/components/Properties/layouts.story.module.css
packages/ui/src/components/Properties/layouts.story.tsx
packages/ui/src/components/Properties/metrics.ts
packages/ui/src/components/Properties/nameOf.ts
packages/ui/src/components/Properties/rowHelp.ts
packages/ui/src/components/Properties/rowScope.tsx
packages/ui/src/components/Properties/sliderScale.ts
packages/ui/src/components/Properties/sliderStops.ts
packages/ui/src/components/Properties/unitAttach.css
packages/ui/src/components/Properties/unitSuffix.tsx

<!-- done: 2 findings, files read: 36 -->
