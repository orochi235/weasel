## The recording preference says it drops every pointer move even though button-changing moves are kept
- where: apps/draw/src/prefs.ts:201 (PREFS)
- scenario: Select “None” for pointer movement, then hold the left mouse button and press the right button while moving. Pointer Events can deliver the additional button press as a pointermove, and replay's MoveSampler.changesButtons keeps that event in every profile. The label and description should explain that button transitions are still recorded.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label omits the button-transition exception
- confidence: sure

## WeaselDraw's lasso mode has no preference record
- where: apps/draw/src/prefs.ts:63 (DRAW_OPTIONED_TOOLS)
- scenario: Pick Lasso and change its Selects option from Touched to Enclosed. LASSO_TOOL_OPTIONS declares that control and Draw routes option writes through prefsToolOptionValues, but the schema omits lasso, so tools.lasso.mode cannot be stored or read back by the action and the default remains in effect.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lasso omitted from the registry of option-bearing tools
- confidence: sure

## The recording preference promises keyboard capture for input the recorder filters out
- where: apps/draw/src/prefs.ts:203 (PREFS)
- scenario: Start recording and type into a numeric preferences field. The recorder's captureKeys skips field-owned keystrokes and drops field chords that no binding consumes, even on Full. The description should scope keyboard capture to eligible input rather than promising that keys are always kept.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional description of filtered keyboard capture
- confidence: sure

## Replay cleanup cannot restore a target that started with no active tool
- where: apps/draw/src/recording/baseline.ts:64 (baselineOf)
- scenario: Use the documented RecordingTarget state where tool() returns null and play a baseline that activates Rect. The undo closure applies the saved snapshot, whose tool was omitted by toolOf, so apply leaves Rect active. The restore contract says to return the tool to its pre-play state, which in this case requires clearing the active slot.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/useEditorAmbient.ts
- size: design
- cause: missing saved tool is treated as an instruction to keep the current tool
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts

<!-- done: 4 findings, files read: 3 -->
