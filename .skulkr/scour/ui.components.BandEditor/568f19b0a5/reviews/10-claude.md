# Findings: ui.components.BandEditor

## A ruler split left of the focused band leaves focus on a different band than the selection
- where: packages/ui/src/components/BandEditor/bandCommands.ts:52 (createBandCommands → splitAt)
- scenario: Four bands; band 2 is focused (Tab or click), so it is also selected. Click the ruler over band 0. `splitAt` inserts a band at index 1 and moves the selection to 3, which is right: that is still the old band 2. But the ruler's pointerdown calls `preventDefault`, so focus stays on the band `<button>` with `data-band-index="2"`. Slider regions are keyed by index, so that button now draws the old band 1. Focus and selection now point at different bands, even though focusing a band is what selects it. Pressing Space or Enter on the focused button then fires `onBandClick(2)` and moves the selection off the band the user picked. `mergeSelected` hands focus to the absorbing band for exactly this reason (line 103). `splitAt` has no matching step: it should move focus to `selectedIndex + 1` when the focused band shifted.
- evidence: read (bandCommands.ts splitAt and mergeSelected; BandStrip renderRegion keyed by Slider region index; SliderRegion key `region-${i}`)
- severity: low
- fix: packages/ui/src/components/BandEditor/bandCommands.ts
- size: function
- cause: index shift not applied to focus
- confidence: likely

## `bands.ts` is an empty leftover module
- where: packages/ui/src/components/BandEditor/bands.ts:1
- scenario: Commit 6c931432ae moved the band model into `@weasel-js/quantity` and deleted all 184 lines, but left the file in place at 0 bytes. Nothing imports it (no match for `BandEditor/bands` or `./bands` under packages/ui). Under the root tsconfig's `isolatedModules: true`, a file with no import or export is a global script. Depending on the compiler, that can raise TS1208. Either way, it reads as if the band model still lives here.
- evidence: read (git log --stat; grep for importers; tsconfig.json:21)
- severity: low
- fix: delete packages/ui/src/components/BandEditor/bands.ts
- size: line
- cause: file emptied instead of deleted in a move
- confidence: sure

## Files read
packages/ui/src/components/BandEditor/BandEditor.module.css
packages/ui/src/components/BandEditor/BandEditor.stories.tsx
packages/ui/src/components/BandEditor/BandEditor.tsx
packages/ui/src/components/BandEditor/BandRuler.tsx
packages/ui/src/components/BandEditor/BandStrip.tsx
packages/ui/src/components/BandEditor/DraftGhost.tsx
packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx
packages/ui/src/components/BandEditor/bandCommands.ts
packages/ui/src/components/BandEditor/bands.ts
packages/ui/src/components/BandEditor/index.ts
packages/ui/src/components/BandEditor/retag.ts
packages/ui/src/components/BandEditor/scale.ts
packages/ui/src/components/BandEditor/seamGhost.ts
packages/ui/src/components/BandEditor/track.ts
packages/ui/src/components/BandEditor/useBandDraft.ts
packages/ui/src/components/BandEditor/useTrackPointer.ts

<!-- done: 2 findings, files read: 16 -->
