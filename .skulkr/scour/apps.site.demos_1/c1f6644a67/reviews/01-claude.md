## "save to JSON" drops the loaded clip's `ranges` and `duration`
- where: apps/site/demos/ClipDemo.tsx:83 (save)
- scenario: load a clip carrying `ranges: { intro: [0, 900] }` (or a `duration` past its last key, a trailing hold), press "save to JSON" → the text comes back without `ranges` and with the duration recomputed from the keys, because `toClip` is handed only `{ tracks }`. `toClip` reads `loop`, `ranges` and the timeline's extent from its argument (`packages/animator/src/timeline/clip.ts:340`); the demo's own blurb promises the save "reads the live timeline back into data". It should pass what the bound clip carried (`ranges` from the loaded `clip`, the handle's duration) beside the tracks.
- evidence: read
- severity: medium
- fix: apps/site/demos/ClipDemo.tsx
- size: line
- cause: partial BoundClip passed to toClip
- confidence: likely

## The overview inset cuts off about a third of the randomly placed nodes
- where: apps/site/demos/CanvasViewDemo.tsx:66 (OVERVIEW)
- scenario: `makeRandomScene` places nodes over x ∈ [-200, 920], y ∈ [-100, 820] (pose origin up to 800/700 plus size up to 120). `OVERVIEW` at 0.18 in a 180×120 rect shows world x ∈ [-200, 800], y ∈ [-100, 567], so every node with y > ~567 (≈ 35% of them) and those past x 800 are missing from the "overview", which reads as nodes absent from the scene. The scale should fit the scene's extent (≈ 0.13 for 920 world-tall in 120 px), or be derived from the items as `pipView` is.
- evidence: read
- severity: low
- size: line
- cause: hard-coded view smaller than the scene's spawn range
- confidence: sure

## A typed fractional column count draws a short grid and a "6.5 across" caption
- where: apps/site/demos/AutoControlsDemo.tsx:44 (cols), :33 (gridBars)
- scenario: `cols` declares `.range(1, 16)` with no `.step(1)` and nothing rounds a pinned value; typing 6.5 in its field pins 6.5 → `gridBars` sizes cells for 6.5 columns but `Array.from({ length: 6.5 })` makes 6, leaving a gap at the right, and the caption's `WORDS[6.5]` misses and prints "6.5 across". A column count should be `.step(1)` (and `gridBars` round `cols`).
- evidence: read
- severity: low
- size: line
- cause: integer field without step(1)
- confidence: likely

## Files read
apps/site/demos/AddExtremesLabDemo.tsx
apps/site/demos/AlignDemo.tsx
apps/site/demos/AlignmentGuidesDemo.tsx
apps/site/demos/AnchorFieldsLabDemo.tsx
apps/site/demos/AnchorSelectLabDemo.tsx
apps/site/demos/AnimationDemo.module.css
apps/site/demos/AnimationDemo.tsx
apps/site/demos/AnimatorDemo.module.css
apps/site/demos/AnimatorDemo.tsx
apps/site/demos/AnnotationCaptureDemo.tsx
apps/site/demos/AudioDemo.tsx
apps/site/demos/AutoControlsDemo.tsx
apps/site/demos/BendAlongLabDemo.tsx
apps/site/demos/BidiDemo.module.css
apps/site/demos/BidiDemo.tsx
apps/site/demos/BooleanOpsDemo.tsx
apps/site/demos/BridgeLabDemo.tsx
apps/site/demos/CanvasViewDemo.module.css
apps/site/demos/CanvasViewDemo.tsx
apps/site/demos/ClipDemo.module.css
apps/site/demos/ClipDemo.tsx

<!-- done: 3 findings, files read: 21 -->
