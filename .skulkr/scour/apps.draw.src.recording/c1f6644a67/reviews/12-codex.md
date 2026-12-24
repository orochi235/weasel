## The Lasso's selection mode cannot be changed in Draw
- where: apps/draw/src/prefs.ts:61 (DRAW_OPTIONED_TOOLS)
- scenario: Activate Lasso and choose Enclosed or Centers in its tool options. The canvas uses Draw's prefs-backed option values, which writes to tools.lasso.mode. The schema has no such leaf, so the prefs store ignores the write and lasso gestures keep selecting touched shapes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lasso omitted from the optioned tool list
- confidence: sure

## Switching tools during baseline application moves the camera off the saved view
- where: apps/draw/src/recording/baseline.ts:53 (baselineOf.apply)
- scenario: Record a rectangle drag with the rectangle tool active, switch to Select, then play the file. Applying the saved view and activating Rectangle in the same flush adds its options row. Editor's useHoldContentUnderChrome layout effect adds the row's height divided by zoom to the saved camera's y before the first replayed press. The press therefore maps to a different world point. The same adjustment can displace the pre-Play view during put-back.
- evidence: read
- severity: medium
- fix: apps/draw/src/Editor.tsx, apps/draw/src/recording/useRecording.ts
- size: design
- cause: chrome compensation runs on top of an absolute camera restore
- confidence: sure

## The pointer recording choices misstate which moves are saved
- where: apps/draw/src/prefs.ts:198 (PREFS)
- scenario: With “All of it” selected, a mouse producing multiple moves within 16 ms has ordinary moves dropped by the recorder's default throttle. With “None” selected, pressing or releasing a second mouse button during a drag can still save a pointermove because button transitions bypass the profile. The labels should describe sampled movement and the button-transition exception.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preference labels describe absolute filtering
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts

<!-- done: 3 findings, files read: 3 -->
