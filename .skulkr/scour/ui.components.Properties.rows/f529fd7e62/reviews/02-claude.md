## A disabled inline row leaves a plain-text trailing readout undimmed, where the same row stacked dims it
- where: packages/ui/src/components/Properties/PropertyRow.tsx:170 (PropertyRow, `tail`)
- scenario: `<Disabled><PropertyRow label="Tempo" layout="inline" readout="120 bpm">…</PropertyRow></Disabled>` → the label dims (`.row[data-disabled] > .rowLabel`, opacity 0.5 + disabled filter) and the control dims itself, but the readout drawn after the control (`<em class="readout readoutAfter">`) sits outside `.rowLabel`, so no rule reaches it and "120 bpm" stays at full accent color. Stacked, the same readout sits inside `.rowLabel` and dims with it. Only a readout that is itself a disabled `.readoutInput` dims inline. Should dim in both layouts.
- evidence: read (grep shows the only `[data-disabled]` row rules target `> .rowLabel` and `.readoutInput`)
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.css
- size: line
- cause: disabled dimming scoped to the label, readout moved out of it for inline rows
- confidence: sure

## An untitled PropertyPanel with `twisty="folded"` cannot be folded by pointer
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:65 (PropertyPanel)
- scenario: `<PropertyPanel collapsible twisty="folded">…</PropertyPanel>` with no `title` → while open, `fold.quiet` hides the twisty (`foldTwistyQuiet`), and the pressable stand-in `foldTitle` is skipped because `title == null`, so there is nothing to click; only Tab-focusing the hidden twisty reaches the toggle. Expected: the twisty stays shown when there is no title to press (quiet only when a title takes its place).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/collapse.ts
- size: line
- cause: `quiet` ignores whether a title exists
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
