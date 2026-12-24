## The recognizer model leaves pointer type unchecked on both press dispatches
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:101 (press), packages/gestures/src/recognizer/recognizerModel.fixture.ts:146 (move)
- scenario: A pen press followed by a drag produces immediate and buffered pointerdowns. The model omits pointerType from both expectations, so the property test's toMatchObject comparison accepts either dispatch with a missing or wrong pointerType. Keymap ownership uses this field to decide whether long-press is possible.
- evidence: read
- severity: low
- size: function
- cause: pointer kind omitted from held and expected press facts
- confidence: sure

## The recognizer model leaves double-click world coordinates unchecked
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:187 (release)
- scenario: Two nearby clicks with drift from the second press to its release should dispatch a double-click with separate world-space press and release points. The model already computes both points for the preceding click, but the double-click expectation includes only client coordinates. The property test's partial comparison accepts missing or swapped world points.
- evidence: read
- severity: low
- size: line
- cause: double-click expectation omits world points
- confidence: sure

## Stamped property-test commands can generate samples that go backward in time
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:138 (move), packages/gestures/src/recognizer/recognizerModel.fixture.ts:153 (release)
- scenario: A stamped run presses at 100 ms, advances the clock to 200 ms, and generates a move stamped 200 ms. The move leaves happened at 100 ms, so the next release with back set to 50 gets stamped 150 ms. The command generator promises monotonic input stamps. Unbuffered mouse releases and touch releases outside the two-finger finish branch also leave the watermark behind.
- evidence: read
- severity: low
- size: function
- cause: timestamp watermark updates only when gesture timing consumes a stamp
- confidence: sure

## The documented double-click maxima are rejected at equality
- where: packages/gestures/src/recognizer/thresholds.ts:9 (DOUBLE_CLICK_MAX_MS), packages/gestures/src/recognizer/thresholds.ts:13 (DOUBLE_CLICK_MAX_PX)
- scenario: Two clicks 600 ms apart at one location, or 8 CSS pixels apart with a short delay, are outside the default double-click window. The exported descriptions present those values as the greatest accepted gap and drift. composeClick uses strict less-than checks for both, and pointerRecognizer.eventTime.test.ts explicitly expects rejection at the time boundary.
- evidence: read
- severity: low
- size: line
- cause: exclusive bounds documented as accepted maxima
- confidence: sure

## The multitouch tap threshold describes a centroid limit the recognizer never checks
- where: packages/gestures/src/recognizer/thresholds.ts:17 (TAP_THRESHOLD_PX)
- scenario: During a brief three-finger tap, lift the outer finger and then lift either remaining finger. The centroid jumps as membership changes, even when each finger stays stationary. The recognizer still emits a tap because it measures each finger from its join position and never measures centroid travel.
- evidence: read
- severity: low
- size: line
- cause: exported threshold description includes an unused measurement
- confidence: sure

## Files read

packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts

<!-- done: 5 findings, files read: 4 -->
