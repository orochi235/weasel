## The model's stamped stream can run backward after a move
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:70 (stampFor)
- scenario: In a stamped property run, press at clock 50 with back 0, move at clock 100 with back 0, then release at clock 101 with back 40. The move is sent with stamp 100, but the release gets stamp 61 because the model never records the move's timestamp in its watermark. The generated stream violates the fixture's promised nondecreasing timestamps.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/pointerRecognizer.pbt.test.ts if the watermark is advanced in the shared sample builder
- size: function
- cause: Timestamp tracking follows gesture timing reads instead of sample generation
- confidence: sure

## The property model leaves double-click world coordinates unchecked
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:187 (release)
- scenario: Two mouse taps at client (0, 0) produce a modeled double click that only asserts client coordinates and modifiers. The property test uses a partial match, so an event with missing world coordinates or with world coordinates incorrectly set to (0, 0) passes where it should require (1000, -1000), along with the second press's world coordinates.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: Incomplete expected double-click payload
- confidence: sure

## The property model gets expected multitouch geometry from the implementation under test
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:84 (geometry)
- scenario: A generated three-finger press at x = 0, 12, 12 should report centroid x = 8. If multiTouchGeometry averages only its first two inputs and returns x = 6, both the recognizer and the property model report 6, so the property passes despite the incorrect geometry.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: Shared implementation for actual and expected geometry
- confidence: sure

## The documented double-click maxima exclude clicks at the stated limits
- where: packages/gestures/src/recognizer/thresholds.ts:9 (DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX)
- scenario: Two clicks exactly 600 ms apart at the same point, or 8 CSS pixels apart inside the time window, are rejected by the strict comparisons in composeClick. The exported constants describe these values as the longest gap and farthest distance that still make a double click.
- evidence: read
- severity: low
- fix: same file for a documentation correction
- size: line
- cause: Documentation describes inclusive limits for exclusive comparisons
- confidence: sure

## Files read
packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts

<!-- done: 4 findings, files read: 4 -->
