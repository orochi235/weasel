## A range end's key step reaches `onRangeChange` without the `onRangeInput` a seam's key step sends `onInput`
- where: packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx:103 (onKeyDown)
- scenario: a caller follows live values with `onRangeInput` alone (the protocol's "follows live values" case, `docs/conventions.md` "Edit callbacks"). Arrow on a focused seam: the Slider's `onThumbKeyDown` sends `onInput` then `onChange`, so the caller's `onInput` sees the step. Arrow on a focused range end: `onKeyDown` calls `props.onChange(edit)` → `rangeCommit` → `onRangeChange` only, so that caller never sees the end move. The two parts of one editor answer "does a key step preview?" differently; the edge should send `onInput(edit)` (→ `rangeInput` → `onRangeInput`) before committing, as the seam does.
- evidence: read (Slider/thumbKeys.ts:45-46 vs RangeEdgeHandle.tsx:103-109, useBandDraft.ts rangeCommit)
- severity: low
- fix: packages/ui/src/components/BandEditor/RangeEdgeHandle.tsx, packages/ui/src/components/BandEditor/useBandDraft.ts
- size: function
- cause: key path skips the input callback; it must also not leave a draft behind (rangeInput sets one, so a key step needs to clear it)
- confidence: sure

## `label={null}` (or `false`) renders an empty label and names the group from it
- where: packages/ui/src/components/BandEditor/BandEditor.tsx:155-158 (BandEditor)
- scenario: a caller passes `label={null}`, the ordinary React way to say "no label" (`label?: ReactNode` admits it). `label !== undefined` is true, so an empty `<div class=label>` renders, taking one flex `gap` above the ruler, and the root gets `aria-labelledby` pointing at it, so the group's accessible name is empty instead of absent. Should treat `null`/`false` like `undefined` (`label != null && label !== false`, or the kit's ReactNode-presence helper).
- evidence: read
- severity: low
- fix: packages/ui/src/components/BandEditor/BandEditor.tsx
- size: line
- cause: presence tested with `!== undefined`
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

(`bands.ts` is listed but absent at this commit; its given content is empty.)

<!-- done: 2 findings, files read: 16 -->
