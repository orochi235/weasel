## The recognizer model does not check pointer type or press world coordinates on pointerdown
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:101 (press)
- scenario: The property test presses a touch pointer at client (0, 0), which maps to world (1000, -1000), then can move it across the drag threshold. Both pointerdown predictions omit pointerType and world x/y. The partial matcher therefore passes if either dispatch reports mouse or uses (0, 0) for its world point. Pointer type affects drag matching and world position sets the drag origin.
- evidence: read
- severity: low
- size: function
- cause: incomplete expected pointerdown payload shared by neither stage
- confidence: sure

## The timestamp generator can rewind past a previously generated move
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:141 (move)
- scenario: In a stamped run, press at clock 100 with back 0, advance to 130, issue a move with back 0, then release with back 40. The move is stamped 130 but does not advance happened, so the release is stamped 100. The generator promises chronological input and uses happened as its lower bound, so this sequence should stamp the release at least 130. The fixture instead supplies an earlier release time to both the oracle and recognizer.
- evidence: read
- severity: low
- size: function
- cause: the generated timestamp watermark only advances on selected transitions
- confidence: sure

## The exported double-click defaults describe inclusive limits that the recognizer excludes
- where: packages/gestures/src/recognizer/thresholds.ts:9 (DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX)
- scenario: Two clicks at the same point exactly 600 ms apart, or two quick clicks exactly 8 CSS pixels apart, each meet the documented maximum that still makes a double click. composeClick applies strict less-than comparisons to both defaults, so both sequences produce only single clicks. The exported comments should describe exclusive cutoffs if the existing comparison is intentional.
- evidence: read
- severity: low
- size: line
- cause: inclusive wording for strict comparisons
- confidence: sure

## Files read

packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts

<!-- done: 3 findings, files read: 4 -->
