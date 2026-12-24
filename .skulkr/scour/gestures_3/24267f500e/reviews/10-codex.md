## The recognizer model lets double-click coordinate regressions pass
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:187 (release)
- scenario: Make two nearby clicks, with the second press at client (0, 0) and its release at (1, 0). The model checks client coordinates and modifiers only. The property test uses partial matching, so a double click with missing world coordinates or release coordinates copied into pressX/pressY passes. The expected event should distinguish the second press world point (1000, -1000) from its release world point (1001, -1000).
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/recognizerModel.fixture.ts
- size: line
- cause: missing double-click coordinate expectations
- confidence: sure

## Generated pointer timestamps can go backward after a move
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:70 (stampFor)
- scenario: In a stamped run, press at clock 100 with back 0, advance to 200, and move with back 0. A release generated at 200 with back 40 gets stamp 160 because move does not update happened. The fixture promises that generated sample stamps never precede the last input, so the release stamp should be at least 200.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/recognizerModel.fixture.ts, packages/gestures/src/recognizer/pointerRecognizer.pbt.test.ts
- size: function
- cause: stamp generation tracks only selected time reads
- confidence: sure

## Double-click threshold documentation describes an inclusive time limit
- where: packages/gestures/src/recognizer/thresholds.ts:9 (DOUBLE_CLICK_MAX_MS)
- scenario: Release two clicks at the same screen point exactly 600 ms apart with default settings. The exported constant calls 600 ms the longest gap that still makes a double click, but composeClick uses a strict comparison and emits only the single click. The public description should identify 600 ms as an exclusive limit.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/thresholds.ts
- size: line
- cause: documented boundary differs from strict comparison
- confidence: sure

## Files read

packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts

<!-- done: 3 findings, files read: 4 -->
