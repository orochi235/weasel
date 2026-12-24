## Click routing and click actions use different targets
- where: apps/site/demos/RoutingDemo.tsx:72 (makeActions)
- scenario: Press just inside a selected box edge and release one pixel outside without crossing the drag threshold. The trace says Recolor fires because the binding targets the press hit, but the action looks at the release point and does nothing. The action should operate on the same box the binding matched.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release hit test paired with press target
- confidence: sure

## A second touch can leave the first pointer session running after unmount
- where: apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)
- scenario: Keep one finger down on the stage, press and release a second finger, then unmount while the first finger is still down. The second session overwrites the only cleanup reference. The first still owns document and window listeners and can call the demo's handlers after teardown. Unmount should cancel every session the demo opened.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multiple pointer sessions stored in a single slot
- confidence: sure

## Hand panning applies client pixels as SVG units
- where: apps/site/demos/RoutingDemo.tsx:269 (context)
- scenario: Apply a 2× CSS transform to the demo's containing surface and drag the Hand tool by 40 client pixels. Pointer positions are converted to local units, but the dispatcher gets no toLocal mapping for screenDelta, so the board translates by 40 SVG units and travels 80 client pixels. It should follow the pointer by 40 client pixels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing local mapping in dispatcher context
- confidence: sure

## Reset does not reopen the scribble for Sand
- where: apps/site/demos/SandLabDemo.tsx:81 (BrushTrial)
- scenario: Follow the demo hint to leave path edit and open the cog, then reset the trial. Reset reloads the seed scene, but the opening scribble ID is only applied when the mode hook mounts. TrialSceneCanvas only restores an opening path when supplied defaultPathEdit, and BrushTrial installs no reset handler for its owned path-edit host. Reset should reopen the scribble so the initial brush workflow can resume.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mount-only path initialization
- confidence: sure

## The scale comparison overflows a narrow demo pane
- where: apps/site/demos/ScaleDemo.module.css:5 (.demo)
- scenario: Open the Scale demo in a 375px-wide viewport or narrow its preview pane below 560px. The comparison and slider retain their fixed width, including the intrinsic 560px SVGs, so part of the scale and slider falls beyond the visible pane and requires horizontal scrolling. Both axes and the slider should fit the available pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed preview width and unconstrained SVG width
- confidence: sure

## Files read

apps/site/demos/RoutingDemo.tsx
apps/site/demos/RulersDemo.tsx
apps/site/demos/SandLabDemo.tsx
apps/site/demos/ScaleDemo.module.css
apps/site/demos/ScaleDemo.tsx
<!-- done: 5 findings, files read: 5 -->
