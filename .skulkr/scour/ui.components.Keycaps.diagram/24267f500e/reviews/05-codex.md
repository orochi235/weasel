## The Ungrouped story ignores its linger control
- where: packages/ui/src/components/Keycaps/KeyDiagram.stories.tsx:83 (Ungrouped)
- scenario: Set Linger to 2 in the Ungrouped story. The diagram stays visible before the first keypress and after every release. The shared control should make the row hide and linger just as it does in Live and Marked.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted story arg forwarding
- confidence: sure

## Dark held tints make the key legend unreadable
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:87 (held tinted cap rule)
- scenario: Give KeyA a black tint and include it in held. The cap gets a black background and the legend gets translucent black ink, making the legend disappear while pressed. The held legend should contrast with the supplied tint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyDiagram.tsx
- size: function
- cause: fixed dark foreground on arbitrary tint
- confidence: sure

## A lingering diagram can receive focus and clicks while invisible
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:15 (hidden linger rule)
- scenario: Pass an inline button as a mark's icon and configure linger. Before the first press and after the fade, Tab can still focus the invisible button and clicks can still activate it. A hidden diagram should stop exposing its controls until it is shown again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: opacity-only hiding
- confidence: sure

## A diagram for selected keys wakes on unrelated keypresses
- where: packages/ui/src/components/Keycaps/KeyDiagram.tsx:82 (KeyDiagram)
- scenario: Open the Marked camera-controls story and press B or Space. The hidden diagram appears and lingers even though none of its displayed controls light up. The selected-key overlay should wake when one of its own keys is held and start timing out when the last displayed key is released.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: visibility uses the entire held set
- confidence: sure

## A caption can be centered away from its square key in a row
- where: packages/ui/src/components/Keycaps/KeyDiagram.module.css:38 (slot rule)
- scenario: Render an ungrouped KeyA with the caption “Move selection left”. The caption participates in the slot's intrinsic width and is centered across the widened slot, while the square key has an explicit width and stays at the slot's start edge. The caption should be centered under its key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stretching cannot center an explicitly sized flex child
- confidence: sure

## An inner bank can inherit the outer bank's legend size
- where: packages/ui/src/components/Keycaps/KeyBank.tsx:39 (KeyBank)
- scenario: Nest a bank containing only a natural-width Enter cap inside a bank with a narrow fixed Print Screen cap that shrinks its legend. The inner bank has no shared fit, so its stage writes no CSS variable and Enter picks up the outer bank's reduced scale. Its own bank should determine its size.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css, packages/ui/src/components/FitLabel/fitScale.ts
- size: function
- cause: shared scale property falls through to the ancestor
- confidence: sure

## The FromShortcut story freezes Ctrl before applying its legend controls
- where: packages/ui/src/components/Keycaps/KeySequence.stories.tsx:119 (FromShortcut)
- scenario: Select Windows and Symbol in FromShortcut. The mod chip still shows Ctrl, though keyLegendsFromShortcut with those settings produces ⎈. The story generates Windows auto labels before render, and the shared story renderer only recognizes source glyphs such as ⌘ for relabeling. Selecting macOS likewise leaves Ctrl in place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controls act on preformatted platform labels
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
<!-- done: 7 findings, files read: 8 -->
