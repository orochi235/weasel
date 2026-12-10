# Findings: ui.components.Properties.part2

## A disabled inline row leaves its plain-text readout at full strength, while a stacked row dims the same readout
- where: packages/ui/src/components/Properties/PropertyRow.css:78 (`.row[data-disabled] > .rowLabel`)
- scenario: `<Disabled><PropertyRow label="Tempo" layout="inline" readout="120 bpm">…</PropertyRow></Disabled>`. The label dims to 0.5 and goes gray, but the trailing `<em class="readout readoutAfter">` sits outside `.rowLabel`, so `120 bpm` stays in the full accent color. The same row with `layout="block"` puts the readout inside `.rowLabel`, so it dims. Only an `<input class="readoutInput">` readout gets its own dim (variants.css `.readoutInput:is(:disabled, [data-disabled])`); a text readout, or the `auto` word an auto row shows, does not. The row should dim its readout in both layouts.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.css
- size: line
- cause: dim rule scoped to the label, but the inline readout is placed outside it
- confidence: likely

## An untitled collapsible panel with `twisty="folded"` can't be folded with the pointer while it is open
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:63 (PropertyPanel)
- scenario: `<PropertyPanel collapsible twisty="folded">…</PropertyPanel>` with no `title`. `useCollapse` sets `quiet`, so the twisty gets `foldTwistyQuiet` and is hidden until it has keyboard focus. The pressable title from `foldTitle` is what folds a quiet container, but it is skipped because `title == null`. So while the panel is open, a pointer user has nothing to click to fold it. Either a quiet twisty needs a title, or the twisty should stay visible when there is no title.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyPanel.tsx, packages/ui/src/components/Properties/collapse.ts
- size: line
- cause: `quiet` assumes a title exists to take over the twisty's job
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
