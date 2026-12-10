# Findings: ui.components.Properties.part2

## A `toggle` boolean that is `unset` but holds a fallback value draws as pressed, with no unset cue
- where: packages/ui/src/components/Properties/fieldControls.tsx:73 (BooleanControl)
- scenario: Prefs/PanelCells give an absent pref its default as `value` with `unset: true` (`prefValueOrDefault(..., { unset: ... })` in PanelCells/model.ts:292). For a boolean leaf whose default is `true`, drawn with `control: 'toggle'`, `on` is `!mixed && value === true`, so the segment draws pressed, and the toggle path skips `Dimmed`. It reads exactly like a value pinned on. The checkbox and switch paths show the same value dimmed, and `PropertyReadout` shows `—` for the same props. The comment there ("Unselected already is how a toggle button says not set") only holds when `value` is `undefined`. The result is three different answers to one state.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/fieldControls.tsx
- size: line
- cause: `on` ignores `unset`; toggle path has no unset form
- confidence: likely

## An untitled collapsible `PropertyPanel` with `twisty="folded"` has nothing a pointer can fold it by
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:68 (PropertyPanel)
- scenario: `<PropertyPanel collapsible twisty="folded">` with no `title`. While the panel is open, `fold.quiet` is true and the twisty is hidden until it holds keyboard focus. The press target that `foldTitle` would give is skipped because `title == null ? undefined : …`. A mouse user can't fold the panel at all, even though the docs promise that "a press on the title folds them". The fix is to keep the twisty visible (`quiet` false) when there is no title to stand in for it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/collapse.ts, packages/ui/src/components/Properties/PropertyPanel.tsx
- size: line
- cause: `quiet` assumes a title exists to take the twisty's press
- confidence: sure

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
