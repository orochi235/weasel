## A chart rebuild silently clears a stage pick
- where: packages/diagram/src/effect/EffectChart.tsx:136 (EffectChart)
- scenario: Mount with `onSelect`, click stage A, and then update the title of stage B. The rebuild remounts DiagramView with a fresh selection store, clearing A's highlight without notifying the caller. The chart promises to keep its own highlight while `selected` stays unchanged.
- evidence: read
- severity: medium
- fix: packages/diagram/src/DiagramView.tsx if the refit is moved into the existing view
- size: function
- cause: layout changes remount the selection store
- confidence: sure

## A palette entry can create a stage id that its editor look refuses
- where: packages/diagram/src/effect/EffectEditor.tsx:150 (EffectEditor.addStage)
- scenario: In a rack or lanes editor, add the palette entry `{ type: '~vendor/blur', title: 'Blur' }`. The editor uses the type string as the stage id, passes the edit to the caller, and then throws when the caller displays the returned doc. The palette entry's type is a tag and can be retained while minting a scene-safe stage id.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: palette type used directly as a scene id
- confidence: sure

## Moving a stage to the head can introduce a cycle and stop the pipeline from running
- where: packages/diagram/src/effect/chainEdit.ts:126 (rewireChain)
- scenario: Start with A → B → C and a side wire A → C into a separate input. Give A a spare compatible input and C a compatible output. Move C to gap 0. The edit removes B → C, keeps A → C, and adds C → A. The longest simple path reads C, A, B as requested, so the edit succeeds even though A and C now form a cycle and the runner omits them.
- evidence: read
- severity: high
- fix:
- size: function
- cause: main-path validation misses cycles involving retained wires
- confidence: sure

## Pipeline diagnostics miss a wire id that collides with generated drawing parts
- where: packages/diagram/src/effect/check.ts:104 (checkPipeline)
- scenario: Give a wire id `feed` and the label `Image`, and give another stage the id `feed/label`. The declared ids are distinct and the checker reports no problems, but the wire label and the stage share a scene id and building the chart throws. The checker should identify the conflict so the caller can repair the pipeline.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/draw.ts if conflicting wire ids are replaced during drawing
- size: design
- cause: duplicate checks consider only declared ids
- confidence: sure

## Changing the editor look discards a cluster rename in progress
- where: packages/diagram/src/effect/EffectEditor.tsx:195 (EffectEditor)
- scenario: While a group title field is open, type a new name and switch the look using a keyboard shortcut or a parent state update that leaves the field focused. Changing the DiagramView key removes the input without its blur handler committing. The editor still has the group marked as renaming, so the new input opens with the old title and the draft disappears.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/clusterTitle.tsx
- size: function
- cause: rename draft lives inside the keyed view
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 5 findings, files read: 5 -->
