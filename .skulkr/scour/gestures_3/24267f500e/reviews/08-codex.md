## The property-test fixture generates backward event times
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:70 (stampFor)
- scenario: In a stamped run, advance to 100 ms, press a mouse at back=0, advance to 150 ms, move at back=0, then release at back=40. The fixture emits stamps 100, 150, 110 because move never updates the floor. The release predates a move already delivered for that pointer, breaking the fixture's chronological input guarantee and feeding the click window an artificial release time.
- evidence: read
- severity: low
- fix: packages/gestures/src/recognizer/pointerRecognizer.pbt.test.ts
- size: function
- cause: timestamp floor updates only when a transition reads time for recognition
- confidence: sure

## The recognizer model accepts press events with missing or incorrect pointer type
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:101 (press), packages/gestures/src/recognizer/recognizerModel.fixture.ts:146 (move)
- scenario: The property test generates a mouse press followed by a threshold-crossing move. Neither expected pointerdown checks pointerType, so the partial matcher accepts a recognizer that drops it or reports pen. The press probe uses pointerType to decide whether a long-press binding can claim input, so either regression can change who gets an ordinary mouse drag while the model check still passes.
- evidence: read
- severity: low
- size: function
- cause: pointer type is omitted from both expected press payloads
- confidence: sure

## The recognizer model accepts double clicks with wrong or missing world coordinates
- where: packages/gestures/src/recognizer/recognizerModel.fixture.ts:187 (release)
- scenario: Two nearby taps in the property test compose a double click. Its expectation checks the client point and modifiers alone, so the partial matcher accepts a double click that omits x/y and pressX/pressY or places both points at the release. The fixture already computes distinct expected press and release world points for the click in the same step.
- evidence: read
- severity: low
- size: line
- cause: incomplete expected double-click payload
- confidence: sure

## Files read

packages/gestures/src/recognizer/pressFacts.ts
packages/gestures/src/recognizer/recognizerModel.fixture.ts
packages/gestures/src/recognizer/samples.ts
packages/gestures/src/recognizer/thresholds.ts

<!-- done: 3 findings, files read: 4 -->
