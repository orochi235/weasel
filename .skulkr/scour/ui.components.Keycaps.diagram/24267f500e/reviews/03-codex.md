## Ungrouped story ignores its linger control
- where: packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:83 (Ungrouped)
- scenario: Set Linger to 2 seconds in Ungrouped. The row stays visible before any key is pressed and after release, although this control enables timed visibility in Live and Marked.
- evidence: read
- severity: low
- fix:
- size: line
- cause: linger omitted from the story renderer
- confidence: sure

## Dark tints make held legends unreadable
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:86 (.slot[data-tinted][data-held])
- scenario: Mark a key with a black color source and hold it. The held face turns black and the selector forces black legend ink, so the legend disappears. The held state needs an ink color that remains visible on the resolved face.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: function
- cause: fixed dark foreground for arbitrary tint colors
- confidence: sure

## A hidden lingering diagram remains interactive
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:15 (.diagram[data-lingers])
- scenario: Supply a focusable icon, such as a button, on a diagram with linger enabled. Before any key is held, or after the timeout ends, the button remains keyboard-focusable and receives pointer hits while fully transparent. Hiding the diagram should also take its controls out of interaction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: line
- cause: visibility implemented with opacity alone
- confidence: sure

## Punctuation legends ignore overrides by event key
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:111 (KeyDiagram)
- scenario: Render a layout with `BracketLeft` and pass `labels={{ '[': 'Ü' }}` to show a German key legend. The diagram prints '[' because the code helper returns the US punctuation directly. The documented event-key override should apply, as it does for letters.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLegendFromCode.ts
- size: line
- cause: physical punctuation table bypasses event-key override lookup
- confidence: sure

## An inner bank without shared fits inherits the outer bank's scale
- where: packages/ui/src/components/Keycaps/KeyBank.tsx:45 (KeyBank)
- scenario: Nest a bank containing only an auto-width Enter cap inside a bank with a narrow Backspace cap that drives the outer scale below 1. The inner scale stage has no fixed members and publishes no property, so Enter sizes itself using the outer bank's scale. It should stay at full size when its own bank has no shared fit.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: line
- cause: bank wrapper leaves the inherited scale in place
- confidence: sure

## Changing linger restarts the interval from the edit
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:151 (useLinger)
- scenario: Release a key with linger set to 5 seconds, then set it to 2 seconds three seconds after release. The diagram stays up for two more seconds even though the new duration has already elapsed since release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: duration changes rearm the timer without tracking release time
- confidence: sure

## FromShortcut's platform and legend controls only affect some of its keys
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:117 (FromShortcut)
- scenario: Open FromShortcut and select macOS and text. The result is Ctrl, optional Shift, Z. The logical Mod shortcut should render Cmd, optional Shift, Z if using the control's selected platform. The story says it is pinned to Windows, but Shift still changes with the shared legend control while Ctrl remains fixed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared glyph relabeling runs on preformatted platform-specific labels
- confidence: sure

## Story descriptions promise a Win legend that their controls render as Ctrl
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:59 (meta)
- scenario: Follow the platform control example and switch the default ⌘+K sequence to Windows. It shows Ctrl+K because the shared story helper treats ⌘ as logical Mod. The KeyCap Modifier story makes the same Win promise for the same input.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.stories.tsx
- size: line
- cause: descriptions conflate logical Mod with physical Meta
- confidence: sure

## The two-step shortcut story displays a modifier as its first step
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:134 (CustomSeparator)
- scenario: Open the story documented as a two-step chord. It displays '⌘ then K', teaching a Command press followed by K. The input is the same one-step Cmd+K shortcut as Default, so it does not demonstrate two shortcut steps.
- evidence: read
- severity: low
- fix:
- size: function
- cause: simultaneous shortcut reused as sequential example
- confidence: sure

## Duplicate codes can leave stale caps after a row changes
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:101 (KeyDiagram)
- scenario: Render an ungrouped row with two Enter entries (for example to show two presses) followed by Escape, then change it to only Escape. Both Enter slots use the same React key. When reconciliation maps the old siblings after the first mismatch, the second Enter overwrites the first in that map and the first can remain mounted. Each listed occurrence needs its own identity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical key code used as the React key for repeated entries
- confidence: sure

## A conditional caption icon can blank its text fallback
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:98 (KeyDiagram)
- scenario: Pass `{ caption: 'turn', icon: showIcons && <TurnIcon /> }` for a key, then turn icons off. React renders false as nothing, but it wins the nullish fallback and leaves the caption blank. If there is no caption at all, the same false icon still triggers caption spacing across the board.
- evidence: read
- severity: low
- fix:
- size: function
- cause: caption presence checks treat non-rendering boolean nodes as content
- confidence: sure

## Files read

packages/ui/src/components/Keycaps/KeyBank.stories.tsx
packages/ui/src/components/Keycaps/KeyBank.tsx
packages/ui/src/components/Keycaps/KeyDiagram.module.css
packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx
packages/ui/src/components/Keycaps/KeyDiagram.tsx
packages/ui/src/components/Keycaps/KeySequence.stories.tsx
packages/ui/src/components/Keycaps/KeyboardLayout.stories.tsx
packages/ui/src/components/Keycaps/Keycap.stories.tsx

<!-- done: 11 findings, files read: 8 -->
